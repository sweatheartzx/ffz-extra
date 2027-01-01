import { ID } from '../core/shared';
import type { FFZ, Settings } from '../core/types';
import tooltipStyles from './link-image-tooltips.css';

export const IMAGE_PROXY = ID + '.image-proxy';

function httpsURL(value: string) {
  const url = URL.parse(value);
  if (url?.protocol === 'https:' && !url.username && !url.password) return url;
}

function proxyImage(source: URL, width = 384, height = width) {
  source.hash = '';
  const params = new URLSearchParams({
    url: source.href, w: String(width), h: String(height), fit: 'inside', n: '-1', output: 'webp',
  });
  return 'https://wsrv.nl/?' + params;
}

function replaceImageURL(value: string) {
  const url = httpsURL(value);
  if (url?.origin !== 'https://catbag.frankerfacez.com') return value;
  const match = /^\/images\/(\d+)(?:x(\d+))?(?:,[^/]+)?\/(https:\/\/.+)$/.exec(url.pathname);
  if (!match) return value;
  const [, width, height, original] = match;
  const source = httpsURL(original + url.search);
  return source ? proxyImage(source, Math.min(384, Number(width)), Math.min(384, Number(height ?? width))) : value;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function replaceImages(document: unknown): unknown {
  if (Array.isArray(document)) return document.map(replaceImages);
  if (!record(document)) return document;
  if (document.type === 'image' && typeof document.url === 'string') {
    return { ...document, url: replaceImageURL(document.url) };
  }
  return Object.fromEntries(Object.entries(document).map(([key, value]) => [key, replaceImages(value)]));
}

function linkImages(url: string, data: unknown) {
  if (!record(data) || data.unsafe || data.error) return data;

  const source = httpsURL(url);
  const short = data.short;
  if (source?.origin === 'https://tubbo.lol' && /^\/[a-z\d]+\.(?:gif|jpe?g|png|webp)$/i.test(source.pathname)
    && data.status === 200 && Array.isArray(data.urls) && data.urls.length === 1
    && data.urls[0]?.resolver === 'Metadata' && data.urls[0]?.unsafe === false
    && record(short) && short.type === 'header' && !short.image
    && Array.isArray(short.title) && short.title[0]?.key === 'unknown-type') {
    const filename = source.pathname.slice(1);
    const image = { type: 'image', url: proxyImage(source), sfw: false, alt: filename };
    const header = { type: 'header', title: filename };
    const condition = { type: 'conditional', media: true, nsfw: true };
    return {
      ...data,
      short: { ...condition, content: { ...header, image }, alternative: header },
      full: [header, { ...condition, content: { type: 'gallery', items: [image] } }],
    };
  }

  return {
    ...data,
    short: replaceImages(data.short),
    mid: replaceImages(data.mid),
    full: replaceImages(data.full),
    fragments: replaceImages(data.fragments),
  };
}

export function startLinkImages(ffz: FFZ, settings: Settings) {
  const chat = ffz.resolve('chat');
  const original = chat?.get_link_info;
  if (!chat || !original) return;

  const style = document.createElement('style');
  style.id = ID + '-link-image-tooltips';
  style.textContent = tooltipStyles;
  document.head.append(style);

  let active = true;
  const adapt = (url: string, data: unknown) => active && settings.get(IMAGE_PROXY) === true ? linkImages(url, data) : data;
  const wrapped: typeof original = function (this: typeof chat, url, noPromises, refresh) {
    const result = original.call(this, url, noPromises, refresh);
    if (!active || settings.get(IMAGE_PROXY) !== true) return result;
    if (result instanceof Promise) return result.then(data => adapt(url, data));
    return adapt(url, result);
  };
  chat.get_link_info = wrapped;
  if (settings.get(IMAGE_PROXY) === true) chat.emit?.(':update-link-resolver');

  return () => {
    active = false;
    style.remove();
    if (chat.get_link_info === wrapped) chat.get_link_info = original;
    if (settings.get(IMAGE_PROXY) === true) chat.emit?.(':update-link-resolver');
  };
}
