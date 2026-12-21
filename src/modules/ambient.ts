import { ID, channel } from '../core/shared';
import type { Settings } from '../core/types';

const PLAYER = '.video-player__container, .video-player, [data-a-target="video-player"], .video-ref';
const GLOW_SAMPLES = 128;
const STREAM_INFO = '#live-channel-stream-information';
const CHAT = '.right-column, .chat-room, [data-a-target="right-column-chat-bar"], [data-a-target="chat-scroller"]';
const HALO_LAYOUT_INTERVAL = 120;

function hidden() {
  // FFZ may report document.hidden as false to preserve Twitch quality.
  return document.visibilityState === 'hidden' || document.hidden;
}

function hasGraphicsAcceleration() {
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  try {
    const gl = probe.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    try {
      if (gl.isContextLost()) return false;
      // Some browsers still allow software WebGL with the performance flag.
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
      return !/swiftshader|llvmpipe|softpipe|software|microsoft basic render|\bwarp\b/i.test(renderer);
    } finally {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    return false;
  }
}

const THEATER_SETTING = 'layout.is-theater-mode';
const THEATER_PLAYER = '.persistent-player--theatre, .video-player--theatre, .channel-page__video-player--theatre-mode';
const FADE_SETTING = 'player.fade-pause-buffer';
const GLOW_BLUR = 48;
const EDGE_BAND = 0.1;
const HORIZONTAL_FADE_STRENGTH = 45;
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

function layout(video: HTMLVideoElement, parent: HTMLElement): { bars: Bars | null } | null {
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
    return { bars: bars(width, height, video.videoWidth, video.videoHeight) };
  }
  // A full-size cover/fill element has no bars, even if its aspect ratio differs.
  if (fit === 'fill' || fit === 'cover') {
    if (box.width < area.width - 1 && box.height < area.height - 1) return null;
    return { bars: bars(width, height, box.width, box.height) };
  }
  return null;
}

interface Appearance {
  dim: number;
  saturation: number;
}

interface LightingOptions {
  player: boolean;
  panel: boolean;
  halo: Appearance;
  smooth: number;
  fps: number;
}

