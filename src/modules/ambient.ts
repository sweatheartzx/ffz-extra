import { ID, channel } from '../core/shared';
import { locale } from '../core/labels';
import type { Settings } from '../core/types';

const PLAYER = '.video-player__container, .video-player, [data-a-target="video-player"], .video-ref';
const GLOW_SAMPLES = 128;
const LIVE_INFO = '#live-channel-stream-information';
const VOD_INFO = '.video-info-bar';
const CHANNEL_INFO = '.channel-info-content > section';
const INFO_CONTAINER = '.channel-info-content, .channel-root__info';
const STREAM_INFO = [LIVE_INFO, VOD_INFO, CHANNEL_INFO].join(', ');
const VOD_PATH = /^\/videos\/\d+\/?$/;
const PAGE_SELECTORS = {
  chat: '.stream-chat, .video-chat',
  header: '.top-nav__menu, .top-nav:not(:has(.top-nav__menu))',
  sidebar: '.side-nav, .side-nav__overlay-wrapper',
} as const;
const COLLAPSED_SIDEBAR = '.side-nav--collapsed, [data-a-target="side-nav-bar-collapsed"]';
const REGION_NODES = [STREAM_INFO, ...Object.values(PAGE_SELECTORS)].join(', ');
const THEATER_BUTTON =
  '[data-a-target="player-theatre-mode-button"], [data-a-target="player-theater-mode-button"], button[aria-label*="alt+t" i]';
const PLAYER_CONTROLS = '.player-controls__right-control-group';
const CHAT_MESSAGES = '.chat-room, .video-chat__message-list-wrapper, [data-a-target="chat-scroller"]';
const CHAT_SCROLL_HOST = '[data-a-target="chat-scroller"], .video-chat__message-list-wrapper';
const CHAT_LEADERBOARD = [
  '[class*="channelLeaderboardHeaderRotating__users--"]',
  '[class*="marqueeAnimation--"] [class*="bitsLeaderboardExpandedTopThreeEntry--"]',
].join(', ');
const CHAT_LEADERBOARD_SCROLL = '[class*="bitsLeaderboardExpanded__scrollable--"]';
const GIFT_LEVEL_DETAIL = '.detail--RUxhR';
const EXPANDED_PINNED_CARD = '.community-highlight .pinned-chat__highlight-card:not(.pinned-chat__highlight-card__collapsed)';
const CHAT_LEADERBOARD_LAYOUT = `:has(${CHAT_LEADERBOARD}):not(
  button, button *, [role="button"], [role="button"] *, .community-highlight, .community-highlight *
)`;
const CHAT_BACKGROUND = [
  '.chat-room', '[data-test-selector="chat-room-component-layout"]', '.chat-room__content',
  '.chat-list', '.chat-list--default', '[data-a-target="chat-scroller"]',
  '.chat-scrollable-area__message-container', '.stream-chat-header',
  '.video-chat__header', '.video-chat__message-list-wrapper',
].join(', ');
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
const CHAT_WIDTH_FRACTION = 0.3;
const SIDEBAR_HALO_REACH = 1.25;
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

type PageTarget = keyof typeof PAGE_SELECTORS;
type Zone = 'sides' | 'horizontal' | 'panel' | PageTarget;
type ViewMode = 'page' | 'theater' | 'fullscreen';

export interface LightingOptions {
  enabled: boolean;
  button: boolean;
  zones: Record<Zone, boolean>;
  brightness: number;
  dimSidebar: boolean;
  sidebarDim: number;
  edgeDepth: number;
  halo: Appearance;
  smooth: number;
  fps: number;
}

interface PanelRegion {
  target: HTMLElement;
  bounds: Region;
}

