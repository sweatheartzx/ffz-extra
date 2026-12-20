import { labels, locale } from '../core/labels';
import { ID, GAP, PERIOD, valid, fmt } from '../core/shared';
import type { Point, Sample, State } from '../core/types';
import styles from './history.css';
export function popup(badge: HTMLButtonElement, getState: () => State | null) {
  const host = document.createElement('div');
  host.id = ID + '-history';
  host.style.cssText = 'position:fixed;z-index:2147483646;width:min(420px,calc(100vw - 20px));';
  const root = host.attachShadow({ mode: 'open' });
  const create = <K extends keyof HTMLElementTagNameMap>(
    parent: ShadowRoot | HTMLElement,
    tag: K,
    cls = '',
    text?: string,
  ) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (text != null) node.textContent = text;
    parent.append(node);
    return node;
  };
  create(root, 'style', '', styles);
  const section = create(root, 'section');
  section.setAttribute('role', 'dialog');
  section.setAttribute('aria-label', labels.history);
  const header = create(section, 'header', '', labels.history);
  const stamp = create(header, 'time');

  const close = create(header, 'button', 'close', '×');
  close.setAttribute('aria-label', labels.close);
  const legend = create(section, 'nav');
  const series = (['viewers', 'chat'] as const).map((key, i) => {
    const btn = create(legend, 'button');
    const dot = create(btn, 'i');
    btn.append(i ? labels.chat : labels.viewers);
    const value = create(btn, 'b');
    btn.setAttribute('aria-pressed', 'true');
    btn.onclick = () => {
      const other = series[1 - i].btn;
      const on = btn.getAttribute('aria-pressed') === 'true';
      if (on) other.setAttribute('aria-pressed', 'true');
      btn.setAttribute('aria-pressed', String(!on));
      draw();
    };
    return { key, btn, dot, value };
  });
  const canvas = create(section, 'canvas');
  canvas.setAttribute('role', 'img');
  const note = create(section, 'small');
  const context = canvas.getContext('2d')!;
  let pointer: number | null = null,
    pending = 0;
  const clock = (t: number, seconds: boolean) =>
    new Date(t).toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      second: seconds ? '2-digit' : undefined,
    });
  function draw() {
    if (!host.isConnected) return;
    const state = getState();
    if (!state) return hide();
    const points = state.points;
    const rgb = getComputedStyle(section)
      .backgroundColor.match(/[0-9.]+/g)
      ?.map(Number);
    const light = rgb && rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 146;
    const colors = light ? ['#772ce8', '#00786c'] : ['#bf94ff', '#13d9bc'];
    const last = points.at(-1);
    note.textContent = state.error
      ? labels.retry
      : state.memory
        ? labels.memory
        : !last
          ? state.busy
            ? labels.loading
            : labels.unknown
          : points.length === 1
            ? labels.first
            : '';
    canvas.hidden = !last;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    const ctx = context,
      ratio = Math.min(devicePixelRatio || 1, 3);
    const from = points[0]?.t,
      span = last ? last.t - from : 0;
    const left = 48,
      right = width - 6,
      bottom = height - 26;
    const x = (p: { t: number }) =>
      span ? left + ((p.t - from) / span) * (right - left) : (left + right) / 2;
    let selected: Sample | undefined = last;
    let guide = null;
    if (pointer !== null && span && width && last) {
      guide = Math.max(left, Math.min(right, pointer));
      const at = from + ((guide - left) / (right - left)) * span;
      const rightIndex = points.findIndex((p) => p.t >= at);
      const after = points[rightIndex] || last,
        before = points[rightIndex - 1] || after;
      selected = at - before.t < after.t - at ? before : after;
      if (after.t - before.t > GAP && Math.abs(selected.t - at) > PERIOD / 2)
        selected = { t: at, chat: null, viewers: null };
      guide = x(selected);
    }
    stamp.textContent = selected ? clock(selected.t, true) : '';
    series.forEach(({ dot, value, key }, i) => {
      dot.style.background = colors[i];
      value.textContent = fmt((selected || state)[key]);
    });
    if (!width || !last) return;
    canvas.setAttribute(
      'aria-label',
      labels.from +
        clock(from, true) +
        labels.to +
        clock(last.t, true) +
        labels.viewersValue +
        fmt(last.viewers) +
        labels.chatValue +
        fmt(last.chat),
    );
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    ctx.font = '12px Inter, Arial, sans-serif';
    ctx.textBaseline = 'middle';
    const muted = getComputedStyle(stamp).color;
    const visible = series.map((s) => s.btn.getAttribute('aria-pressed') === 'true');
    let max = 1;
    for (const p of points)
      series.forEach(({ key }, i) => {
        if (visible[i]) max = Math.max(max, p[key] || 0);
      });
    const unit = 10 ** Math.floor(Math.log10(max / 3));
    const step = Math.max(1, Math.ceil(max / 3 / unit) * unit);
    const y = (v: number) => bottom - (v / (3 * step)) * (bottom - 10);
    ctx.textAlign = 'right';
    for (let i = 0; i <= 3; i++) {
      const n = step * i,
        row = y(n);
      ctx.fillStyle = muted;
      ctx.fillText(
        n >= 1000000 ? n / 1000000 + 'M' : n >= 10000 ? n / 1000 + labels.k : fmt(n),
        left - 8,
        row,
      );
      ctx.fillStyle = '#88888f40';
      ctx.fillRect(left, row, right - left, 1);
    }
    ctx.fillStyle = muted;
    const intervals = span ? (span < 180000 ? 1 : width < 340 ? 2 : 3) : 0;
    for (let i = 0; i <= intervals; i++) {
      const t = from + (span * i) / (intervals || 1);
      ctx.textAlign = !intervals ? 'center' : i === 0 ? 'left' : i === intervals ? 'right' : 'center';
      ctx.fillText(clock(t, span < 180000), x({ t }), height - 8);
    }
    if (guide !== null) {
      ctx.fillStyle = '#8c8c9790';
      ctx.fillRect(guide, 6, 1, bottom - 6);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const circle = (a: number, b: number, r: number, c: string) => {
      ctx.beginPath();
      ctx.arc(a, b, r, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    };
    series.forEach(({ key }, i) => {
      if (!visible[i]) return;
      const color = colors[i];
      let segment: Point[] = [];
      function finish() {
        if (!segment.length) return;
        const first = segment[0],
          end = segment.at(-1)!;
        if (segment.length === 1) circle(x(first), y(first[key]!), 2.7, color);
        else {
          ctx.beginPath();
          segment.forEach((p) => ctx.lineTo(x(p), y(p[key]!)));
          ctx.lineWidth = 2.1;
          ctx.strokeStyle = color;
          ctx.stroke();
          if (i === 0) {
            ctx.lineTo(x(end), bottom);
            ctx.lineTo(x(first), bottom);
            ctx.closePath();
            ctx.fillStyle = color + '29';
            ctx.fill();
          }
        }
        segment = [];
      }
      for (const p of points) {
        if (!valid(p[key]) || (segment.length && p.t - segment.at(-1)!.t > GAP)) finish();
        if (valid(p[key])) segment.push(p);
      }
      finish();
      if (selected && valid(selected[key])) circle(x(selected), y(selected[key]), 3.3, color);
    });
  }
  function position() {
    if (!host.isConnected) return;
    const box = badge.getBoundingClientRect(),
      w = host.offsetWidth,
      h = host.offsetHeight;
    if (!box.width || box.bottom < 0 || box.top > innerHeight) return hide();
    const top = box.bottom + h + 16 <= innerHeight ? box.bottom + 8 : box.top - h - 8;
    host.style.left = Math.max(8, Math.min(innerWidth - w - 8, box.right - w + 70)) + 'px';
    host.style.top = Math.max(6, Math.min(innerHeight - h - 6, top)) + 'px';
  }
  const outside = (e: PointerEvent) => {
    if (!e.composedPath().includes(host) && !badge.contains(e.target as Node)) hide();
  };
  const escape = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      hide();
      badge.focus({ preventScroll: true });
    }
  };
  const resize = () => {
    draw();
    position();
  };
  const observer = new ResizeObserver(resize);
  function hide() {
    observer.disconnect();
    host.remove();
    badge.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', escape, true);
    window.removeEventListener('scroll', position, true);
    window.removeEventListener('resize', resize);
    cancelAnimationFrame(pending);
    pointer = null;
  }
  function toggle(e: MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    if (host.isConnected) return hide();
    if (!getState()?.history) return;
    document.body.append(host);
    badge.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', resize);
    observer.observe(section);
    resize();
  }
  function move(e: PointerEvent) {
    pointer = e.clientX - canvas.getBoundingClientRect().left;
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(draw);
  }
  canvas.onpointermove = canvas.onpointerdown = move;
  canvas.onpointerleave = (e) => {
    if (e.pointerType === 'mouse') {
      pointer = null;
      draw();
    }
  };
  close.onclick = hide;
  badge.onclick = toggle;
  return { hide, refresh: resize, position };
}