interface Frame {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

function filters({ dim, saturation }: Appearance, blur: number) {
  return [
    'blur(' + blur + 'px)',
    dim && 'brightness(' + (100 - dim) + '%)',
    saturation !== 100 && 'saturate(' + saturation + '%)',
  ].filter(Boolean).join(' ');
}

function makeSurface(smooth: number, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.style.cssText = 'position:absolute;display:block;visibility:hidden;pointer-events:none;max-width:none;max-height:none';
  const output = canvas.getContext('2d', { alpha: false });
  const target = smooth ? document.createElement('canvas') : canvas;
  target.width = width;
  target.height = height;
  const ctx = target.getContext('2d', { alpha: false });
  if (!ctx || !output) return;
  ctx.imageSmoothingQuality = 'high';
  return {
    canvas,
    ctx,
    mix(alpha: number) {
      if (target === canvas) return;
      output.globalAlpha = alpha;
      output.drawImage(target, 0, 0);
    },
  };
}

function makeClip() {
  const clip = document.createElement('div');
  clip.setAttribute('aria-hidden', 'true');
  clip.style.cssText = 'position:absolute;overflow:hidden;pointer-events:none';
  return clip;
}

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

function paintEdge(
  ctx: CanvasRenderingContext2D, frame: HTMLCanvasElement, sides: boolean, far: boolean,
) {
  const { width, height } = frame;
  const bandWidth = width * EDGE_BAND;
  const bandHeight = height * EDGE_BAND;
  const x = sides && far ? width - bandWidth : 0;
  const y = !sides && far ? height - bandHeight : 0;
  ctx.drawImage(
    frame, x, y, sides ? bandWidth : width, sides ? height : bandHeight,
    0, 0, sides ? 1 : GLOW_SAMPLES, sides ? GLOW_SAMPLES : 1,
  );
}

function smoothstep(t: number) {
  const value = Math.max(0, Math.min(1, t));
  return value * value * (3 - 2 * value);
}

function edgeOpacity(distance: number, width: number, strength: number) {
  return width ? 1 - strength / 100 * (1 - smoothstep(distance / width)) : 1;
}

const PANEL_FADE = [[0.16, 1], [0.34, 0.85], [0.55, 0.48], [0.73, 0.16], [0.85, 0.03], [0.92, 0]];
const PANEL_MASK = 'linear-gradient(to bottom, ' +
  PANEL_FADE.map(([stop, alpha]) => `rgba(0,0,0,${alpha}) ${Math.round(stop * 100)}%`).join(', ') + ')';

function cornerMixer(width: number, height: number) {
  const create = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  };
  if (!width || !height) return;
  const mask = create(), mix = create();
  if (!mask || !mix) return;
  const pixels = mask.createImageData(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      pixels.data[(y * width + x) * 4 + 3] = Math.round(255 * smoothstep((y + 0.5) / (x + y + 1)));
  mask.putImageData(pixels, 0, 0);
  return (side: HTMLCanvasElement, end: HTMLCanvasElement, right: boolean, bottom: boolean) => {
    mix.globalCompositeOperation = 'copy';
    mix.drawImage(end, right ? GLOW_SAMPLES - 1 : 0, 0, 1, 1, 0, 0, width, height);
    mix.globalCompositeOperation = 'destination-in';
    mix.setTransform(right ? 1 : -1, 0, 0, bottom ? 1 : -1, right ? 0 : width, bottom ? 0 : height);
    mix.drawImage(mask.canvas, 0, 0);
    mix.resetTransform();
    mix.globalCompositeOperation = 'destination-over';
    mix.drawImage(side, 0, bottom ? GLOW_SAMPLES - 1 : 0, 1, 1, 0, 0, width, height);
    return mix.canvas;
  };
}

interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Halo = NonNullable<ReturnType<typeof createHalo>>;

function createHalo(
  width: number, height: number, bars: Bars | null, panel: Region | null, theater: boolean,
  look: Appearance,
) {
  const x = bars?.sides ? bars.size : 0;
  const y = bars && !bars.sides ? bars.size : 0;
  const videoWidth = width - 2 * x, videoHeight = height - 2 * y;
  if (videoWidth < 1 || videoHeight < 1) return;
  // Base the texture on the player, with space for the light to continue past its crop.
  const reachX = x + width * 0.075;
  const reachY = y + Math.max(96, height * 0.2);
  const fieldWidth = videoWidth + 2 * reachX, fieldHeight = videoHeight + 2 * reachY;
  const scale = 256 / Math.max(fieldWidth, fieldHeight);
  const surface = makeSurface(0, Math.ceil(fieldWidth * scale), Math.ceil(fieldHeight * scale));
  const mask = document.createElement('canvas');
  if (!surface) return;
  const { ctx, canvas } = surface;
  const tw = mask.width = canvas.width, th = mask.height = canvas.height;
  // Filter the shared texture once at its own resolution. Each region just scales it.
  const filtered = makeSurface(0, tw, th);
  if (filtered && 'filter' in filtered.ctx) {
    filtered.ctx.filter = filters(look, GLOW_BLUR * scale);
    filtered.ctx.globalCompositeOperation = 'copy';
  }
  const texture = filtered?.ctx.filter && filtered.ctx.filter !== 'none' ? filtered : undefined;
  const maskContext = mask.getContext('2d');
  if (!maskContext) return;
  const alpha = maskContext.createImageData(tw, th);
  // Keep the inner corners bright even on a large player or with a short glow reach.
  const radius = Math.min(videoWidth / reachX, videoHeight / reachY, 1) * 0.32;
  // Let the field reach zero before the page clips the canvas on wide and narrow layouts.
  const left = Math.max(0, panel?.x ?? 0);
  const right = Math.min(width, panel ? panel.x + panel.width : width);
  const horizontalWidth = Math.min(64, reachX * 0.5);
  // Theater crops the halo to the player. Do not wrap a second fade around that crop.
  const sideFade = theater ? 0 : (x ? Math.min(horizontalWidth, x) : horizontalWidth);
  const topFade = theater ? 0 : Math.min(64, reachY * 0.5, y);
  const bottomFade = panel ? 0 : topFade;
  for (let j = 0; j < th; j++) {
    const worldY = (j + 0.5) * fieldHeight / th + y - reachY;
    const dy = (Math.abs(worldY - height / 2) - videoHeight / 2) / reachY + radius;
    const vertical = edgeOpacity(worldY, topFade, 100) *
      edgeOpacity(height - worldY, bottomFade, 100);
    for (let i = 0; i < tw; i++) {
      const worldX = (i + 0.5) * fieldWidth / tw + x - reachX;
      const dx = (Math.abs(worldX - width / 2) - videoWidth / 2) / reachX + radius;
      const distance = Math.hypot(Math.max(0, dx), Math.max(0, dy)) + Math.min(0, Math.max(dx, dy)) - radius;
      const horizontal = edgeOpacity(Math.min(worldX - left, right - worldX), sideFade, HORIZONTAL_FADE_STRENGTH);
      const strength = (1 - smoothstep(distance)) * horizontal * vertical;
      alpha.data[(j * tw + i) * 4 + 3] = Math.round(255 * strength);
    }
  }
  maskContext.putImageData(alpha, 0, 0);

  const px = Math.round(reachX * tw / fieldWidth), py = Math.round(reachY * th / fieldHeight);
  const iw = tw - 2 * px, ih = th - 2 * py;
  const mixCorner = cornerMixer(px, py);
  const edges = [true, false].flatMap(sides =>
    [false, true].map(far => ({
      sides, far, sample: makeSurface(0, sides ? 1 : GLOW_SAMPLES, sides ? GLOW_SAMPLES : 1),
    })),
  );
  let previous: Frame | undefined;
  return {
    canvas: texture?.canvas ?? canvas,
    mask,
    cssFilter: texture ? '' : filters(look, GLOW_BLUR),
    cssMask: texture ? '' : `url("${mask.toDataURL()}")`,
    width: fieldWidth, height: fieldHeight,
    x: x - reachX, y: y - reachY,
    paint(frame: Frame) {
      if (frame === previous) return;
      ctx.drawImage(frame.canvas, px, py, iw, ih);
      for (const { sides, far, sample } of edges) {
        if (!sample) continue;
        paintEdge(sample.ctx, frame.canvas, sides, far);
        if (sides)
          ctx.drawImage(sample.canvas, far ? px + iw : 0, py, px, ih);
        else
          ctx.drawImage(sample.canvas, px, far ? py + ih : 0, iw, py);
      }

      // At the player-panel join the corner starts in the side's color and blends toward the bottom.
      for (const [j, farY] of [false, true].entries()) {
        for (const [i, farX] of [false, true].entries()) {
          const side = edges[i].sample?.canvas, top = edges[j + 2].sample?.canvas;
          const cx = farX ? px + iw : 0, cy = farY ? py + ih : 0;
          if (mixCorner && side && top)
            ctx.drawImage(mixCorner(side, top, farX, farY), cx, cy);
          else if (side)
            ctx.drawImage(side, 0, farY ? GLOW_SAMPLES - 1 : 0, 1, 1, cx, cy, px, py);
          else if (top)
            ctx.drawImage(top, farX ? GLOW_SAMPLES - 1 : 0, 0, 1, 1, cx, cy, px, py);
        }
      }
      texture?.ctx.drawImage(canvas, 0, 0);
      previous = frame;
    },
  };
}

function cssHaloSurface(halo: Halo, smooth: number, { x, y }: Region) {
  const surface = makeSurface(smooth, halo.canvas.width, halo.canvas.height);
  if (!surface) return;
  const { canvas, ctx } = surface;
  canvas.style.left = `${halo.x - x}px`;
  canvas.style.top = `${halo.y - y}px`;
  canvas.style.width = `${halo.width}px`;
  canvas.style.height = `${halo.height}px`;
  canvas.style.maskImage = halo.cssMask;
  canvas.style.maskSize = '100% 100%';
  canvas.style.filter = halo.cssFilter;
  return {
    ...surface,
    paint(frame: Frame) {
      halo.paint(frame);
      ctx.drawImage(halo.canvas, 0, 0);
    },
  };
}

function haloSurface(halo: Halo, smooth: number, region: Region, panel = false) {
  if (halo.cssFilter) return cssHaloSurface(halo, smooth, region);
  const scaleX = halo.canvas.width / halo.width, scaleY = halo.canvas.height / halo.height;
  const x = (region.x - halo.x) * scaleX, y = (region.y - halo.y) * scaleY;
  const w = region.width * scaleX, h = region.height * scaleY;
  if (w <= 0 || h <= 0) return;
  const width = Math.ceil(w), height = Math.ceil(h);
  const surface = makeSurface(smooth, width, height);
  if (!surface) return;
  const mask = document.createElement('canvas');
  const canvas = document.createElement('canvas');
  mask.width = canvas.width = width;
  mask.height = canvas.height = height;
  const matte = mask.getContext('2d'), output = canvas.getContext('2d');
  if (!matte || !output) return;
  canvas.style.cssText = surface.canvas.style.cssText;
  canvas.style.left = canvas.style.top = '0';
  canvas.style.width = region.width + 'px';
  canvas.style.height = region.height + 'px';

  // Crop the static mask at texture resolution along with the color. The browser
  // composites only the small visible strip, with no element-sized CSS effects.
  matte.drawImage(halo.mask, x, y, w, h, 0, 0, width, height);
  if (panel) {
    const fade = matte.createLinearGradient(0, 0, 0, height);
    for (const [stop, alpha] of PANEL_FADE) fade.addColorStop(stop, `rgba(0,0,0,${alpha})`);
    matte.globalCompositeOperation = 'destination-in';
    matte.fillStyle = fade;
    matte.fillRect(0, 0, width, height);
  }

  const present = () => {
    output.globalCompositeOperation = 'copy';
    output.drawImage(surface.canvas, 0, 0);
    output.globalCompositeOperation = 'destination-in';
    output.drawImage(mask, 0, 0);
  };

  return {
    canvas,
    paint(frame: Frame) {
      halo.paint(frame);
      surface.ctx.drawImage(halo.canvas, x, y, w, h, 0, 0, width, height);
      if (!smooth) present();
    },
    mix(alpha: number) {
      if (!smooth) return;
      surface.mix(alpha);
      present();
    },
  };
}

function playerStrips(
  { sides, size }: Bars, width: number, height: number, smooth: number, halo: Halo,
) {
  const w = sides ? size : width;
  const h = sides ? height : size;

  function strip(far: boolean) {
    const surface = haloSurface(halo, smooth, {
      x: sides && far ? width - w : 0, y: !sides && far ? height - h : 0, width: w, height: h,
    });
    if (!surface) return;
    const clip = makeClip();
    clip.dataset.ffzAmbientClip = ID;
    clip.style[sides ? 'top' : 'left'] = '0';
    clip.style[sides ? (far ? 'right' : 'left') : far ? 'bottom' : 'top'] = '0';
    clip.style.width = w + 'px';
    clip.style.height = h + 'px';
    surface.canvas.dataset.ffzAmbient = ID;
    clip.append(surface.canvas);
    return { clip, ...surface };
  }

  const a = strip(false), b = strip(true);
  return a && b ? [a, b] as const : null;
}

function panelBounds(panel: HTMLElement, host: HTMLElement): Region {
  const rect = panel.getBoundingClientRect(), anchor = host.getBoundingClientRect();
  return {
    x: rect.left + panel.clientLeft - anchor.left - host.clientLeft,
    y: rect.top + panel.clientTop - anchor.top - host.clientTop,
    width: panel.clientWidth,
    height: panel.clientHeight,
  };
}

function panelStrip(
  panel: HTMLElement, bounds: Region, halo: Halo, smooth: number,
) {
  const profile = haloSurface(halo, smooth, bounds, true);
  if (!profile) return;
  const clip = makeClip();
  clip.dataset.ffzAmbientPanel = ID;
  clip.style.inset = '0';
  clip.style.zIndex = '-1';
  if (halo.cssFilter) clip.style.maskImage = PANEL_MASK;
  clip.append(profile.canvas);
  const oldPosition = panel.style.position;
  const oldIsolation = panel.style.isolation;
  const relative = getComputedStyle(panel).position === 'static';
  if (relative) panel.style.position = 'relative';
  panel.style.isolation = 'isolate';
  panel.prepend(clip);
  return {
    clip,
    canvas: profile.canvas,
    width: bounds.width,
    height: bounds.height,
    mix: profile.mix,
    paint: profile.paint,
    x: bounds.x,
    y: bounds.y,
    stop() {
      clip.remove();
      if (relative && panel.style.position === 'relative') panel.style.position = oldPosition;
      if (panel.style.isolation === 'isolate') panel.style.isolation = oldIsolation;
    },
  };
}

function lighting(
  video: HTMLVideoElement, parent: HTMLElement, host: HTMLElement,
  geometry: Bars | null, contentBars: Bars | null, panel: HTMLElement | null,
  options: LightingOptions & { economical: boolean }, theater: boolean,
  saved?: Frame,
) {
  const path = location.pathname;
  const width = host.clientWidth, height = host.clientHeight;
  const vw = video.videoWidth || saved?.width || 0;
  const vh = video.videoHeight || saved?.height || 0;
  const bounds = panel && panelBounds(panel, host);
  const halo = createHalo(width, height, contentBars, bounds, theater, options.halo);
  if (!halo) return;
  const strips = geometry && playerStrips(geometry, width, height, options.smooth, halo);
  const below = panel && bounds &&
    panelStrip(panel, bounds, halo, options.smooth);
  const surfaces = [...(strips || []), ...(below ? [below] : [])];
  if (!surfaces.length) return;
  const oldHostPosition = host.style.position;
  const positionHost = host !== parent && getComputedStyle(host).position === 'static';
  const oldPosition = parent.style.position;
  const relative = !!strips && getComputedStyle(parent).position === 'static';
  if (relative) parent.style.position = 'relative';
  if (strips) video.after(...strips.map(({ clip }) => clip));

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GLOW_SAMPLES;
  const sample = canvas.getContext('2d', { alpha: false });
  if (sample) sample.imageSmoothingQuality = 'high';

  let frame = saved;
  let pending = 0;
  let stopped = false;
  let held = false;
  let nestedControls = false;
  let previous = video.currentTime;
  let due = 0;
  let retryAt = 0;
  let failures = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let lastMix = 0;
  let mixDue = 0;
  let lastSample = 0;
  let mixing = false;
  let painted = false;
  let needsSample = !saved;
  const { economical, smooth, fps } = options;
  const interval = fps ? 1000 / fps : 0;
  const mixInterval = economical ? interval : 0;

  function nextUpdate(deadline: number, time: number, interval: number) {
    return (deadline && time - deadline < interval ? deadline : time) + interval;
  }

  function paint(next: Frame, time: number, immediate: boolean) {
    for (const surface of surfaces) {
      surface.paint(next);
      if (immediate || !painted) surface.mix(1);
      if (!painted) surface.canvas.style.visibility = 'visible';
    }
    mixing = !!smooth && painted && !immediate;
    lastSample = time;
    if (!mixing) {
      lastMix = time;
      mixDue = time + mixInterval;
    }
    painted = true;
  }

  if (frame && !needsSample) paint(frame, performance.now(), true);

  function suspend() {
    cancelAnimationFrame(pending);
    clearTimeout(retryTimer);
    retryTimer = undefined;
    pending = 0;
    mixing = false;
  }

  function queueFrame() {
    if (pending || retryTimer !== undefined || hidden()) return;
    const delay = retryAt - performance.now();
    if (delay > 0) {
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        queueFrame();
      }, delay);
    } else {
      pending = requestAnimationFrame(tick);
    }
  }

  function tick(time: number) {
    pending = 0;
    if (stopped || held || hidden() || !video.isConnected || video.parentElement !== parent || video.ended)
      return;
    const position = video.currentTime;
    if (sample && video.readyState >= 2 && !video.seeking &&
      (needsSample || position !== previous) && time + 1 >= due) {
      try {
        sample.drawImage(video, 0, 0, canvas.width, canvas.height);
        const next = { canvas, width: vw, height: vh };
        paint(next, time, video.paused || needsSample);
        frame = next;
        failures = 0;
        retryAt = 0;
        previous = position;
        needsSample = false;
        due = nextUpdate(due, time, interval);
      } catch {
        // Retain the last visible glow and wait before asking the decoder again.
        retryAt = time + 500 * 2 ** Math.min(failures++, 4);
        queueFrame();
        return;
      }
    }
    if (mixing && time + 1 >= mixDue) {
      const settled = time - lastSample >= 2.8 * smooth * 5;
      for (const surface of surfaces)
        surface.mix(settled ? 1 : blendWeight(time - lastMix, smooth));
      lastMix = time;
      mixDue = nextUpdate(mixDue, time, mixInterval);
      mixing = !settled;
    }
    // Use the browser's paint loop without registering callbacks on the video element.
    if (!video.paused) queueFrame();
  }

  function placePaused() {
    if (!strips) return;
    const [first, second] = strips.map(({ clip }) => clip);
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
    if (held && !stopped && !hidden()) placePaused();
  });
  function freeze(now: Bars | null) {
    if (!painted || stopped) return;
    if (!held) {
      held = true;
      suspend();
      if (strips) {
        if (positionHost) host.style.position = 'relative';
        pausedChildren.observe(host, { childList: true });
        if (host !== parent) pausedChildren.observe(parent, { childList: true });
      }
    }
    placePaused();
    if (!strips) return;
    for (const strip of strips) strip.clip.style.display = now ? 'block' : 'none';
  }

  function resume(force: boolean) {
    if (stopped) return;
    if (held) {
      held = false;
      pausedChildren.disconnect();
      if (strips) {
        if (positionHost && host.style.position === 'relative') host.style.position = oldHostPosition;
        for (const { clip } of strips) clip.style.removeProperty('z-index');
        video.after(...strips.map(({ clip }) => clip));
      }
    }
    if (force) needsSample = true;
    queueFrame();
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    suspend();
    pausedChildren.disconnect();
    if (held && strips && positionHost && host.style.position === 'relative')
      host.style.position = oldHostPosition;
    for (const strip of strips || []) strip.clip.remove();
    if (relative && parent.style.position === 'relative') parent.style.position = oldPosition;
    if (below) below.stop();
  }

  return {
    stop, freeze, resume, suspend, path, host, video, parent, width, height,
    geometry: strips ? geometry : null,
    panel: below ? panel : null,
    panelWidth: below ? below.width : 0,
    panelHeight: below ? below.height : 0,
    panelX: below ? below.x : 0,
    panelY: below ? below.y : 0,
    contentBars,
    theater,
    frame: () => frame,
    connected: () => !stopped && surfaces.every(({ clip }) => clip.isConnected),
    detached: () => !stopped && surfaces.some(({ clip }) => !clip.isConnected),
  };
}

