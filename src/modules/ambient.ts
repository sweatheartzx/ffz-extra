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

// A pause poster can replace or hide the video wrapper. Only move the
// strips to an ancestor that covers exactly the same player rectangle.
function pauseHost(parent: HTMLElement) {
  // Prefer the media container. The outer player also owns the controls.
  const container = '.video-player__container, [data-a-target="video-player"], .video-player';
  if (parent.matches(container)) return parent;
  const rect = parent.getBoundingClientRect();
  let host = parent;
  for (let el = parent.parentElement; el; el = el.parentElement) {
    if (!el.matches(PLAYER)) continue;
    const box = el.getBoundingClientRect();
    if (
      Math.abs(rect.left - box.left) > 1 ||
      Math.abs(rect.top - box.top) > 1 ||
      Math.abs(rect.width - box.width) > 1 ||
      Math.abs(rect.height - box.height) > 1
    )
      break;
    host = el;
    if (el.matches(container)) break;
  }
  return host;
}

// Follow the media's stacking level. A pause poster can arrive after the
// pause event. Never append above the player's gradient, badges or buttons.
function placeOverPoster(
  host: HTMLElement,
  video: HTMLVideoElement,
  first: HTMLElement,
  second: HTMLElement,
) {
  let media: Element | null = null;
  let level = 0;
  const ui =
    '.video-player__overlay, .player-controls, .player-overlay-background, button, [role="button"], [data-a-target^="player-"]';
  for (const el of host.children) {
    if (el === first || el === second) continue;
    const source = el.contains(video);
    if (!source) {
      if (el.matches(ui) || el.querySelector(ui)) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
      if (
        !el.matches('canvas, img, .video-ref, [data-a-target="video-ref"]') &&
        (!style.backgroundColor.startsWith('rgb(') ||
          style.backgroundImage !== 'none' ||
          el.childElementCount)
      )
        continue;
      const rect = el.getBoundingClientRect(),
        area = host.getBoundingClientRect();
      if (
        Math.abs(rect.width - area.width) > 1 ||
        Math.abs(rect.height - area.height) > 1 ||
        Math.abs(rect.left - area.left) > 1 ||
        Math.abs(rect.top - area.top) > 1
      )
        continue;
    }
    media = el;
    level = Math.max(level, Number(getComputedStyle(el).zIndex) || 0);
  }
  first.style.zIndex = second.style.zIndex = level ? String(level) : 'auto';
  // Insertion order resolves equal z-indices, including the common auto case.
  const next = media ? media.nextSibling : host.firstChild;
  if (next !== first || first.nextSibling !== second) {
    if (media) media.after(first, second);
    else host.prepend(first, second);
  }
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
      canvas,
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
  const host = pauseHost(parent);
  const path = location.pathname;
  const oldHostPosition = host.style.position;
  const positionHost = host !== parent && getComputedStyle(host).position === 'static';
  const oldPosition = parent.style.position;
  const relative = getComputedStyle(parent).position === 'static';
  if (relative) parent.style.position = 'relative';
  video.after(a.clip, b.clip);
  const useFrames = typeof video.requestVideoFrameCallback === 'function';
  let callback = 0,
    stopped = false,
    held = false,
    painted = false,
    due = 0,
    previous = -1;
  let animation = 0,
    lastMix: number | undefined,
    lastSample = 0;
  function blend(time: number) {
    animation = 0;
    if (stopped || held || video.paused) return;
    if (document.hidden || !video.isConnected || video.ended || video.parentElement !== parent)
      return stop();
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
  function cancel() {
    cancelAnimationFrame(animation);
    if (useFrames) video.cancelVideoFrameCallback(callback);
    else cancelAnimationFrame(callback);
    callback = animation = 0;
  }
  // Twitch can put the visible controls *inside* video-ref, beside the
  // video. Keep the same paint order as playback, even when a second set
  // of controls exists outside the wrapper or the inner HUD remounts.
  let nestedControls = false;
  function placePaused() {
    const first = a!.clip,
      second = b!.clip;
    const hud = parent.querySelector(
      ':scope > .video-player__default-player, :scope > .video-player__overlay',
    );
    if (hud) nestedControls = true;
    if (nestedControls && parent.isConnected && host.contains(parent)) {
      first.style.removeProperty('z-index');
      second.style.removeProperty('z-index');
      if (video.parentElement === parent) {
        if (video.nextSibling !== first || first.nextSibling !== second) video.after(first, second);
      } else if (hud && (hud.previousSibling !== second || second.previousSibling !== first)) {
        hud.before(first, second);
      }
      return;
    }
    placeOverPoster(host, video, first, second);
  }
  const pausedChildren = new MutationObserver(() => {
    if (held && !stopped) placePaused();
  });
  function freeze() {
    if (
      !painted ||
      stopped ||
      !host.isConnected ||
      location.pathname !== path ||
      video.ended ||
      document.pictureInPictureElement === video
    )
      return false;
    if (!held) {
      held = true;
      cancel();
      if (positionHost) host.style.position = 'relative';
      pausedChildren.observe(host, { childList: true });
      if (host !== parent) pausedChildren.observe(parent, { childList: true });
    }
    placePaused();
    const mount = a!.clip.parentElement ?? host;
    const widthNow = mount.clientWidth,
      heightNow = mount.clientHeight;
    const now = bars(widthNow, heightNow, vw, vh);
    const across = now?.sides ?? sides;
    const clipW = across ? (now?.size ?? 0) : widthNow;
    const clipH = across ? heightNow : (now?.size ?? 0);
    // Reuse the already blended pixels, even after the decoder has been
    // emptied. Never ask a detached or hidden video for another frame.
    for (const [i, { clip, canvas }] of [a!, b!].entries()) {
      clip.style.display = now ? 'block' : 'none';
      clip.style.inset = 'auto';
      clip.style[across ? 'top' : 'left'] = '0';
      clip.style[across ? (i ? 'right' : 'left') : i ? 'bottom' : 'top'] = '0';
      clip.style.width = clipW + 'px';
      clip.style.height = clipH + 'px';
      canvas.style.width = clipW + 2 * pad + 'px';
      canvas.style.height = clipH + 2 * pad + 'px';
    }
    return true;
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    pausedChildren.disconnect();
    cancel();
    if (held && positionHost && host.style.position === 'relative')
      host.style.position = oldHostPosition;
    a!.clip.remove();
    b!.clip.remove();
    if (relative && parent.style.position === 'relative') parent.style.position = oldPosition;
  }
  function draw(time: number) {
    if (stopped || held || (painted && video.paused)) return;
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
        painted = true;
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
  return { stop, freeze, host, video, path, width, height };
}

export function startAmbient(options: LightingOptions) {
  let video: HTMLVideoElement | null = null;
  let parent: HTMLElement | null = null;
  let visible = true;
  let layer: ReturnType<typeof lighting>;
  let redraw = false;
  let pending = 0,
    disposed = false;
  const resize = new ResizeObserver(schedule);
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries)
      if (entry.target === parent) {
        visible = entry.isIntersecting;
        if (!visible && !video?.paused) clear();
        else schedule();
      }
  });
  const changes = new MutationObserver(schedule);
  function clear() {
    layer?.stop();
    layer = undefined;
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
    const next = find();
    const seek = redraw;
    redraw = false;
    if (
      layer &&
      layer.video.paused &&
      !layer.video.ended &&
      (!next || next === layer.video || next.paused) &&
      layer.host.isConnected &&
      location.pathname === layer.path &&
      document.pictureInPictureElement !== layer.video
    ) {
      const resized = layer.width !== layer.host.clientWidth || layer.height !== layer.host.clientHeight;
      const canRedraw =
        next === layer.video &&
        parent &&
        visible &&
        !document.hidden &&
        !next.seeking &&
        next.readyState >= 2 &&
        next.videoWidth &&
        getComputedStyle(next).opacity !== '0' &&
        getComputedStyle(next).visibility === 'visible';
      // Discard the held strips if the user switches to a full-bleed fit.
      const fit = canRedraw && getComputedStyle(next).objectFit;
      const filled =
        (fit === 'cover' || fit === 'fill') &&
        next!.clientWidth >= parent!.clientWidth - 1 &&
        next!.clientHeight >= parent!.clientHeight - 1;
      if (!filled && (!canRedraw || (!seek && !resized)) && layer.freeze()) return;
    }
    clear();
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
        visibility.observe(parent);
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
    if (geometry) {
      layer = lighting(video, parent, geometry, options);
      if (layer && video.paused) layer.freeze();
      if (layer && layer.host !== parent) resize.observe(layer.host);
    }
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
    if (event.target === video) {
      if (event.type === 'pause' && video?.paused) layer?.freeze();
      if (event.type === 'seeked') redraw = true;
      if (
        event.type === 'ended' ||
        event.type === 'enterpictureinpicture' ||
        (event.type === 'emptied' && !video?.paused)
      )
        clear();
    }
    if (document.hidden && !video?.paused) clear();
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
