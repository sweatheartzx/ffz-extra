import { ID, channel } from '../core/shared';

const PLAYER = '.video-player__container, .video-player, [data-a-target="video-player"], .video-ref';
type Bars = { sides: boolean; size: number };

// Only fill unused player space. Black pixels encoded in the picture are content.
export function bars(width: number, height: number, vw: number, vh: number): Bars | null {
  if (!(width > 0 && height > 0 && vw > 0 && vh > 0)) return null;
  const scale = Math.min(width / vw, height / vh);
  const x = (width - vw * scale) / 2;
  const y = (height - vh * scale) / 2;
  const size = Math.max(x, y);
  return size >= 2 ? { sides: x > y, size } : null;
}

function layout(video: HTMLVideoElement, parent: HTMLElement) {
  const style = getComputedStyle(video);
  // Twitch sometimes centers an element with a translation. Exclude zoom,
  // rotation and mirroring, which would require different edge mapping.
  const matrix = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform);
  const box = video.getBoundingClientRect();
  const area = parent.getBoundingClientRect();
  if (
    !box.width ||
    !box.height ||
    !area.width ||
    !area.height ||
    !video.videoWidth ||
    style.visibility !== 'visible' ||
    style.opacity === '0' ||
    !matrix.is2D ||
    matrix.a !== 1 ||
    matrix.d !== 1 ||
    matrix.b !== 0 ||
    matrix.c !== 0 ||
    style.objectPosition !== '50% 50%'
  )
    return null;
  const width = parent.clientWidth;
  const height = parent.clientHeight;
  // Handle both a stretched <video> with object-fit:contain and a centered,
  // pre-sized <video> in a larger player. Ignore offset mini-players and ads.
  if (
    Math.abs(box.left + box.right - area.left - area.right) > 3 ||
    Math.abs(box.top + box.bottom - area.top - area.bottom) > 3 ||
    box.width > area.width + 1 ||
    box.height > area.height + 1
  )
    return null;
  const fit = style.objectFit;
  if (
    fit === 'contain' ||
    (fit === 'scale-down' && (video.videoWidth >= width || video.videoHeight >= height))
  ) {
    const expected = Math.min(area.width / video.videoWidth, area.height / video.videoHeight);
    if (box.width + 1 < video.videoWidth * expected || box.height + 1 < video.videoHeight * expected)
      return null;
    return bars(width, height, video.videoWidth, video.videoHeight);
  }
  // A full-size cover/fill element has no bars, even if its aspect ratio differs.
  if (fit === 'fill' || fit === 'cover') {
    if (box.width < area.width - 1 && box.height < area.height - 1) return null;
    return bars(width, height, box.width, box.height);
  }
  return null;
}

interface LightingOptions {
  method: number;
  smooth: number;
  blur: number;
  dim: number;
  saturation: number;
  fps: number;
}

// Intersect a strip with a continuously mirrored picture. The same scale is
// used along both axes, even when a bar is wider than a portrait video.
function slices(origin: number, length: number, span: number, source: number, pixels: number) {
  const result = [];
  for (let tile = Math.floor(origin / span); tile < Math.ceil((origin + length) / span); tile++) {
    const a = Math.max(tile * span, origin);
    const b = Math.min((tile + 1) * span, origin + length);
    const start = Math.round(((a - origin) * pixels) / length);
    const end = Math.round(((b - origin) * pixels) / length);
    if (end <= start) continue;
    const flip = tile % 2 !== 0;
    result.push({
      source: Math.max(0, ((flip ? (tile + 1) * span - b : a - tile * span) * source) / span),
      extent: ((b - a) * source) / span,
      offset: flip ? end : start,
      pixels: end - start,
      direction: flip ? -1 : 1,
    });
  }
  return result;
}

// For cover and stretch, clamp padding to the outside pixel. This lets the
// blur reach the clip boundary without bringing mirrored details back in.
function edgeSlices(origin: number, length: number, span: number, source: number, pixels: number) {
  const start = Math.min(pixels, Math.max(0, Math.round((-origin * pixels) / length)));
  const end = Math.min(pixels, Math.max(0, Math.round(((span - origin) * pixels) / length)));
  const result = [];
  if (start > 0) result.push({ source: 0, extent: 1, offset: 0, pixels: start, direction: 1 });
  if (end > start) {
    const a = Math.max(origin, 0);
    const b = Math.min(span, origin + length);
    result.push({
      source: (a * source) / span,
      extent: ((b - a) * source) / span,
      offset: start,
      pixels: end - start,
      direction: 1,
    });
  }
  if (end < pixels)
    result.push({ source: source - 1, extent: 1, offset: end, pixels: pixels - end, direction: 1 });
  return result;
}

