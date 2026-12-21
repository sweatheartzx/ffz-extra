import { locale } from './labels';

declare const __PREVIEW__: boolean;
export const preview = typeof __PREVIEW__ !== 'undefined' && __PREVIEW__;
export const ID = preview ? 'ffz-extra-preview' : 'ffz-extra';
export const NAME = preview ? 'FFZ Extra Preview' : 'FFZ Extra';
// Only used to recover preferences and history from versions through 0.3.1.
export const LEGACY_ID = 'ffz-personal';
export const ENABLED = ID + '.chatters';
export const PERIOD = 30_000;
export const format = new Intl.NumberFormat(locale);
export const native = 'main [data-a-target="animated-channel-viewers-count"]';
export const alternative = 'main .ffz--meta-tray [data-key="viewers"]';

export const AMBIENT = ID + '.ambient';
export const HISTORY = ID + '.history';
export const BACKGROUND = ID + '.background';
export const GAP = 90_000;

export function channel(path = location.pathname) {
  const login = /^\/([a-z0-9_]+)\/?$/i.exec(path)?.[1].toLowerCase();
  return !login ||
    [
      'directory',
      'downloads',
      'drops',
      'inventory',
      'jobs',
      'settings',
      'subscriptions',
      'videos',
      'wallet',
      'login',
      'signup',
      'search',
      'turbo',
      'friends',
      'messages',
      'payments',
      'prime',
      'store',
      'team',
      'teams',
    ].includes(login)
    ? null
    : login;
}

export const valid = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
export const fmt = (n: unknown) => (valid(n) ? format.format(n) : '—');
