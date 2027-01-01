import { labels, locale } from '../core/labels';
import { ID } from '../core/shared';
import type { FFZ, ModerationEvents, ModerationListener, ModerationNotice, Settings } from '../core/types';
import { startChatStripes } from './chat-stripes';

const prefix = ID + '.moderation.';
const noticeClass = 'ffz-extra-moderation-notice';

function ensureNoticeStyle() {
  const id = 'ffz-extra-moderation-style';
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  // FFZ wraps custom notices in the same decorated row as subscription notices.
  style.textContent = `
    .ffz-notice-line:has(.${noticeClass}) { border-left: 0 !important; }
    .${noticeClass} .chatter-name { font-weight: 700; text-decoration: none; }
    .${noticeClass} .chatter-name:hover { text-decoration: underline; }
  `;
  // Keep the rule for existing notices when the add-on is disabled or re-enabled.
  document.head.append(style);
}

const events = {
  ban: { title: labels.modBan, enabled: true },
  timeout: { title: labels.modTimeout, enabled: true },
  delete: { title: labels.modDelete, enabled: false },
} as const;
type Action = keyof typeof events;
type Path = Parameters<Settings['add']>[1]['ui']['path_tokens'];

export function registerModerationSettings(settings: Settings, path: Path) {
  for (const [action, item] of Object.entries(events)) {
    settings.add(prefix + action, {
      default: item.enabled,
      ui: { path_tokens: path, title: item.title, description: '', component: 'setting-check-box' },
    });
  }
}

const units = [
  ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1],
] as const;
const unitFormats = units.map(([unit, seconds]) => ({
  seconds, format: new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }),
}));

function formatDuration(value: unknown) {
  let remaining = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof remaining !== 'number' || !Number.isSafeInteger(remaining) || remaining <= 0) return '';
  const parts = [];
  for (const { seconds, format } of unitFormats) {
    const count = Math.floor(remaining / seconds);
    if (count) parts.push(format.format(count));
    remaining %= seconds;
  }
  return parts.join(' ');
}

function loginOf(value: unknown) {
  return typeof value === 'string' && /^#?[a-z0-9_]{1,25}$/i.test(value)
    ? value.replace(/^#/, '').toLowerCase() : null;
}

function scalar(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0 && value.length <= 128) return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
  return null;
}

function makeNotice(action: Action, login: string, duration: string): ModerationNotice {
  return {
    renderer(_data, line, el) {
      const handler = line.ffz_user_click_handler;
      const nickname = typeof line.props?.onUsernameClick === 'function' && typeof handler === 'function'
        ? el('button', {
          type: 'button',
          className: 'chatter-name',
          'aria-label': labels.modOpenCard + ' ' + login,
          'data-user': JSON.stringify({ login }),
          onClick: (event: MouseEvent) => handler.call(line, event),
        }, login)
        : el('strong', {}, login);
      const props = { className: noticeClass };
      if (action === 'delete') {
        return el('span', props, labels.modDeletedPrefix, nickname, labels.modDeletedSuffix);
      }
      const description = action === 'ban' ? labels.modBanned
        : labels.modTimedOut + (duration ? labels.modDuration + duration : '');
      return el('span', props, nickname, description);
    },
  };
}

export function startModeration(ffz: FFZ, settings: Settings, source: ModerationEvents) {
  if (typeof source.on !== 'function' || typeof source.off !== 'function') return;
  const stopChatStripes = startChatStripes(ffz.resolve('chat')?.context);
  let currentRoom: string | null = null;
  const recent = new Map<string, number>();
  const handle: ModerationListener = (type, user, targetId, raw) => {
    const chat = ffz.resolve('site.chat');
    const context = ffz.resolve('chat')?.context;
    const types = chat?.mod_types;
    if (typeof chat?.addNotice !== 'function' || !context || !types || typeof type !== 'number') return;
    const room = loginOf(context.get('context.channel'));
    if (room !== currentRoom) {
      recent.clear();
      currentRoom = room;
    }
    if (!room || context.get('chat.disable-handling') || context.get('context.moderator') === true) return;
    const channelId = scalar(context.get('context.channelID'));
    const viewer = ffz.resolve('site')?.getUser?.();
    if (channelId && scalar(viewer?.id) === channelId) return;

    const action = type === types.Ban ? 'ban' : type === types.Timeout ? 'timeout'
      : type === types.Delete ? 'delete' : null;
    const login = loginOf(user);
    if (!action || !login || settings.get(prefix + action) !== true || !raw || typeof raw !== 'object') return;
    const message = raw as Record<string, unknown>;
    const sourceRoom = loginOf(message.channel) ?? loginOf(message.roomLogin);
    const sourceId = scalar(message.roomID) ?? scalar(message.channelID);
    if ((sourceRoom && sourceRoom !== room) || (sourceId && channelId && sourceId !== channelId)) return;
    if (!sourceRoom && (!sourceId || sourceId !== channelId)) return;

    const id = action === 'delete' ? scalar(targetId) ?? scalar(message.targetMessageID)
      : scalar(message.id) ?? scalar(message.timestamp);
    if (action === 'delete' && !id) return;
    const duration = action === 'timeout' ? formatDuration(message.duration) : '';
    const key = JSON.stringify([action, login, id, duration]);
    const now = performance.now();
    if ((recent.get(key) ?? -Infinity) > now) return;

    ensureNoticeStyle();
    if (chat.addNotice(room, makeNotice(action, login, duration))) {
      recent.delete(key);
      recent.set(key, now + (id ? 30_000 : 750));
      if (recent.size > 256) {
        const first = recent.keys().next().value;
        if (first !== undefined) recent.delete(first);
      }
    }
  };
  source.on('chat:mod-user', handle);
  return () => {
    source.off?.('chat:mod-user', handle);
    stopChatStripes?.();
    recent.clear();
  };
}