// 50% gives the original ~38% contribution over 67 ms, independent of sampling rate.
export function blendWeight(elapsed: number, smooth: number) {
  return smooth ? -Math.expm1(-Math.max(elapsed, 0) / (2.8 * smooth)) : 1;
}

function lighting(
  video: HTMLVideoElement,
  parent: HTMLElement,
  geometry: Bars,
  options: LightingOptions,
) {
  const { sides, size } = geometry;
  const { method, smooth, blur, dim, saturation, fps } = options;
  const width = parent.clientWidth,
    height = parent.clientHeight;
  const vw = video.videoWidth,
    vh = video.videoHeight;
  const scale = method === 0 ? Math.max(width / vw, height / vh) : Math.min(width / vw, height / vh);
  const mapAxis = method === 2 ? slices : edgeSlices;
  const ratio = window.devicePixelRatio || 1;
  const pad = Math.ceil(blur * 3);
  const w = sides ? size : width,
    h = sides ? height : size;
  const filters =
    [
      blur && 'blur(' + blur + 'px)',
      dim && 'brightness(' + (100 - dim) + '%)',
      saturation !== 100 && 'saturate(' + saturation + '%)',
    ]
      .filter(Boolean)
      .join(' ') || 'none';

  const strips = [false, true].map((far) => {
    const clip = document.createElement('div');
    clip.setAttribute('aria-hidden', 'true');
    const edge = sides ? (far ? 'right' : 'left') : far ? 'bottom' : 'top';
    clip.style.cssText = `position:absolute;overflow:hidden;pointer-events:none;width:${w}px;height:${h}px;${sides ? 'top' : 'left'}:0;${edge}:0;`;
    // Sample beyond the clip so blur never fades to transparent at a seam.
    const canvas = document.createElement('canvas');
    canvas.dataset.ffzAmbient = ID;
    const cw = w + 2 * pad,
      ch = h + 2 * pad;
    canvas.width = Math.round(cw * ratio);
    canvas.height = Math.round(ch * ratio);
    canvas.style.cssText = `position:absolute;display:block;pointer-events:none;max-width:none;max-height:none;left:${-pad}px;top:${-pad}px;width:${cw}px;height:${ch}px;filter:${filters}`;
    clip.append(canvas);
    const target = smooth ? document.createElement('canvas') : canvas;
    if (smooth) {
      target.width = canvas.width;
      target.height = canvas.height;
    }
    const ctx = target.getContext('2d', { alpha: false });
    const output = canvas.getContext('2d', { alpha: false });
    if (!ctx || !output) return;
    ctx.imageSmoothingQuality = 'high';
    // Work in the coordinates of one centered frame. Crop only the bar area.
    const x0 = (far && sides ? width - w : 0) + (vw * scale - width) / 2 - pad;
    const y0 = (far && !sides ? height - h : 0) + (vh * scale - height) / 2 - pad;
    const xs = mapAxis(x0, cw, vw * scale, vw, canvas.width);
    const ys = mapAxis(y0, ch, vh * scale, vh, canvas.height);
    return {
      clip,
      paint() {
        for (const x of xs)
          for (const y of ys) {
            ctx.setTransform(x.direction, 0, 0, y.direction, x.offset, y.offset);
            ctx.drawImage(video, x.source, y.source, x.extent, y.extent, 0, 0, x.pixels, y.pixels);
          }
      },
      mix(alpha: number) {
        output.globalAlpha = alpha;
        output.drawImage(target, 0, 0);
      },
    };
  });
  const [a, b] = strips;
  if (!a || !b) return;
  const oldPosition = parent.style.position;
  const relative = getComputedStyle(parent).position === 'static';
  if (relative) parent.style.position = 'relative';
  video.after(a.clip, b.clip);
  const useFrames = typeof video.requestVideoFrameCallback === 'function';
  let callback = 0,
    stopped = false,
    due = 0,
    previous = -1;
  let animation = 0,
    lastMix: number | undefined,
    lastSample = 0;
  function blend(time: number) {
    animation = 0;
    if (stopped) return;
    if (document.hidden || !video.isConnected || video.ended || video.parentElement !== parent)
      return stop();
    if (video.paused) return;
    // Sampling is capped separately. Continue blending toward a held sample
    // on display refreshes, then settle exactly if video delivery stalls.
    const done = time - lastSample >= 2.8 * smooth * 5;
    const alpha = done ? 1 : blendWeight(time - (lastMix ?? time), smooth);
    if (alpha > 0) {
      a!.mix(alpha);
      b!.mix(alpha);
      lastMix = time;
    }
    if (!done) animation = requestAnimationFrame(blend);
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(animation);
    if (useFrames) video.cancelVideoFrameCallback(callback);
    else cancelAnimationFrame(callback);
    a!.clip.remove();
    b!.clip.remove();
    if (relative && parent.style.position === 'relative') parent.style.position = oldPosition;
  }
  function draw(time: number) {
    if (stopped) return;
    if (!video.isConnected || video.parentElement !== parent || document.hidden || video.ended)
      return stop();
    if (
      video.readyState >= 2 &&
      !video.seeking &&
      (useFrames || previous !== video.currentTime) &&
      time + 1 >= due
    ) {
      try {
        a!.paint();
        b!.paint();
        if (smooth) {
          lastSample = time;
          if (lastMix === undefined) {
            a!.mix(1);
            b!.mix(1);
            lastMix = time;
          } else if (!animation) {
            lastMix = time;
            animation = requestAnimationFrame(blend);
          }
        }
        previous = video.currentTime;
        if (fps) {
          const interval = 1000 / fps;
          due = (due && time - due < interval ? due : time) + interval;
        }
      } catch {
        return stop();
      }
    }
    // A paused player needs only one draw after a resize, seek or settings change.
    if (!video.paused)
      callback = useFrames ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
  }
  draw(performance.now());
  return stop;
}

