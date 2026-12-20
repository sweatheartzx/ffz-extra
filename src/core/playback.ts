import { GAP, PERIOD, valid } from './shared';
import type { State, ViewEvent, Unsubscribe } from './types';
interface Backup {
  last: number;
  stop?: Unsubscribe;
}
// Follow the existing Twitch feed. Subscribe by channel ID only after a timeout.

export function listenPlayback(state: State, receive: (event: ViewEvent) => void) {
  let source: EventTarget | null = null,
    backup: Backup | null = null,
    closed = false;
  let retryAt = 0,
    failures = 0,
    lastBind = 0;
  let lastGlobal = Date.now();
  function dropBackup() {
    const old = backup;
    backup = null;
    try {
      old?.stop?.()?.catch?.(() => {});
    } catch {
      // The client has already shut down.
    }
  }
  function failed(entry: Backup) {
    if (entry !== backup) return;
    dropBackup();
    retryAt = Date.now() + Math.min(60000, 5000 * 2 ** Math.min(failures++, 4));
  }
  function decode(raw: unknown, scoped: boolean) {
    if (closed || !raw) return;
    let msg;
    try {
      msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
      return;
    }
    if (msg?.type !== 'viewcount' || !valid(msg.viewers)) return;
    const id = msg.channel_id ?? msg.broadcaster_id ?? msg.channelID;
    if (id != null && state.channelId && String(id) !== state.channelId) return;
    const now = Date.now();
    const server = Number(msg.server_time);
    if (Number.isFinite(server) && server > 0) {
      if (server <= state.lastServer) {
        // The backup feed may have delivered this event first.
        if (!scoped && backup && server === state.lastServer) {
          lastGlobal = now;
          failures = 0;
          dropBackup();
        }
        return;
      }
      state.lastServer = server;
    } else if (now - state.lastDelivery < 3000) return;
    state.lastDelivery = now;
    const trusted = scoped || (id != null && String(id) === state.channelId);
    if (!scoped) {
      lastGlobal = now;
      failures = 0;
      dropBackup();
    } else if (backup) {
      failures = 0;
      backup.last = now;
    }
    receive({
      viewers: msg.viewers,
      trusted,
      at: now,
      server: Number.isFinite(server) && server > 0 ? server : null,
    });
  }
  function globalEvent(e: Event) {
    decode((e as CustomEvent).detail, false);
  }
  function unbind() {
    try {
      source?.removeEventListener('notification', globalEvent);
    } catch {}
    source = null;
  }
  function maintain(force = false) {
    if (closed) return;
    const now = Date.now();
    const target = window.__twitch_pubsub_events;
    if (force || source !== target || (now - lastGlobal >= GAP && now - lastBind >= PERIOD)) {
      unbind();
      lastBind = now;
      if (target?.addEventListener) {
        try {
          target.addEventListener('notification', globalEvent);
          source = target;
        } catch {}
      }
    }
    if (force) {
      dropBackup();
      retryAt = 0;
      failures = 0;
    }
    if (now - lastGlobal < GAP || !state.channelId || !navigator.onLine) return;
    if (backup && now - backup.last >= GAP) failed(backup);
    if (backup || now < retryAt) return;
    const entry: Backup = (backup = { last: now });
    try {
      const client = window.__twitch_pubsub_client;
      if (typeof client?.listen !== 'function') return failed(entry);
      const stop = client.listen({ topic: 'video-playback-by-id.' + state.channelId }, (raw) => {
        if (backup === entry) decode(raw, true);
      });
      if (typeof stop !== 'function') return failed(entry);
      entry.stop = stop;
      if (stop.listenPromise)
        Promise.resolve(stop.listenPromise).then(
          (result) => {
            if (result?.status === 'error') failed(entry);
          },
          () => failed(entry),
        );
    } catch {
      failed(entry);
    }
  }
  return {
    maintain,
    close() {
      closed = true;
      unbind();
      dropBackup();
    },
  };
}
