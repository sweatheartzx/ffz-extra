import { labels, locale } from '../core/labels';
import {
  ID,
  ENABLED,
  HISTORY,
  BACKGROUND,
  GAP,
  PERIOD,
  native,
  alternative,
  channel,
  valid,
  fmt,
} from '../core/shared';
import type { FFZ, Settings, State, ViewEvent, Point, Client } from '../core/types';
import { listenPlayback } from '../core/playback';
import { broadcastStatus, displayedViewers, sample } from '../core/twitch';
import { hasCachedStream, updateBroadcast, slotFor } from '../core/storage';
import { CLEARED, resetPoints } from './history-options';
import { popup } from './history';
export function startCounter(ffz: FFZ, settings: Settings) {
  const badge = document.createElement('button');
  badge.type = 'button';
  badge.id = ID + '-chatters';
  badge.style.cssText =
    'display:inline-flex;align-items:center;margin-inline-start:.35em;' +
    'color:var(--color-text-live,#ff8280);font:inherit;font-weight:600;padding:0;border:none;' +
    'white-space:nowrap;font-variant-numeric:tabular-nums;background:none';
  let current: State | null = null;
  const panel = popup(badge, () => current);
  function reset(): undefined {
    if (current) {
      clearTimeout(current.flush ?? undefined);
      current.listener?.close();
    }
    current = null;
    panel.hide();
    badge.remove();
    watch();
  }
  function render(s: State) {
    const alt = document.querySelector(alternative);
    const node = document.querySelector(native);
    const target = [alt, node].find((el) => el?.getClientRects().length);
    if (!target || !settings.get(ENABLED)) {
      badge.remove();
      watch();
      panel.hide();
      return;
    }
    if (target === alt) {
      if (badge.parentNode !== alt) alt.append(badge);
    } else if (target.nextSibling !== badge) target.after(badge);
    watch();
    const label = '(' + (s.chat == null && !s.answered ? '…' : fmt(s.chat)) + ')';
    if (badge.textContent !== label) badge.textContent = label;
    let tip = valid(s.chat) ? labels.chatCount + fmt(s.chat) : s.answered ? labels.noChat : labels.query;
    if (valid(s.chat) && valid(s.viewers) && s.viewers > 0)
      tip +=
        labels.ratio +
        ((100 * s.chat) / s.viewers).toLocaleString(locale, { maximumFractionDigits: 1 }) +
        ' %';
    if ((s.missing ?? 0) >= 3) tip = labels.unavailable;
    if (s.history) tip += labels.open;
    if (s.mode === 'poll') tip += labels.poll;
    if (s.mode === 'event') tip += labels.events;
    if (badge.title !== tip) badge.title = tip;
    panel.position();
  }
  function active(s: State) {
    return (
      current === s &&
      s.login === channel() &&
      (settings.get(ENABLED) || s.history) &&
      s.history === (settings.get(HISTORY) !== false)
    );
  }
  function allowed(s: State) {
    return active(s) && (!document.hidden || (s.history && settings.get(BACKGROUND) !== false));
  }
  function queueEvent(s: State, event: ViewEvent) {
    if (!allowed(s) || !navigator.onLine) return;
    // Give the player a moment to update before validating events without a channel ID.

    s.pending = event;
    if (!s.flush)
      s.flush = window.setTimeout(
        () => {
          s.flush = null;
          if (allowed(s)) tick();
        },
        event.trusted ? 0 : 450,
      );
  }
  let checked: string | null = null;
  // When a live channel goes offline Twitch often unmounts the counter
  // before another sample arrives. Check once per visit if a cache exists.
  async function checkWithoutBadge(login: string, client: Client) {
    try {
      if (!(await hasCachedStream(login)) || channel() !== login || checked !== login) return;
      const start = Date.now();
      const stream = await broadcastStatus(client, login);
      if (stream !== undefined && checked === login && channel() === login)
        await updateBroadcast(login, stream, start);
    } catch {
      // Losing connectivity or storage access does not imply end of stream.
    }
  }
  function activeChannel(): State | undefined {
    const login = channel(),
      history = settings.get(HISTORY) !== false;
    if (checked !== login) checked = null;
    if (!login || (!settings.get(ENABLED) && !history)) return current ? reset() : undefined;
    if (current && (current.login !== login || current.history !== history)) reset();
    if (document.hidden && (!history || settings.get(BACKGROUND) === false)) {
      if (current) {
        current.listener?.close();
        current.listener = null;
        current.pending = null;
        current.paused = true;
      }
      return;
    }
    const onPage = document.querySelector(native + ', ' + alternative);
    if (!onPage && !(current?.stream && history && document.hidden)) {
      if (history && !document.hidden && navigator.onLine && checked !== login) {
        const client = ffz.resolve('site.apollo')?.client;
        if (client?.query) {
          checked = login;
          void checkWithoutBadge(login, client);
        }
      }
      return reset();
    }
    checked = null;
    if (
      !current &&
      !document.hidden &&
      ![document.querySelector(native), document.querySelector(alternative)].some(
        (el) => el?.getClientRects().length,
      )
    )
      return;
    if (!current) {
      current = {
        login,
        history,
        next: 0,
        points: [],
        busy: false,
        answered: false,
        lastServer: 0,
        lastDelivery: 0,
        errors: 0,
        started: Date.now(),
      };
      badge.setAttribute('aria-expanded', 'false');
      badge.style.cursor = history ? 'pointer' : 'help';
      if (history) badge.setAttribute('aria-haspopup', 'dialog');
      else badge.removeAttribute('aria-haspopup');
    }
    return current;
  }

  function prepare(s: State, now: number) {
    if (s.paused || (s.next && now - s.next > PERIOD && !s.busy)) {
      s.chat = null;
      s.answered = false;
    }
    s.listener ??= listenPlayback(s, (event) => queueEvent(s, event));
    s.listener.maintain();
    if (s.paused) {
      s.paused = false;
      s.next = 0;
      s.started = now;
    }
    if (!document.hidden) render(s);
  }

  function tick() {
    const s = activeChannel();
    if (!s || !navigator.onLine) return;
    const now = Date.now();
    prepare(s, now);
    if (s.busy || s.flush || (!s.pending && now < s.next)) return;
    const client = ffz.resolve('site.apollo')?.client;
    if (!client?.query) {
      s.waitingSince ??= now;
      if (now - s.waitingSince > 12000) {
        s.answered = true;
        s.chat = null;
        s.error = true;
        if (now - s.waitingSince >= GAP) s.missing = 3;
        if (!document.hidden) {
          render(s);
          panel.refresh();
        }
      }
      return;
    }
    s.waitingSince = null;
    void fetchSample(s, client, now);
  }

  async function fetchSample(s: State, client: Client, now: number) {
    const history = s.history;
    let event = s.pending;
    s.pending = null;
    if (event && now - event.at > PERIOD) event = null;
    if (event && !event.trusted) event.trusted = displayedViewers(ffz) === event.viewers;
    const generation = s.generation;
    s.busy = true;
    try {
      const result = await sample(ffz, client, s, history, event);
      if (!allowed(s) || generation !== s.generation) return;
      s.chat = result.chat;
      s.viewers = result.viewers;
      s.answered = true;
      s.error = !valid(result.chat);
      s.errors = 0;
      s.missing = s.error ? (s.missing ?? 0) + 1 : 0;
      s.mode = event ? 'event' : now - s.started >= GAP ? 'poll' : 'start';
      // Start polling after 90 seconds of silence. A viewcount event cancels polling.

      s.next = s.error || s.mode === 'poll' || (history && !result.stream) ? now + PERIOD : now + GAP;
      if (history) await record(s, result, event, generation, now);
    } catch (err) {
      if (!allowed(s) || generation !== s.generation) return;
      if (!s.error) console.warn('[FFZ Extra]', String(err));
      s.answered = true;
      s.chat = null;
      s.error = true;
      s.missing = (s.missing ?? 0) + 1;
      s.next = Date.now() + Math.min(PERIOD, 5000 * 2 ** Math.min(s.errors++, 3));
    } finally {
      s.busy = false;
      if (allowed(s)) {
        if (!document.hidden) {
          render(s);
          panel.refresh();
        }
        if ((s.pending || generation !== s.generation) && !s.flush) tick();
      }
    }
  }
  async function record(
    s: State,
    result: Awaited<ReturnType<typeof sample>>,
    event: ViewEvent | null | undefined,
    generation: number | undefined,
    observed: number,
  ) {
    if (result.stream === undefined) return;
    if (result.stream === null) {
      s.stream = null;
      s.points = [];
      s.loaded = false;
      if (!s.memory) {
        try {
          await updateBroadcast(s.login, null, observed);
        } catch {
          s.memory = true;
        }
      }
      return;
    }
    const p: Point = { ...result, stream: result.stream, slot: slotFor(result.t, event?.server) };
    if (s.stream !== p.stream) {
      s.points = [];
      s.stream = p.stream;
      s.loaded = false;
    }
    if (!valid(p.chat) && !valid(p.viewers)) return;
    // Fractional keys keep distinct events and preserve the original integer slots.

    s.cleared = false;
    s.points = s.points.filter((q) => q.slot !== p.slot);
    s.points.push(p);
    s.points.sort((a, b) => a.t - b.t);
    if (!document.hidden) {
      render(s);
      panel.refresh();
    }
    if (!s.memory) {
      try {
        const saved = await updateBroadcast(s.login, p.stream, observed, p, !s.loaded);
        if (generation !== s.generation) return;
        if (saved) s.points = saved.sort((a, b) => a.t - b.t);
        s.loaded = true;
      } catch (err) {
        s.memory = true;
        console.warn('[FFZ Extra] Keeping history in memory', String(err));
      }
    }
  }

  function visibilityChanged() {
    tick();
    // Background samples update the data without painting the open chart.
    if (!document.hidden) panel.refresh();
  }
  function reconnect(e: Event) {
    if (e?.type === 'pageshow' && !(e as PageTransitionEvent).persisted) return;
    checked = null;
    if (current) {
      current.generation = (current.generation || 0) + 1;
      current.pending = null;
      current.next = 0;
      current.listener?.maintain(true);
    }
    tick();
  }
  function offline() {
    if (!current) return;
    current.generation = (current.generation || 0) + 1;
    current.pending = null;
    current.listener?.close();
    current.listener = null;
    current.answered = true;
    current.chat = null;
    current.error = true;
    if (!document.hidden) {
      render(current);
      panel.refresh();
    }
  }
  function storage(event: StorageEvent) {
    if (!current || event.key !== CLEARED) return;
    resetPoints(current);
    panel.refresh();
  }
  // Only watch the counter's immediate container. Never observe the chat subtree.
  const observer = new MutationObserver(() => {
    if (!badge.isConnected) tick();
  });
  let watched: Node | null = null;
  function watch() {
    if (watched === badge.parentNode) return;
    observer.disconnect();
    watched = badge.parentNode;
    if (watched) observer.observe(watched, { childList: true });
  }
  // A slower watchdog covers silent PubSub replacements, DOM remounts and FFZ settings.
  let timer: number;
  const navigation = (window as Window & { navigation?: EventTarget }).navigation;
  function check() {
    // The first fallback request resolves asynchronously. Check the event source
    // again promptly if Twitch replaces it while recovering from a silent feed.
    const dueNow = current && current.next > 0 && current.next <= Date.now();
    tick();
    const recovering =
      dueNow || (current?.waitingSince != null && Date.now() - current.waitingSince < 15000);
    const delay = document.hidden ? 15000 : recovering ? 1000 : 5000;
    const due = current && current.next > Date.now() ? current.next - Date.now() : delay;
    timer = window.setTimeout(check, Math.min(delay, Math.max(100, due)));
  }
  window.addEventListener('storage', storage);
  navigation?.addEventListener('currententrychange', tick);
  document.addEventListener('visibilitychange', visibilityChanged);
  window.addEventListener('popstate', tick);
  window.addEventListener('offline', offline);
  window.addEventListener('online', reconnect);
  window.addEventListener('pageshow', reconnect);
  check();
  return {
    tick,
    stop() {
      checked = null;
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('storage', storage);
      navigation?.removeEventListener('currententrychange', tick);
      document.removeEventListener('visibilitychange', visibilityChanged);
      window.removeEventListener('popstate', tick);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', reconnect);
      window.removeEventListener('pageshow', reconnect);
      reset();
    },
  };
}