export function startAmbient(options: LightingOptions) {
  let video: HTMLVideoElement | null = null;
  let parent: HTMLElement | null = null;
  let visible = true;
  let stop: (() => void) | undefined;
  let pending = 0,
    disposed = false;
  const resize = new ResizeObserver(schedule);
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries)
      if (entry.target === video) {
        visible = entry.isIntersecting;
        if (!visible) clear();
        else schedule();
      }
  });
  const changes = new MutationObserver(schedule);
  function clear() {
    stop?.();
    stop = undefined;
  }
  function find() {
    if (!channel() && !/^\/videos\/\d+/.test(location.pathname)) return null;
    let best: HTMLVideoElement | null = null;
    let area = 0;
    for (const item of document.querySelectorAll('video')) {
      if (!item.closest(PLAYER) || item.closest('[data-a-target="preview-card"]')) continue;
      const score = item.clientWidth * item.clientHeight;
      if (score > area) {
        best = item;
        area = score;
      }
    }
    return best;
  }
  function update() {
    pending = 0;
    clear();
    const next = find();
    if (video !== next || parent !== next?.parentElement) {
      resize.disconnect();
      changes.disconnect();
      visibility.disconnect();
      video = next;
      parent = video?.parentElement ?? null;
      visible = true;
      if (video && parent) {
        resize.observe(video);
        resize.observe(parent);
        changes.observe(video, { attributes: true, attributeFilter: ['style', 'class'] });
        visibility.observe(video);
      }
    }
    if (
      !video ||
      !parent ||
      document.hidden ||
      !visible ||
      video.ended ||
      video === document.pictureInPictureElement ||
      video.seeking ||
      video.readyState < 2
    )
      return;
    const geometry = layout(video, parent);
    if (geometry) stop = lighting(video, parent, geometry, options);
  }
  function schedule() {
    if (!disposed && !pending && !document.hidden) pending = requestAnimationFrame(update);
  }
  function changed(event: Event) {
    if (
      event.target instanceof HTMLVideoElement &&
      event.target !== video &&
      !event.target.closest(PLAYER)
    )
      return;
    if (event.type === 'resize' && !(event.target instanceof HTMLVideoElement)) return;
    if (
      document.hidden ||
      (event.target === video && ['emptied', 'ended', 'enterpictureinpicture'].includes(event.type))
    )
      clear();
    schedule();
  }
  const events = [
    'playing',
    'loadeddata',
    'resize',
    'pause',
    'seeked',
    'emptied',
    'ended',
    'enterpictureinpicture',
    'leavepictureinpicture',
    'visibilitychange',
    'fullscreenchange',
  ];
  for (const event of events) document.addEventListener(event, changed, true);
  const navigation = (window as Window & { navigation?: EventTarget }).navigation;
  navigation?.addEventListener('currententrychange', schedule);
  window.addEventListener('popstate', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  window.addEventListener('pagehide', clear);
  schedule();
  return () => {
    disposed = true;
    cancelAnimationFrame(pending);
    for (const event of events) document.removeEventListener(event, changed, true);
    navigation?.removeEventListener('currententrychange', schedule);
    window.removeEventListener('popstate', schedule);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('pageshow', schedule);
    window.removeEventListener('pagehide', clear);
    resize.disconnect();
    visibility.disconnect();
    changes.disconnect();
    clear();
  };
}
