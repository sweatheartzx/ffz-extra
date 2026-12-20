import { labels } from '../core/labels';
import { ID } from '../core/shared';
import { clearHistory } from '../core/storage';
import type { Point, State } from '../core/types';

export const CLEARED = ID + '.clearedAt';

export function resetPoints(state: State) {
  state.points = [];
  state.cleared = true;
  state.loaded = false;
  state.generation = (state.generation ?? 0) + 1;
  state.pending = null;
}

export function csv(points: Point[]) {
  const lines = points.map((p) => [new Date(p.t).toISOString(), p.viewers, p.chat].join(','));
  return ['time_utc,viewers,chat', ...lines, ''].join('\r\n');
}

export function historyOptions(
  section: HTMLElement,
  close: HTMLElement,
  getState: () => State | null,
  refresh: () => void,
) {
  const toggle = document.createElement('button');
  toggle.className = 'options';
  toggle.textContent = '⋯';
  toggle.setAttribute('aria-label', labels.actions);
  toggle.title = labels.actions;
  close.before(toggle);
  const tools = document.createElement('div');
  tools.className = 'tools';
  const download = document.createElement('button');
  download.textContent = labels.export;
  const clear = document.createElement('button');
  clear.textContent = labels.clear;
  const error = document.createElement('span');
  error.setAttribute('role', 'alert');
  tools.append(download, clear, error);
  section.append(tools);
  function sync() {
    if (tools.hidden) return;
    download.disabled = !getState()?.points.length;
  }
  function show(open: boolean) {
    tools.hidden = !open;
    sync();
    toggle.setAttribute('aria-expanded', String(open));
    error.textContent = '';
  }
  show(false);
  toggle.onclick = () => {
    show(tools.hasAttribute('hidden'));
    refresh();
  };
  download.onclick = () => {
    const state = getState();
    if (!state?.points.length) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv(state.points)], { type: 'text/csv;charset=utf-8' }));
    link.download = 'ffz-extra-' + state.login + '-' + state.points[0].t + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  clear.onclick = async () => {
    if (!window.confirm(labels.confirm)) return;
    clear.disabled = true;
    try {
      await clearHistory();
      const active = getState();
      if (active) resetPoints(active);
      show(false);
      try {
        localStorage.setItem(CLEARED, String(Date.now()));
      } catch {
        /* Storage events unavailable. */
      }
    } catch {
      error.textContent = labels.saveError;
    } finally {
      clear.disabled = false;
      refresh();
    }
  };
  return {
    hide: () => show(false),
    sync,
  };
}
