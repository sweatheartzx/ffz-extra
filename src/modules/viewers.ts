import { labels, locale } from '../core/labels';
import {
  ID,
  ENABLED,
  HISTORY,
  BACKGROUND,
  GAP,
  KEEP,
  PERIOD,
  native,
  alternative,
  channel,
  valid,
  fmt,
} from '../core/shared';
import type { FFZ, Settings, State, ViewEvent, Point } from '../core/types';
import { listenPlayback } from '../core/playback';
import { displayedViewers, sample } from '../core/twitch';
import { persist, slotFor } from '../core/storage';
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
  function reset() {
    if (current) {
      clearTimeout(current.flush ?? undefined);
      current.listener?.close();
    }
    current = null;
    panel.hide();
    badge.remove();
  }
  function render(s: State) {
    const alt = document.querySelector(alternative);
    const node = document.querySelector(native);
    const target = [alt, node].find((el) => el?.getClientRects().length);
    if (!target) {
      badge.remove();
      panel.hide();
      return;
    }
    if (target === alt) {
      if (badge.parentNode !== alt) alt.append(badge);
    } else if (target.nextSibling !== badge) target.after(badge);
    const label = '(' + (s.chat == null && !s.answered ? '…' : fmt(s.chat)) + ')';
    if (badge.textContent !== label) badge.textContent = label;
    let tip = valid(s.chat) ? labels.chatCount + fmt(s.chat) : s.answered ? labels.noChat : labels.query;
    if (valid(s.chat) && valid(s.viewers) && s.viewers > 0)
      tip +=
        labels.ratio +
        ((100 * s.chat) / s.viewers).toLocaleString(locale, { maximumFractionDigits: 1 }) +
        ' %';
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
      settings.get(ENABLED) &&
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
  async function tick() {
    const login = channel(),
      history = settings.get(HISTORY) !== false;
    if (!login || !settings.get(ENABLED)) return reset();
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
    if (!onPage && !(current?.stream && history && document.hidden)) return reset();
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
    const s = current;
    const now = Date.now();
    if (!navigator.onLine) return;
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
    if (s.busy || s.flush || (!s.pending && now < s.next)) return;
    const client = ffz.resolve('site.apollo')?.client;
    if (!client?.query) {
      s.waitingSince ??= now;
      if (now - s.waitingSince > 12000) {
        s.answered = true;
        s.chat = null;
      }
      return;
    }
    s.waitingSince = null;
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
      s.mode = event ? 'event' : now - s.started >= GAP ? 'poll' : 'start';
      // Start polling after 90 seconds of silence. A viewcount event cancels polling.

      s.next = s.error || s.mode === 'poll' || (history && !result.stream) ? now + PERIOD : now + GAP;
      if (!history) return;
      if (!result.stream) {
        s.stream = null;
        s.points = [];
        s.loaded = false;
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

      s.points = s.points.filter((q) => q.slot !== p.slot && q.t >= p.t - KEEP);
      s.points.push(p);
      s.points.sort((a, b) => a.t - b.t);
      if (!document.hidden) {
        render(s);
        panel.refresh();
      }
      if (!s.memory) {
        try {
          const saved = await persist(p, !s.loaded);
          if (saved) s.points = saved.sort((a, b) => a.t - b.t);
          s.loaded = true;
        } catch (err) {
          s.memory = true;
          console.warn('[FFZ Extra] Keeping history in memory', String(err));
        }
      }
    } catch (err) {
      if (!allowed(s) || generation !== s.generation) return;
      if (!s.error) console.warn('[FFZ Extra]', String(err));
      s.answered = true;
      s.chat = null;
      s.error = true;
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
  function reconnect(e: Event) {
    if (e?.type === 'pageshow' && !(e as PageTransitionEvent).persisted) return;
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
  const interval = setInterval(tick, 1000);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('popstate', tick);
  window.addEventListener('offline', offline);
  window.addEventListener('online', reconnect);
  window.addEventListener('pageshow', reconnect);
  tick();
  return () => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', tick);
    window.removeEventListener('popstate', tick);
    window.removeEventListener('offline', offline);
    window.removeEventListener('online', reconnect);
    window.removeEventListener('pageshow', reconnect);
    reset();
  };
}