interface PageRegion extends PanelRegion {
  name: PageTarget;
  chatEdge?: number;
  collapsed?: boolean;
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

function makeSurface(width: number, height: number, alpha = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha });
  if (!ctx) return;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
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
  depth: number,
) {
  const { width, height } = frame;
  const bandWidth = width * depth;
  const bandHeight = height * depth;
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

function bottomReach(height: number) {
  return Math.max(96, height * 0.2);
}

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
  width: number, height: number, bars: Bars | null, panel: Region | null, mode: ViewMode,
  look: Appearance, regions: PageRegion[], edgeDepth: number, smooth: number,
) {
  const x = bars?.sides ? bars.size : 0;
  const y = bars && !bars.sides ? bars.size : 0;
  const videoWidth = width - 2 * x, videoHeight = height - 2 * y;
  if (videoWidth < 1 || videoHeight < 1) return;
  // Base the texture on the player, with space for the light to continue past its crop.
  const playerReachX = x + width * 0.075;
  const playerReachY = y + bottomReach(height);
  const header = regions.find(({ name }) => name === 'header');
  const chat = regions.find(({ name }) => name === 'chat')?.bounds;
  const sidebar = regions.find(({ name }) => name === 'sidebar')?.bounds;
  // The header's visible rectangle crops the halo. Only a docked chat sets a fade boundary.
  const chatEdge = header?.chatEdge;
  const leftReach = Math.max(0, -(chatEdge ?? 0), -(chat?.x ?? 0));
  const rightReach = Math.max(0, (chatEdge ?? width) - width, chat ? chat.x + chat.width - width : 0);
  const spill = Math.max(leftReach, rightReach);
  const sidebarReach = sidebar ? sidebar.width * SIDEBAR_HALO_REACH : 0;
  const reachX = header || spill || sidebar ? Math.max(playerReachX, x + Math.min(360, height * 0.65),
    x + spill * 1.5 + GLOW_BLUR, x + sidebarReach) : playerReachX;
  const reachY = header ? y + Math.max(96, height * 0.27) : playerReachY;
  const fieldWidth = videoWidth + 2 * reachX, fieldHeight = videoHeight + 2 * reachY;
  const scale = 256 / Math.max(fieldWidth, fieldHeight);
  const surface = makeSurface(Math.ceil(fieldWidth * scale), Math.ceil(fieldHeight * scale));
  const mask = document.createElement('canvas');
  if (!surface) return;
  const { ctx, canvas } = surface;
  const tw = mask.width = canvas.width, th = mask.height = canvas.height;
  // Filter the shared texture once at its own resolution. Each region just scales it.
  const filtered = makeSurface(tw, th);
  if (filtered && 'filter' in filtered.ctx) {
    filtered.ctx.filter = filters(look, GLOW_BLUR * scale);
    filtered.ctx.globalCompositeOperation = 'copy';
  }
  const texture = filtered?.ctx.filter && filtered.ctx.filter !== 'none' ? filtered : undefined;
  const blend = smooth ? makeSurface(tw, th) : undefined;
  const masked = texture && makeSurface(tw, th, true);
  if (texture && !masked) return;
  const maskContext = mask.getContext('2d');
  if (!maskContext) return;
  const alpha = maskContext.createImageData(tw, th);
  // Keep the inner corners bright even on a large player or with a short glow reach.
  const radius = Math.min(videoWidth / reachX, videoHeight / reachY, 1) * 0.32;
  // Keep the player's own edge fade when the light stays inside it.
  const left = Math.max(0, panel?.x ?? 0);
  const right = Math.min(width, panel ? panel.x + panel.width : width);
  const horizontalWidth = Math.min(64, reachX * 0.5);
  // Theater and fullscreen crop the natural halo at the player edges.
  const sideFade = mode === 'page' && !spill && (header?.bounds.x ?? 0) >= 0 ?
    (x ? Math.min(horizontalWidth, x) : horizontalWidth) : 0;
  const sidebarOnLeft = sidebar && sidebar.x < 0;
  const verticalFade = mode === 'page' ? Math.min(64, playerReachY * 0.5, y) : 0;
  const topFade = header ? 0 : verticalFade;
  const bottomFade = panel ? 0 : verticalFade;
  // Keep the decay inside the player. Stretch only the tail past its edge.
  const distanceFromPicture = (distance: number, bar: number, near: number, far: number) =>
    distance <= bar ? distance / near :
      bar / near + (distance - bar) / (far - bar) * (1 - bar / near);
  for (let j = 0; j < th; j++) {
    const worldY = (j + 0.5) * fieldHeight / th + y - reachY;
    const dy = distanceFromPicture(
      Math.abs(worldY - height / 2) - videoHeight / 2, y, playerReachY,
      worldY < height / 2 ? reachY : playerReachY,
    ) + radius;
    const vertical = edgeOpacity(worldY, topFade, 100) *
      edgeOpacity(height - worldY, bottomFade, 100);
    const fadeAtPlayerEdge = !header || worldY >= 0 ? sideFade : 0;
    const leftFade = sidebarOnLeft ? 0 : fadeAtPlayerEdge;
    const rightFade = sidebar && !sidebarOnLeft ? 0 : fadeAtPlayerEdge;
    for (let i = 0; i < tw; i++) {
      const worldX = (i + 0.5) * fieldWidth / tw + x - reachX;
      const dx = distanceFromPicture(
        Math.abs(worldX - width / 2) - videoWidth / 2, x, playerReachX, reachX,
      ) + radius;
      const distance = Math.hypot(Math.max(0, dx), Math.max(0, dy)) + Math.min(0, Math.max(dx, dy)) - radius;
      // Header and chat sample the same falloff beyond the player, at the same x position.
      const leftOpacity = leftReach ? edgeOpacity(worldX + leftReach, leftReach, 100) :
        edgeOpacity(worldX - left, leftFade, HORIZONTAL_FADE_STRENGTH);
      const rightOpacity = rightReach ? smoothstep(1 + (width - worldX) / rightReach) :
        edgeOpacity(right - worldX, rightFade, HORIZONTAL_FADE_STRENGTH);
      const horizontal = Math.min(leftOpacity, rightOpacity);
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
      sides, far, sample: makeSurface(sides ? 1 : GLOW_SAMPLES, sides ? GLOW_SAMPLES : 1),
    })),
  );
  const colors = texture?.canvas ?? canvas;
  return {
    canvas: masked?.canvas ?? blend?.canvas ?? colors,
    cssFilter: texture ? '' : filters(look, GLOW_BLUR),
    cssMask: texture ? '' : `url("${mask.toDataURL()}")`,
    width: fieldWidth, height: fieldHeight,
    x: x - reachX, y: y - reachY,
    paint(frame: Frame) {
      ctx.drawImage(frame.canvas, px, py, iw, ih);
      for (const { sides, far, sample } of edges) {
        if (!sample) continue;
        paintEdge(sample.ctx, frame.canvas, sides, far, edgeDepth);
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
    },
    present(weight: number) {
      if (blend) {
        blend.ctx.globalAlpha = weight;
        blend.ctx.drawImage(colors, 0, 0);
      }
      if (masked) {
        masked.ctx.globalCompositeOperation = 'copy';
        masked.ctx.drawImage(blend?.canvas ?? colors, 0, 0);
        masked.ctx.globalCompositeOperation = 'destination-in';
        masked.ctx.drawImage(mask, 0, 0);
      }
    },
  };
}

function haloView(halo: Halo, region: Region, movable: boolean) {
  // The bar slices never move relative to the frame. Page regions keep the whole
  // texture so scrolling only changes its CSS position within the clip.
  const crop = !movable && !halo.cssFilter;
  const scaleX = halo.canvas.width / halo.width, scaleY = halo.canvas.height / halo.height;
  const w = region.width * scaleX, h = region.height * scaleY;
  const surface = crop ? makeSurface(Math.ceil(w), Math.ceil(h), true) :
    makeSurface(halo.canvas.width, halo.canvas.height, true);
  if (!surface) return;
  const { canvas, ctx } = surface;
  canvas.style.cssText = 'position:absolute;top:0;left:0;display:block;visibility:hidden;pointer-events:none;max-width:none;max-height:none';
  canvas.style.width = `${crop ? region.width : halo.width}px`;
  canvas.style.height = `${crop ? region.height : halo.height}px`;
  if (halo.cssFilter) {
    canvas.style.maskImage = halo.cssMask;
    canvas.style.maskSize = '100% 100%';
    canvas.style.filter = halo.cssFilter;
  }
  let x = NaN, y = NaN;
  function move(nextX: number, nextY: number) {
    if (x === nextX && y === nextY) return;
    x = nextX;
    y = nextY;
    canvas.style.translate = `${halo.x - x}px ${halo.y - y}px`;
  }
  if (!crop) move(region.x, region.y);
  ctx.globalCompositeOperation = 'copy';
  return {
    canvas, move,
    present() {
      if (crop)
        ctx.drawImage(halo.canvas, (region.x - halo.x) * scaleX, (region.y - halo.y) * scaleY,
          w, h, 0, 0, canvas.width, canvas.height);
      else ctx.drawImage(halo.canvas, 0, 0);
    },
  };
}