export function startAmbient(initial: LightingOptions, settings: Settings) {
  let options = initial;
  const appearance = document.createElement('style');
  const clipSelector = `[data-ffz-ambient-clip="${ID}"]`;
  const panelSelector = `[data-ffz-ambient-panel="${ID}"]`;
  const fadeEvent = `:changed:${FADE_SETTING}` as const;
  const theaterEvent = `:changed:${THEATER_SETTING}` as const;
  function syncAppearance() {
    const fade = settings.get(FADE_SETTING) === true
      ? `.video-player__container:is([data-paused="true"], [data-buffering="true"])
            ${clipSelector}, ${panelSelector}[data-ffz-player-faded="true"] {
          filter: grayscale(0.25) brightness(0.5);
        }`
      : '';
    appearance.textContent = `
      :root.tw-root--theme-light ${panelSelector} { opacity: 0.24; }
      ${fade}`;
  }
  settings.on?.(fadeEvent, syncAppearance);
  settings.on?.(theaterEvent, schedule);
  syncAppearance();
  document.head.append(appearance);

  let video: HTMLVideoElement | null = null;
  let parent: HTMLElement | null = null;
  let host: HTMLElement | null = null;
  let media: HTMLElement | null = null;
  let info: HTMLElement | null = null;
  let layoutAncestors = new Set<HTMLElement>();
  let layer: ReturnType<typeof lighting>;
  let economical: boolean | undefined;
  let redraw = false, rebuild = false, disposed = false;
  let pending = 0;
  let lastLayout = 0;
  let layoutTimer: ReturnType<typeof setTimeout> | undefined;
  const seen = new Map<Element, boolean>();
  const resize = new ResizeObserver(schedule);
  const viewport = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) seen.set(target, isIntersecting);
    schedule();
  });
  const changes = new MutationObserver(schedule);
  const fade = new MutationObserver(syncFade);
  const tree = new MutationObserver((records) => {
    if (hidden()) return;
    // A channel update can keep the same section while replacing its contents.
    if ((video && !video.isConnected) || (info && !info.isConnected) || layer?.detached() ||
      records.some(({ type, target, addedNodes }) => {
        if (target instanceof Element && target.closest(CHAT)) return false;
        if (type === 'attributes')
          return !!options.panel && (target === info || (target as Element).matches(STREAM_INFO));
        for (const node of addedNodes)
          if (node instanceof Element &&
            (node.matches('video, ' + STREAM_INFO) || node.querySelector('video, ' + STREAM_INFO)))
            return true;
        return false;
      }))
      schedule();
  });
  const visibility = { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'] };

  function syncFade() {
    const clip = info?.querySelector(panelSelector) as HTMLElement | null;
    if (clip) clip.dataset.ffzPlayerFaded = String(
      media?.dataset.paused === 'true' || media?.dataset.buffering === 'true',
    );
  }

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

  function observe(next: HTMLVideoElement | null, wrap: HTMLElement | null,
    nextHost: HTMLElement | null, nextInfo: HTMLElement | null) {
    // Twitch toggles visibility on layout wrappers during client-side navigation.
    const ancestors = new Set<HTMLElement>();
    for (const element of [nextInfo, nextHost])
      for (let ancestor = element?.parentElement; ancestor; ancestor = ancestor.parentElement)
        ancestors.add(ancestor);
    if (next === video && wrap === parent && nextHost === host && nextInfo === info &&
      ancestors.size === layoutAncestors.size &&
      Array.from(ancestors).every(element => layoutAncestors.has(element))) return;
    layoutAncestors = ancestors;
    resize.disconnect();
    viewport.disconnect();
    changes.disconnect();
    fade.disconnect();
    seen.clear();
    video = next;
    parent = wrap;
    host = nextHost;
    info = nextInfo;
    media = wrap?.closest('.video-player__container') ?? wrap;
    for (const target of new Set([next, wrap, nextHost, nextInfo])) {
      if (!target) continue;
      resize.observe(target);
      changes.observe(target, visibility);
    }
    for (const ancestor of layoutAncestors) changes.observe(ancestor, visibility);
    if (nextHost) viewport.observe(nextHost);
    if (nextInfo) viewport.observe(nextInfo);
    if (media) fade.observe(media, { attributes: true, attributeFilter: ['data-paused', 'data-buffering'] });
  }

  function eligiblePanel(panel: HTMLElement, player: HTMLElement) {
    // Sidebar dialogs can set aria-hidden on the visually unchanged page.
    if (document.fullscreenElement || seen.get(panel) === false ||
      panel.closest('[hidden]') || getComputedStyle(panel).visibility !== 'visible')
      return false;
    const a = panel.getBoundingClientRect(), b = player.getBoundingClientRect();
    return a.width > 0 && a.height > 0 && a.bottom > 0 && a.top < window.innerHeight &&
      a.top >= b.bottom - 2 && a.top - b.bottom <= 48 && a.right > b.left && a.left < b.right;
  }

  function update() {
    pending = 0;
    if (hidden()) return;
    let next = find();
    const samePath = layer?.path === location.pathname;
    // A paused Twitch player may temporarily detach the video or hide it behind a poster.
    if (!next && layer?.video.paused && samePath && layer.host.isConnected)
      next = layer.video;
    const canHold = !!(layer && samePath && next === layer.video && next.paused &&
      layer.frame() && layer.connected());
    const wrap = next?.parentElement ?? (canHold ? layer!.parent : null);
    const nextHost = canHold ? layer!.host : wrap && pauseHost(wrap);
    const panel = options.panel && channel() ? document.querySelector<HTMLElement>(STREAM_INFO) : null;
    observe(next, wrap, nextHost, panel);
    if (!next || !wrap || !nextHost || next.ended || next === document.pictureInPictureElement) {
      clear();
      return;
    }
    const theater = !document.fullscreenElement &&
      (settings.get(THEATER_SETTING) === true || !!wrap.closest(THEATER_PLAYER));
    const measured = layout(next, wrap);
    const source = samePath && layer?.video === next && layer.parent === wrap ? layer.frame() : undefined;
    const contentBars = !measured && canHold && source
      ? bars(nextHost.clientWidth, nextHost.clientHeight, source.width, source.height)
      : measured?.bars ?? null;
    const geometry = options.player && seen.get(nextHost) !== false ? contentBars : null;
    const below = (measured || canHold) && panel && eligiblePanel(panel, nextHost) ? panel : null;
    const bounds = below && panelBounds(below, nextHost);
    const samePanel = below === layer?.panel && (!bounds ||
      (bounds.width === layer.panelWidth && bounds.height === layer.panelHeight &&
        Math.abs(bounds.x - layer.panelX) < 0.5 && Math.abs(bounds.y - layer.panelY) < 0.5));
    const sameAxis = geometry?.sides === layer?.geometry?.sides;
    const sameSize = layer?.width === nextHost.clientWidth && layer.height === nextHost.clientHeight &&
      geometry?.size === layer.geometry?.size && contentBars?.size === layer.contentBars?.size &&
      contentBars?.sides === layer.contentBars?.sides;
    const sameResolution = !source || !next.videoWidth ||
      (source.width === next.videoWidth && source.height === next.videoHeight);
    const sameLayer = sameResolution && layer?.connected() && samePath && layer.video === next &&
      layer.parent === wrap && layer.host === nextHost && layer.theater === theater && !rebuild;
    const keep = sameLayer && samePanel && sameAxis && sameSize;
    const needsRedraw = redraw;
    redraw = rebuild = false;

    // During a resize animation, limit mask generation and still apply the final bounds.
    const wait = lastLayout + HALO_LAYOUT_INTERVAL - performance.now();
    if (sameLayer && !keep && below === layer!.panel && sameAxis && wait > 0) {
      layoutTimer ??= setTimeout(() => {
        layoutTimer = undefined;
        schedule();
      }, wait);
      if (canHold && !needsRedraw) layer!.freeze(geometry);
      else layer!.resume(needsRedraw);
      return;
    }
    clearTimeout(layoutTimer);
    layoutTimer = undefined;
    if (keep) {
      if (canHold && !needsRedraw) layer!.freeze(geometry);
      else layer!.resume(needsRedraw);
      return;
    }
    if (canHold && !measured && !below && !layer!.panel && options.player &&
      !geometry && !needsRedraw) {
      layer!.freeze(null);
      return;
    }
    clear();
    if (!geometry && !below) return;
    if (!source && (next.seeking || next.readyState < 2)) return;
    economical ??= !hasGraphicsAcceleration();
    layer = lighting(next, wrap, nextHost, geometry, contentBars, below,
      { ...options, economical }, theater, sameResolution ? source : undefined);
    lastLayout = performance.now();
    if (next.paused && source && sameResolution && !needsRedraw) layer?.freeze(geometry);
    else layer?.resume(!source || !sameResolution || needsRedraw);
    syncFade();
  }

  function schedule() {
    if (disposed || pending || hidden()) return;
    pending = requestAnimationFrame(update);
  }

  function changed(event: Event) {
    if (event.target instanceof HTMLVideoElement && event.target !== video &&
      !event.target.closest(PLAYER)) return;
    if (event.type === 'resize' && !(event.target instanceof HTMLVideoElement)) return;
    if (event.target === video) {
      if (event.type === 'pause' && !hidden()) layer?.freeze(layer.geometry);
      if (event.type === 'seeked' || event.type === 'loadeddata') redraw = true;
    }
    schedule();
  }
  function suspend() {
    cancelAnimationFrame(pending);
    clearTimeout(layoutTimer);
    layoutTimer = undefined;
    pending = 0;
    layer?.suspend();
  }
  function visibilityChanged() {
    if (hidden()) suspend();
    else schedule();
  }

  function layoutChanged(event: Event) {
    // Scrolling another part of the site, such as chat, cannot move either region.
    if (info && (event.target === document || layoutAncestors.has(event.target as HTMLElement)))
      schedule();
  }

  const events = ['playing', 'canplay', 'loadeddata', 'resize', 'pause', 'seeked', 'emptied',
    'ended', 'enterpictureinpicture', 'leavepictureinpicture', 'fullscreenchange'];
  for (const event of events) document.addEventListener(event, changed, true);
  document.addEventListener('visibilitychange', visibilityChanged);
  document.addEventListener('scroll', layoutChanged, { capture: true, passive: true });
  document.addEventListener('transitionend', layoutChanged);
  const navigation = (window as Window & { navigation?: EventTarget }).navigation;
  navigation?.addEventListener('currententrychange', schedule);
  window.addEventListener('popstate', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', visibilityChanged);
  window.addEventListener('pagehide', suspend);
  tree.observe(document.body, { subtree: true, childList: true, attributeFilter: ['id'] });
  schedule();

  return {
    setOptions(next: LightingOptions) {
      const changed = options.smooth !== next.smooth || options.fps !== next.fps ||
        options.panel !== next.panel || options.player !== next.player ||
        options.halo.dim !== next.halo.dim || options.halo.saturation !== next.halo.saturation;
      options = next;
      syncAppearance();
      if (changed) {
        rebuild = true;
        schedule();
      }
    },
    stop() {
      disposed = true;
      settings.off?.(fadeEvent, syncAppearance);
      settings.off?.(theaterEvent, schedule);
      appearance.remove();
      suspend();
      for (const event of events) document.removeEventListener(event, changed, true);
      document.removeEventListener('visibilitychange', visibilityChanged);
      document.removeEventListener('scroll', layoutChanged, true);
      document.removeEventListener('transitionend', layoutChanged);
      navigation?.removeEventListener('currententrychange', schedule);
      window.removeEventListener('popstate', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pageshow', visibilityChanged);
      window.removeEventListener('pagehide', suspend);
      resize.disconnect();
      viewport.disconnect();
      changes.disconnect();
      fade.disconnect();
      tree.disconnect();
      clear();
    },
  };
}
