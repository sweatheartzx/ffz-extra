import { labels, locale } from '../core/labels';
import { AMBIENT } from '../core/shared';
import type { Settings } from '../core/types';
import type { LightingOptions } from './ambient';

const text = (english: string, russian: string) => locale === 'ru-RU' ? russian : english;
const DEFAULT_SIDEBAR_DIM = 30;
const SIDEBAR_DIM_STEP = 10;

const ambientZones = {
  sides: { key: '', title: text('Side bars', 'Боковые полосы') },
  horizontal: { key: 'horizontal', title: text('Top and bottom bars', 'Верхняя и нижняя полосы') },
  panel: { key: 'panel', title: labels.panelGlow },
  chat: { key: 'chat', title: text('Chat background', 'Фон чата') },
  header: { key: 'header', title: text('Top navigation', 'Верхняя панель') },
  sidebar: { key: 'sidebar-glow', title: text('Channel sidebar', 'Панель каналов') },
};

export const extraSwitches = [
  ['enabled', text('Ambient lighting', 'Фоновая подсветка'),
    text('Controls all lighting and sidebar dimming.', 'Управляет всем свечением и затемнением панели.')],
  ['button', text('Show toggle in the player', 'Показывать кнопку в плеере'), ''],
  ['dim-sidebar', text('Dim followed channels', 'Затемнять панель каналов'),
    text('Restores full brightness on hover or keyboard focus.',
      'Возвращает обычную яркость при наведении или фокусе с клавиатуры.')],
  ...Object.values(ambientZones).filter(zone => zone.key && zone.key !== 'panel')
    .map(({ key, title }) => [key, title, '']),
] as const;

export const percentages = [
  ['brightness', text('Overall brightness', 'Общая яркость'), 100, 1],
  ['sidebar-dim', text('Sidebar dimming', 'Затемнение панели каналов'), DEFAULT_SIDEBAR_DIM, SIDEBAR_DIM_STEP],
] as const;

function percentage(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : fallback;
}

export const numeric = (settings: Settings, name: string, fallback: number) =>
  percentage(settings.get(AMBIENT + '.' + name), fallback);

function sidebarDim(value: unknown) {
  return Math.round(percentage(value, DEFAULT_SIDEBAR_DIM) / SIDEBAR_DIM_STEP) * SIDEBAR_DIM_STEP;
}

export function readSidebarDim(settings: Settings) {
  return sidebarDim(settings.get(AMBIENT + '.sidebar-dim'));
}

export function migrateSidebarDim(settings: Settings) {
  const key = AMBIENT + '.sidebar-dim';
  for (const profile of settings.__profiles ?? []) {
    if (profile.ephemeral || !profile.has(key)) continue;
    const saved = profile.get(key);
    const rounded = sidebarDim(saved);
    if (saved !== rounded) profile.set(key, rounded);
  }
}

export function readZones(settings: Settings) {
  type Zone = keyof typeof ambientZones;
  const names = Object.keys(ambientZones) as Zone[];
  return Object.fromEntries(names.map(name => {
    const { key } = ambientZones[name];
    return [name, settings.get(key ? AMBIENT + '.' + key : AMBIENT) === true];
  })) as LightingOptions['zones'];
}