function playerStrips(
  { sides, size }: Bars, width: number, height: number, halo: Halo,
) {
  const w = sides ? size : width;
  const h = sides ? height : size;

  function strip(far: boolean) {
    const surface = haloView(halo, {
      x: sides && far ? width - w : 0, y: !sides && far ? height - h : 0, width: w, height: h,
    }, false);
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

function panelBackdrop(panel: HTMLElement) {
  const { bottom } = panel.getBoundingClientRect();
  for (let element: HTMLElement | null = panel; element; element = element.parentElement) {
    if (element.getBoundingClientRect().bottom > bottom + 1) break;
    const color = getComputedStyle(element).backgroundColor;
    if (color !== 'rgba(0, 0, 0, 0)') {
      return element.matches('.channel-root__info .channel-info-content')
        ? `var(--color-background-body, ${color})` : color;
    }
  }
}

function panelStrip(
  { target: panel, bounds }: PanelRegion, halo: Halo, host: HTMLElement, zone?: PageRegion,
) {
  const profile = haloView(halo, bounds, true);
  if (!profile) return;
  const clip = makeClip();
  if (zone) clip.dataset.ffzAmbientRegion = ID;
  else clip.dataset.ffzAmbientPanel = ID;
  clip.dataset.zone = zone?.name ?? 'panel';
  clip.style.inset = '0';
  clip.style.zIndex = '-1';
  let clipHeight = 0, nativeHeight = 0;
  function resize(height: number) {
    const native = panel.clientHeight;
    if (height === clipHeight && native === nativeHeight) return;
    clipHeight = height;
    nativeHeight = native;
    const backdrop = height > native ? panelBackdrop(panel) : undefined;
    clip.style.height = height + 'px';
    // Continue the panel's base color through an exposed part of the tail.
    clip.style.backgroundImage = backdrop ? `linear-gradient(transparent ${native}px, ${backdrop} ${native}px, transparent)` : '';
  }
  if (zone) {
    const origin = panelBounds(panel, host);
    clip.style.left = bounds.x - origin.x + 'px';
    clip.style.right = 'auto';
    clip.style.width = bounds.width + 'px';
    const left = zone.name === 'chat' ? bounds.x < 0 : (zone.chatEdge ?? 0) < 0;
    const edge = left ? bounds.x : bounds.x + bounds.width;
    let spill = zone.name === 'chat' ? bounds.width : 0;
    if (zone.chatEdge !== undefined && Math.abs(zone.chatEdge - edge) < 0.5)
      spill = left ? -edge : edge - host.clientWidth;
    if (spill > 0) {
      const side = left ? 'left' : 'right';
      // Keep a short feather at the same edge of both cuts while resizing.
      const feather = Math.min(12, spill * 0.3);
      clip.style.maskImage = `linear-gradient(to ${side}, black calc(100% - ${feather}px), transparent)`;
    }
  } else {
    clip.style.bottom = 'auto';
    resize(bounds.height);
  }
  clip.append(profile.canvas);
  const oldPosition = panel.style.position;
  const oldIsolation = panel.style.isolation;
  const relative = getComputedStyle(panel).position === 'static';
  if (relative) panel.style.position = 'relative';
  panel.style.isolation = 'isolate';
  if (zone?.name === 'chat') panel.dataset.ffzAmbientChat = ID;
  panel.prepend(clip);
  return {
    clip, target: panel, resize, ...profile,
    stop() {
      clip.remove();
      if (zone?.name === 'chat' && panel.dataset.ffzAmbientChat === ID)
        delete panel.dataset.ffzAmbientChat;
      if (relative && panel.style.position === 'relative') panel.style.position = oldPosition;
      if (panel.style.isolation === 'isolate') panel.style.isolation = oldIsolation;
    },
  };
}

function lighting(
  video: HTMLVideoElement, parent: HTMLElement, host: HTMLElement,
  geometry: Bars | null, contentBars: Bars | null, panels: PanelRegion[],
  regions: PageRegion[], shaded: HTMLElement | null,
  options: LightingOptions & { economical: boolean }, mode: ViewMode,
  saved?: Frame,
) {
  const path = location.pathname;
  const width = host.clientWidth, height = host.clientHeight;
  const halo = (geometry || panels.length || regions.length) ?
    createHalo(width, height, contentBars, panels[0]?.bounds ?? null, mode, options.halo, regions,
      options.edgeDepth / 100, options.smooth)
    : undefined;
  const strips = geometry && halo && playerStrips(geometry, width, height, halo);
  const below = halo ? panels.map(panel => panelStrip(panel, halo, host)).filter(view => !!view) : [];
  const external = halo ? regions.map(region => panelStrip(region, halo, host, region)).filter(view => !!view) : [];
  const pageViews = [...below, ...external];
  const surfaces = [...(strips || []), ...pageViews];
  if (!surfaces.length && !shaded) return;
  for (const { clip } of surfaces)
    clip.style.setProperty('--ffz-ambient-brightness', String(options.brightness / 100));
  const oldHostPosition = host.style.position;
  const positionHost = host !== parent && getComputedStyle(host).position === 'static';
  const oldPosition = parent.style.position;
  const relative = !!strips && getComputedStyle(parent).position === 'static';
  if (relative) parent.style.position = 'relative';
  if (strips) video.after(...strips.map(({ clip }) => clip));

  const scrollClips: HTMLElement[] = [];
  if (mode === 'page' && external.length) {
    for (let el = host.parentElement; el && el !== document.body && el !== document.documentElement;
      el = el.parentElement) {
      if (getComputedStyle(el).overflowY !== 'visible') scrollClips.push(el);
    }
  }
  let lastFade = 1;
  function position(panels?: PanelRegion[]) {
    if (!pageViews.length) return;
    if (panels) {
      for (const view of below) {
        const panel = panels.find(({ target }) => target === view.target);
        if (panel) view.resize(panel.bounds.height);
      }
    }
    const anchor = host.getBoundingClientRect();
    const left = anchor.left + host.clientLeft, top = anchor.top + host.clientTop;
    const positions = pageViews.map(({ clip }) => clip.getBoundingClientRect());
    const cropTop = Math.max(0, ...scrollClips.map(el => el.getBoundingClientRect().top + el.clientTop));
    const fade = mode === 'page' && external.length && anchor.height ?
      smoothstep((anchor.bottom - cropTop) / anchor.height) : 1;
    for (const [i, view] of pageViews.entries())
      view.move(positions[i].left - left, positions[i].top - top);
    if (fade !== lastFade) {
      for (const view of external) view.canvas.style.opacity = String(fade);
      lastFade = fade;
    }
  }
  position();

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GLOW_SAMPLES;
  const sample = surfaces.length ? canvas.getContext('2d', { alpha: false }) : null;
  if (sample) sample.imageSmoothingQuality = 'high';

  const shade = shaded && document.createElement('div');
  const shadePosition = shaded?.style.position;
  const positionShade = !!shaded && getComputedStyle(shaded).position === 'static';
  if (shade && shaded) {
    shade.dataset.ffzAmbientShade = ID;
    shade.setAttribute('aria-hidden', 'true');
    if (positionShade) shaded.style.position = 'relative';
    shaded.append(shade);
    shaded.setAttribute('data-ffz-ambient-dim', ID);
    shaded.style.setProperty('--ffz-ambient-dim', String(options.sidebarDim / 100));
  }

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

  function present(weight: number) {
    halo?.present(weight);
    for (const surface of surfaces) surface.present();
  }

  function paint(next: Frame, time: number, immediate: boolean) {
    halo?.paint(next);
    mixing = !!smooth && painted && !immediate;
    lastSample = time;
    if (!mixing) {
      present(1);
      lastMix = time;
      mixDue = time + mixInterval;
    }
    if (!painted)
      for (const { canvas } of surfaces) canvas.style.visibility = 'visible';
    painted = true;
  }

  if (sample && frame && !needsSample) paint(frame, performance.now(), true);

  function suspend() {
    cancelAnimationFrame(pending);
    clearTimeout(retryTimer);
    retryTimer = undefined;
    pending = 0;
    mixing = false;
  }

  function queueFrame() {
    if (!sample || pending || retryTimer !== undefined || hidden()) return;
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
        const next = { canvas, width: video.videoWidth, height: video.videoHeight };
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
      present(settled ? 1 : blendWeight(time - lastMix, smooth));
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
    for (const view of pageViews) view.stop();
    shade?.remove();
    if (positionShade && shaded?.style.position === 'relative')
      shaded.style.position = shadePosition ?? '';
    if (shaded?.dataset.ffzAmbientDim === ID) {
      delete shaded.dataset.ffzAmbientDim;
      shaded.style.removeProperty('--ffz-ambient-dim');
    }
  }

  return {
    stop, freeze, resume, suspend, position, path, host, video, parent, width, height,
    setFaded(faded: boolean) {
      for (const { clip } of surfaces) clip.toggleAttribute('data-ffz-player-faded', faded);
    },
    geometry: strips ? geometry : null,
    contentBars,
    mode, panels, regions, shaded,
    frame: () => frame,
    connected: () => !stopped && (!shade || shade.isConnected) && surfaces.every(({ clip }) => clip.isConnected),
    detached: () => !stopped && ((shade && !shade.isConnected) || surfaces.some(({ clip }) => !clip.isConnected)),
  };
}

export function startAmbient(initial: LightingOptions, settings: Settings, toggle: () => void) {
  let options = initial;
  const appearance = document.createElement('style');
  const clipSelector = `[data-ffz-ambient-clip="${ID}"]`;
  const panelSelector = `[data-ffz-ambient-panel="${ID}"]`;
  const regionSelector = `[data-ffz-ambient-region="${ID}"]`;
  const headerSelector = `:is(${PAGE_SELECTORS.header}):has(> ${regionSelector}[data-zone="header"])`;
  const sidebarSelector = `.side-nav:has(> ${regionSelector}[data-zone="sidebar"])`;
  const userMenu = '[data-a-target="user-menu-toggle"]';
  const chatSelector = `:is(${PAGE_SELECTORS.chat})[data-ffz-ambient-chat="${ID}"]`;
  const dockedSelector = `[data-ffz-ambient-docked="${ID}"]`;
  const dimSelector = `[data-ffz-ambient-dim="${ID}"]`;
  const controlSelector = `[data-ffz-ambient-control="${ID}"]`;
  const toggleSelector = `[data-ffz-ambient-toggle="${ID}"]`;
  const control = document.createElement('div');
  control.dataset.ffzAmbientControl = ID;
  control.className = 'ffz-il-tooltip__container';
  const tooltip = document.createElement('div');
  tooltip.id = ID + '-ambient-tooltip';
  tooltip.className = 'ffz-il-tooltip ffz-il-tooltip--up ffz-il-tooltip--align-right';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.textContent = locale === 'ru-RU' ? 'Подсветка видео' : 'Ambient lighting';
  const button = document.createElement('button');
  button.dataset.ffzAmbientToggle = ID;
  button.type = 'button';
  button.textContent = '☀';
  button.setAttribute('aria-labelledby', tooltip.id);
  button.addEventListener('click', toggle);
  control.append(button, tooltip);
  const fadeEvent = `:changed:${FADE_SETTING}` as const;
  const theaterEvent = `:changed:${THEATER_SETTING}` as const;
  const glowSelector = `:is(${clipSelector}, ${panelSelector}, ${regionSelector})`;
  function syncAppearance() {
    const fade = settings.get(FADE_SETTING) === true
      ? `${glowSelector}[data-ffz-player-faded] {
          filter: grayscale(0.25) brightness(0.5);
        }`
      : '';
    appearance.textContent = `
      ${glowSelector} { opacity: var(--ffz-ambient-brightness, 1); }
      :root.tw-root--theme-light :is(${panelSelector}, ${regionSelector}) {
        opacity: calc(var(--ffz-ambient-brightness, 1) * 0.24);
      }
      .root-scrollable__wrapper > .persistent-player${dockedSelector}:not(
        .persistent-player--mini, .persistent-player--theatre
      ) {
        width: calc(100% - var(--ffz-ambient-chat-inset)) !important;
      }
      :root ${headerSelector} :is(${userMenu} > div, ${userMenu} .tw-avatar) {
        background-color: transparent !important;
      }
      :root ${sidebarSelector} .side-nav__overlay-wrapper {
        background-color: transparent !important;
      }
      :root ${chatSelector} :is(${CHAT_BACKGROUND}, :has(${CHAT_SCROLL_HOST})) {
        background-color: transparent !important;
        background-image: none !important;
      }
      /* The rotating leaderboard sits outside the message scroller. */
      :root ${chatSelector} .chat-room__content ${CHAT_LEADERBOARD_LAYOUT},
      :root ${chatSelector} .chat-room__content button:has(${CHAT_LEADERBOARD}):not(
        :hover, :active, :focus-visible, .community-highlight *
      ),
      :root ${chatSelector} .chat-room__content :has(> ${CHAT_LEADERBOARD_SCROLL}):not(
        .community-highlight, .community-highlight *
      ) {
        background-color: transparent !important;
      }
      /* Keep Promo Train's blue header and its reward cards. Clear the details pane's base. */
      :root ${chatSelector} .chat-room__content :is(${GIFT_LEVEL_DETAIL}, :has(> ${GIFT_LEVEL_DETAIL})) {
        background-color: transparent !important;
      }
      /* The highlight stack paints a backdrop around the expanded pinned card. */
      :root ${chatSelector} .chat-room__content :has(${EXPANDED_PINNED_CARD}):not(
        .community-highlight, .community-highlight *
      ) {
        background-color: transparent !important;
      }
      ${dimSelector} > [data-ffz-ambient-shade] {
        position: absolute; inset: 0; pointer-events: none; z-index: 2;
        background: black; opacity: var(--ffz-ambient-dim, 0); transition: opacity 160ms ease;
      }
      ${dimSelector}:is(:hover, :focus-visible, :has(:focus-visible)) > [data-ffz-ambient-shade] { opacity: 0; }
      ${controlSelector} {
        display: inline-flex; align-self: center; position: relative;
      }
      ${controlSelector} > .ffz-il-tooltip { display: none; position: absolute; pointer-events: none; }
      ${controlSelector}:is(:hover, :has(> ${toggleSelector}:focus-visible)) > .ffz-il-tooltip {
        display: block;
      }
      ${toggleSelector} {
        display: inline-grid; place-items: center; align-self: center; color: white;
        width: 3rem; height: 3rem; border: 0; border-radius: 50%; background: transparent;
        font-size: 1.6rem; line-height: 1; cursor: pointer;
      }
      ${toggleSelector}:hover { background: var(--color-background-button-overlay-text-hover, rgb(255 255 255 / 16%)); }
      ${toggleSelector}[aria-pressed="false"] { color: rgb(255 255 255 / 60%); }
      ${toggleSelector}:focus-visible { outline: 2px solid white; }
      ${fade}`;
  }
  settings.on?.(fadeEvent, syncAppearance);
  settings.on?.(theaterEvent, schedule);
  syncAppearance();
  document.head.append(appearance);

  let video: HTMLVideoElement | null = null;
  let videoCandidates: NodeListOf<HTMLVideoElement> | undefined;
  let parent: HTMLElement | null = null;
  let host: HTMLElement | null = null;
  let media: HTMLElement | null = null;
  let info: HTMLElement | null = null;
  let observedRegions: HTMLElement[] = [];
  let layoutAncestors = new Set<HTMLElement>();
  let dockedPlayer: HTMLElement | null = null;
  let collapsedRail: boolean | null = null;
  let layer: ReturnType<typeof lighting>;
  let economical: boolean | undefined;
  let redraw = false, rebuild = false, disposed = false;
  let pending = 0;
  let pendingPosition = 0;
  let lastLayout = 0;
  let layoutTimer: ReturnType<typeof setTimeout> | undefined;
  const resize = new ResizeObserver(schedule);
  const changes = new MutationObserver(schedule);
  const fade = new MutationObserver(syncFade);
  const tree = new MutationObserver((records) => {
    if (hidden()) return;
    // A channel update can keep the same section while replacing its contents.
    if ((video && !video.isConnected) || (info && !info.isConnected) || layer?.detached()) {
      videoCandidates = undefined;
      schedule();
      return;
    }
    if (records.some(({ type, target, addedNodes }) => {
      if (target instanceof Element && target.closest(CHAT_MESSAGES)) return false;
      if (type === 'attributes')
        return options.enabled && (target === info || (target as Element).matches(REGION_NODES));
      if (info && target instanceof Element &&
        (target === info.parentElement || (target.matches(INFO_CONTAINER) && target.contains(info)))) return true;
      for (const node of addedNodes)
        if (node instanceof Element &&
          (node.matches('video, ' + REGION_NODES + ', ' + PLAYER_CONTROLS) ||
            node.querySelector('video, ' + REGION_NODES + ', ' + PLAYER_CONTROLS)))
          return true;
      return false;
    })) {
      videoCandidates = undefined;
      schedule();
    }
  });
  const visibility = { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'] };

  function syncFade() {
    layer?.setFaded(video?.paused === true || media?.dataset.paused === 'true' ||
      media?.dataset.buffering === 'true');
  }

  function clear() {
    layer?.stop();
    layer = undefined;
  }

  function find() {
    if (!channel() && !VOD_PATH.test(location.pathname)) return null;
    let best: HTMLVideoElement | null = null;
    let area = 0;
    videoCandidates ??= document.querySelectorAll('video');
    for (const item of videoCandidates) {
      if (!item.isConnected || !item.closest(PLAYER) ||
        item.closest('[data-a-target="preview-card"], .persistent-player--mini, [data-a-target="mini-player"]')) continue;
      const score = item.clientWidth * item.clientHeight;
      if (score > area) {
        best = item;
        area = score;
      }
    }
    return best;
  }

  function observe(next: HTMLVideoElement | null, wrap: HTMLElement | null,
    nextHost: HTMLElement | null, nextInfo: HTMLElement | null, targets: HTMLElement[]) {
    // Twitch toggles visibility on layout wrappers during client-side navigation.
    const ancestors = new Set<HTMLElement>();
    for (const element of [nextInfo, nextHost, ...targets])
      for (let ancestor = element?.parentElement; ancestor; ancestor = ancestor.parentElement)
        ancestors.add(ancestor);
    if (next === video && wrap === parent && nextHost === host && nextInfo === info &&
      targets.length === observedRegions.length && targets.every((target, i) => target === observedRegions[i]) &&
      ancestors.size === layoutAncestors.size &&
      Array.from(ancestors).every(element => layoutAncestors.has(element))) return;
    layoutAncestors = ancestors;
    resize.disconnect();
    changes.disconnect();
    fade.disconnect();
    video = next;
    parent = wrap;
    host = nextHost;
    info = nextInfo;
    observedRegions = targets;
    media = wrap?.closest('.video-player__container') ?? wrap;
    for (const target of new Set([next, wrap, nextHost, nextInfo, ...targets])) {
      if (!target) continue;
      resize.observe(target);
      changes.observe(target, visibility);
    }
    for (const ancestor of layoutAncestors) changes.observe(ancestor, visibility);
    if (media) fade.observe(media, { attributes: true, attributeFilter: ['data-paused', 'data-buffering'] });
  }

  function eligiblePanel(panel: HTMLElement, player: HTMLElement) {
    // Sidebar dialogs can set aria-hidden on the visually unchanged page.
    if (document.fullscreenElement ||
      panel.closest('[hidden]') || getComputedStyle(panel).visibility !== 'visible')
      return false;
    const a = panel.getBoundingClientRect(), b = player.getBoundingClientRect();
    return a.width > 0 && a.height > 0 &&
      a.top >= b.bottom - 2 && a.top - b.bottom <= 48 && a.right > b.left && a.left < b.right;
  }

  function panelRegions(panel: HTMLElement, player: HTMLElement): PanelRegion[] {
    const bounds = panelBounds(panel, player);
    const end = player.clientHeight + bottomReach(player.clientHeight);
    const panels = [{ target: panel, bounds }];
    const dialog = 'dialog, [role="dialog"], [role="alertdialog"], [role="menu"], [popover]';
    // Beside the stream info there can be another section with its own opaque
    // background. Project the field inside that section without changing its background.
    for (let item: HTMLElement | null = panel; item && item.parentElement; item = item.parentElement) {
      const inInfo = !!item.parentElement.closest(INFO_CONTAINER);
      for (let target = item.nextElementSibling; target instanceof HTMLElement; target = target.nextElementSibling) {
        if ((!inInfo && !target.matches(`section, ${INFO_CONTAINER}`)) || target.closest(`[hidden], ${dialog}`)) continue;
        const box = panelBounds(target, player);
        const previous = panels[panels.length - 1].bounds;
        const style = getComputedStyle(target);
        if (!box.width || !box.height || style.visibility !== 'visible' ||
          style.position === 'absolute' || style.position === 'fixed' ||
          box.y < previous.y + previous.height - 1 ||
          box.x >= bounds.x + bounds.width || box.x + box.width <= bounds.x) continue;
        if (box.y >= end) break;
        panels.push({ target, bounds: box });
      }
      if (!inInfo) break;
    }
    return panels.map(({ target, bounds }, i) => ({
      target,
      bounds: { ...bounds, height: Math.max(bounds.height, (panels[i + 1]?.bounds.y ?? end) - bounds.y) },
    }));
  }

  function panelCandidates() {
    if (!options.enabled || !options.zones.panel) return [];
    const selector = VOD_PATH.test(location.pathname) ? VOD_INFO : LIVE_INFO;
    return [...new Set([selector, CHANNEL_INFO].flatMap(candidate =>
      [...document.querySelectorAll<HTMLElement>(candidate)]))];
  }

  function placeButton(player: HTMLElement | null) {
    const root = player?.closest('.video-player, [data-a-target="video-player"]') ?? player;
    const controls = root?.querySelector<HTMLElement>(PLAYER_CONTROLS);
    if (!controls || !options.button) {
      control.remove();
      return;
    }
    button.setAttribute('aria-pressed', String(options.enabled));
    let anchor = controls.querySelector(THEATER_BUTTON) ??
      controls.querySelector('[data-a-target="player-fullscreen-button"]');
    while (anchor?.parentElement && anchor.parentElement !== controls) anchor = anchor.parentElement;
    if (control.parentElement !== controls || (anchor && control.nextElementSibling !== anchor))
      controls.insertBefore(control, anchor);
  }

  function renderedHost(element: HTMLElement) {
    return element.clientWidth > 0 && element.clientHeight > 0 &&
      !element.closest('[hidden]') && getComputedStyle(element).visibility === 'visible';
  }

  function releaseDockedWidth() {
    if (dockedPlayer?.dataset.ffzAmbientDocked === ID) {
      delete dockedPlayer.dataset.ffzAmbientDocked;
      dockedPlayer.style.removeProperty('--ffz-ambient-chat-inset');
    }
    dockedPlayer = null;
    collapsedRail = null;
  }

  function syncDockedWidth(host: HTMLElement | null, chat: HTMLElement | undefined) {
    const player = host?.closest<HTMLElement>('.persistent-player');
    const wrapper = player?.parentElement;
    const column = chat?.closest('.channel-root__right-column--expanded');
    if (player !== dockedPlayer) releaseDockedWidth();
    if (!player || !wrapper?.matches('.root-scrollable__wrapper') || !column) {
      releaseDockedWidth();
      return false;
    }
    const area = wrapper.getBoundingClientRect();
    const playerBox = player.getBoundingClientRect();
    const chatBox = column.getBoundingClientRect();
    const inset = Math.round(area.right - chatBox.left);
    // On narrow pages Twitch gives the inline player the full wrapper width
    // and places chat over it. Release our width before measuring that layout.
    const nativeWidth = player.style.width;
    const nativeFillsWrapper = nativeWidth === '100%' ||
      (nativeWidth.endsWith('px') && Math.abs(parseFloat(nativeWidth) - area.width) <= 2);
    if (nativeFillsWrapper || inset <= 0 || inset >= area.width / 2 ||
      Math.abs(chatBox.right - area.right) > 2 ||
      Math.abs(playerBox.left - area.left) > 2 ||
      (!dockedPlayer && Math.abs(playerBox.right - chatBox.left) > 2)) {
      releaseDockedWidth();
      return false;
    }
    // The wrapper resizes synchronously with the sidebar. Twitch's inline width arrives later.
    const value = inset + 'px';
    if (player.style.getPropertyValue('--ffz-ambient-chat-inset') !== value)
      player.style.setProperty('--ffz-ambient-chat-inset', value);
    if (player.dataset.ffzAmbientDocked !== ID) player.dataset.ffzAmbientDocked = ID;
    dockedPlayer = player;
    const collapsed = document.querySelector('.side-nav')?.matches(COLLAPSED_SIDEBAR) ?? false;
    const changed = collapsedRail !== null && collapsedRail !== collapsed;
    collapsedRail = collapsed;
    return changed;
  }

  function externalTargets(theater: boolean) {
    if (!options.enabled || document.fullscreenElement) return [];
    const header = !theater && options.zones.header;
    const enabled = {
      chat: options.zones.chat || header || !theater,
      header,
      sidebar: !theater && (options.zones.sidebar || (options.dimSidebar && options.sidebarDim > 0)),
    };
    return (Object.keys(PAGE_SELECTORS) as PageTarget[]).flatMap(name => {
      if (!enabled[name]) return [];
      const candidates = Array.from(document.querySelectorAll<HTMLElement>(PAGE_SELECTORS[name])).filter(renderedHost);
      const target = candidates.find(element => {
        const { right, bottom, left, top } = element.getBoundingClientRect();
        return right > 0 && bottom > 0 && left < innerWidth && top < innerHeight;
      }) ?? candidates[0];
      return target ? [{ name, target }] : [];
    });
  }

  function externalRegions(player: HTMLElement, targets: ReturnType<typeof externalTargets>): PageRegion[] {
    if (!options.brightness) return [];
    const regions: PageRegion[] = [];
    const chat = targets.find(({ name }) => name === 'chat')?.target;
    const playerBox = player.getBoundingClientRect();
    let chatEdge: number | undefined;
    if (chat) {
      const chatBox = chat.getBoundingClientRect();
      const onRight = chatBox.left >= playerBox.right - 2;
      const onLeft = chatBox.right <= playerBox.left + 2;
      // Leave Twitch's chat background intact when its column overlays the player.
      if (onRight || onLeft) {
        const bounds = panelBounds(chat, player);
        const width = bounds.width * CHAT_WIDTH_FRACTION;
        if (width >= 1) {
          const x = onRight ? bounds.x : bounds.x + bounds.width - width;
          if (options.zones.chat)
            regions.push({ name: 'chat', target: chat, bounds: { ...bounds, x, width } });
          chatEdge = onRight ? x + width : x;
        }
      }
    }
    const header = targets.find(({ name }) => name === 'header')?.target;
    if (header) {
      const bounds = panelBounds(header, player);
      const x = chatEdge !== undefined && chatEdge < 0 ? Math.max(bounds.x, chatEdge) : bounds.x;
      const right = chatEdge !== undefined && chatEdge >= player.clientWidth ?
        Math.min(bounds.x + bounds.width, chatEdge) : bounds.x + bounds.width;
      const width = right - x;
      if (width >= 1) regions.push({ name: 'header', target: header, bounds: { ...bounds, x, width }, chatEdge });
    }
    const sidebar = targets.find(({ name }) => name === 'sidebar')?.target;
    if (options.zones.sidebar && sidebar) {
      const box = sidebar.getBoundingClientRect();
      // Draw behind the docked channel list, never over a narrow-window flyout.
      if (box.right <= playerBox.left + 2 || box.left >= playerBox.right - 2)
        regions.push({
          name: 'sidebar', target: sidebar, bounds: panelBounds(sidebar, player),
          collapsed: sidebar.matches(COLLAPSED_SIDEBAR),
        });
    }
    return regions;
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
    const fullscreen = document.fullscreenElement;
    const theater = !fullscreen &&
      (settings.get(THEATER_SETTING) === true || !!wrap?.closest(THEATER_PLAYER));
    const mode = fullscreen ? 'fullscreen' : theater ? 'theater' : 'page';
    const targets = externalTargets(theater);
    const available = !!next && !next.ended && next !== document.pictureInPictureElement &&
      (!fullscreen || fullscreen.contains(next));
    const railChanged = syncDockedWidth(
      available && options.enabled && mode === 'page' ? nextHost : null,
      targets.find(({ name }) => name === 'chat')?.target,
    );
    const candidates = nextHost ? panelCandidates() : [];
    const panel = nextHost ? candidates.find(candidate => eligiblePanel(candidate, nextHost)) ?? null : null;
    const panels = nextHost && panel && !theater && options.brightness ? panelRegions(panel, nextHost) : [];
    const observed = new Set([...targets.map(({ target }) => target), ...candidates, ...panels.map(({ target }) => target)]);
    observe(next, wrap, nextHost, panel, [...observed]);
    placeButton(available ? nextHost : null);
    if (!available || !next || !wrap || !nextHost || !options.enabled || next.error) {
      clear();
      return;
    }
    const measured = layout(next, wrap);
    const source = samePath && layer?.video === next && layer.parent === wrap ? layer.frame() : undefined;
    const contentBars = !measured && canHold && source
      ? bars(nextHost.clientWidth, nextHost.clientHeight, source.width, source.height)
      : measured?.bars ?? null;
    const geometry = options.brightness && contentBars &&
      options.zones[contentBars.sides ? 'sides' : 'horizontal'] ? contentBars : null;
    const below = measured || canHold ? panels : [];
    const regions = measured || canHold ? externalRegions(nextHost, targets) : [];
    const shaded = options.dimSidebar && options.sidebarDim && (measured || canHold) ?
      targets.find(({ name }) => name === 'sidebar')?.target ?? null : null;
    function sameHorizontalCrop(a: PanelRegion, b: PanelRegion) {
      return a.target === b.target && Math.abs(a.bounds.x - b.bounds.x) < 0.5 &&
        Math.abs(a.bounds.width - b.bounds.width) < 0.5;
    }
    const samePanels = !!layer && below.length === layer.panels.length &&
      below.every((item, i) => sameHorizontalCrop(item, layer!.panels[i]));
    const sameAxis = geometry?.sides === layer?.geometry?.sides;
    const sameSize = layer?.width === nextHost.clientWidth && layer.height === nextHost.clientHeight &&
      geometry?.size === layer.geometry?.size && contentBars?.size === layer.contentBars?.size &&
      contentBars?.sides === layer.contentBars?.sides;
    const sameResolution = !source || !next.videoWidth ||
      (source.width === next.videoWidth && source.height === next.videoHeight);
    const sameLayer = layer?.connected() && samePath && layer.video === next &&
      layer.parent === wrap && layer.host === nextHost && layer.mode === mode && !rebuild;
    const sameRegions = !!layer && layer.shaded === shaded && layer.regions.length === regions.length &&
      regions.every((region, i) => {
        const old = layer!.regions[i];
        return sameHorizontalCrop(region, old) && region.name === old.name && region.chatEdge === old.chatEdge &&
          region.collapsed === old.collapsed;
      });
    const keep = sameLayer && samePanels && sameAxis && sameSize && sameRegions;
    const needsRedraw = redraw || !sameResolution;
    redraw = rebuild = false;

    // During a resize animation, limit mask generation and still apply the final bounds.
    const wait = lastLayout + HALO_LAYOUT_INTERVAL - performance.now();
    const chatGlowChanged = (layer?.regions.some(({ name }) => name === 'chat') ?? false) !==
      regions.some(({ name }) => name === 'chat');
    const oldSidebar = layer?.regions.find(({ name }) => name === 'sidebar');
    const sidebar = regions.find(({ name }) => name === 'sidebar');
    const sidebarChanged = oldSidebar?.collapsed !== sidebar?.collapsed;
    if (sameLayer && !keep && !railChanged && !chatGlowChanged && !sidebarChanged &&
      below[0]?.target === layer!.panels[0]?.target && sameAxis && wait > 0) {
      layoutTimer ??= setTimeout(() => {
        layoutTimer = undefined;
        schedule();
      }, wait);
      layer!.position();
      if (canHold && !needsRedraw) layer!.freeze(geometry);
      else layer!.resume(needsRedraw);
      return;
    }
    clearTimeout(layoutTimer);
    layoutTimer = undefined;
    if (keep) {
      layer!.position(below);
      if (canHold && !needsRedraw) layer!.freeze(geometry);
      else layer!.resume(needsRedraw);
      return;
    }
    if (canHold && !measured && !below.length && !layer!.panels.length && !regions.length && !shaded &&
      !geometry && !needsRedraw && !chatGlowChanged && !sidebarChanged) {
      layer!.freeze(null);
      return;
    }
    clear();
    if (!geometry && !below.length && !regions.length && !shaded) return;
    const needsColor = !!(geometry || below.length || regions.length);
    if (needsColor && !source && (next.seeking || next.readyState < 2)) return;
    if (needsColor) economical ??= !hasGraphicsAcceleration();
    layer = lighting(next, wrap, nextHost, geometry, contentBars, below, regions, shaded,
      { ...options, economical: economical ?? true }, mode, sameResolution ? source : undefined);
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
      if (event.type === 'pause' || event.type === 'playing') syncFade();
      if (event.type === 'seeked' || event.type === 'loadeddata') redraw = true;
    }
    schedule();
  }
  function suspend() {
    cancelAnimationFrame(pending);
    cancelAnimationFrame(pendingPosition);
    clearTimeout(layoutTimer);
    layoutTimer = undefined;
    pending = pendingPosition = 0;
    layer?.suspend();
  }
  function visibilityChanged() {
    if (hidden()) suspend();
    else schedule();
  }

  function affectsLayout(event: Event) {
    return host && (event.target === document || layoutAncestors.has(event.target as HTMLElement));
  }

  function scrollChanged(event: Event) {
    // A chat message scroller cannot move the player or the glow regions.
    if (!layer || pending || pendingPosition || hidden() ||
      (!affectsLayout(event) && !observedRegions.includes(event.target as HTMLElement))) return;
    pendingPosition = requestAnimationFrame(() => {
      pendingPosition = 0;
      if (!pending && !hidden()) layer?.position();
    });
  }

  function layoutChanged(event: Event) {
    if (affectsLayout(event)) schedule();
  }

  const events = ['playing', 'canplay', 'loadeddata', 'resize', 'pause', 'seeked', 'emptied',
    'ended', 'error', 'enterpictureinpicture', 'leavepictureinpicture', 'fullscreenchange'];
  for (const event of events) document.addEventListener(event, changed, true);
  document.addEventListener('visibilitychange', visibilityChanged);
  document.addEventListener('scroll', scrollChanged, { capture: true, passive: true });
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
      rebuild ||= JSON.stringify(options) !== JSON.stringify(next);
      options = next;
      if (rebuild) schedule();
    },
    stop() {
      disposed = true;
      settings.off?.(fadeEvent, syncAppearance);
      settings.off?.(theaterEvent, schedule);
      appearance.remove();
      control.remove();
      suspend();
      for (const event of events) document.removeEventListener(event, changed, true);
      document.removeEventListener('visibilitychange', visibilityChanged);
      document.removeEventListener('scroll', scrollChanged, true);
      document.removeEventListener('transitionend', layoutChanged);
      navigation?.removeEventListener('currententrychange', schedule);
      window.removeEventListener('popstate', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pageshow', visibilityChanged);
      window.removeEventListener('pagehide', suspend);
      resize.disconnect();
      changes.disconnect();
      fade.disconnect();
      tree.disconnect();
      releaseDockedWidth();
      clear();
    },
  };
}
