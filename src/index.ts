import { startAmbient } from './modules/ambient';
import { labels } from './core/labels';
import { ID, NAME, preview, LEGACY_ID, AMBIENT, ENABLED, HISTORY, BACKGROUND } from './core/shared';
import type { FFZ, FFZGlobal, Settings } from './core/types';
import { startCounter } from './modules/viewers';

declare const __VERSION__: string;

// FFZ generates a link and a separate page for each add-on in its catalog.
// This userscript lives outside that catalog. All settings share the same token.
const page: {
  key: string;
  title: string;
  header_links?: { navigate?: string[] }[];
} = { key: ID.replaceAll('-', '_'), title: NAME };

function removeCatalogLink(ffz: FFZ) {
  const links = page.header_links;
  if (Array.isArray(links)) {
    const remaining = links.filter((link) => !link.navigate?.includes('add_ons.changelog.' + ID));
    if (remaining.length) page.header_links = remaining;
    else delete page.header_links;
  }
  const entries = ffz.settings.ui_structures;
  const key = 'addon-changelog.' + ID;
  const ui = entries?.get?.(key)?.ui;
  if (ui?.component === 'changelog' && ui.addon?.id === ID) entries?.delete?.(key);

  // If settings were opened before the userscript loaded, FFZ has already
  // copied the header and page into its menu tree.
  const menu = ffz.resolve('main_menu');
  if (menu?._settings_tree) {
    menu.rebuildSettingsTree?.();
    menu.scheduleUpdate?.();
  }
}

function migratePreferences(settings: Settings) {
  const marker = ID + '.preferencesMigrated';
  for (const profile of settings.__profiles ?? []) {
    if (profile.has(marker)) continue;
    let found = false;
    for (const key of [ENABLED, HISTORY, BACKGROUND]) {
      const value = profile.get(key.replace(ID, LEGACY_ID));
      if (typeof value !== 'boolean') continue;
      found = true;
      if (!profile.has(key)) profile.set(key, value);
    }
    // A later reset to defaults must not bring the old preferences back.
    if (found) profile.set(marker, true);
  }
}

const categories = {
  ambient: { title: labels.ambientGroup, sort: 0 },
  statistics: { title: labels.countsGroup, sort: 1 },
};

function category(key: keyof typeof categories) {
  return ['Add-Ons', page, { key, ...categories[key], page: true }];
}

const PANEL = AMBIENT + '.panel';
const dimValues = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const saturationValues = [0, 25, 50, 75, 90, 100, 110, 125, 150, 175, 200];

const haloOptions = [
  ['dim', labels.dim, labels.dimInfo, 60, dimValues, '%'],
  ['saturation', labels.saturation, labels.saturationInfo, 90, saturationValues, '%'],
] as const;

const sharedOptions = [
  ['smooth', labels.smooth, labels.smoothInfo, 70, dimValues, '%'],
  ['fps', labels.frameRate, labels.rateInfo, 15, [0, 10, 15, 24, 30, 60], ' FPS', { 0: labels.original }],
] as const;

type Option<K extends string = string> = readonly [
  key: K, title: string, description: string, initial: number, values: readonly number[],
  unit: string, titles?: Partial<Record<number, string>>,
];

function readOptions<K extends string>(
  settings: Settings, prefix: string, options: readonly Option<K>[],
) {
  return Object.fromEntries(options.map(([name, , , fallback, values]) => {
    const value = settings.get(prefix + '.' + name);
    return [name, typeof value === 'number' && values.includes(value) ? value : fallback];
  })) as Record<K, number>;
}

function register(FFZ: FFZGlobal, ffz: FFZ) {
  class Extra extends FFZ.utilities.addon.Addon {
    private counter?: ReturnType<typeof startCounter>;
    private lighting?: ReturnType<typeof startAmbient>;
    private running = false;
    private ambient() {
      const playerEnabled = this.settings.get(AMBIENT) === true;
      const panelEnabled = this.settings.get(PANEL) === true;
      if (!this.running || (!playerEnabled && !panelEnabled)) {
        this.lighting?.stop();
        this.lighting = undefined;
        return;
      }
      const halo = readOptions(this.settings, AMBIENT, haloOptions);
      const optionsNow = {
        player: playerEnabled,
        panel: panelEnabled,
        halo,
        ...readOptions(this.settings, AMBIENT, sharedOptions),
      };
      if (this.lighting) this.lighting.setOptions(optionsNow);
      else this.lighting = startAmbient(optionsNow, ffz.settings);
    }
    constructor(...args: unknown[]) {
      super(...args);
      const switches = {
        statistics: [
          [ENABLED, labels.enable, labels.enableInfo],
          [HISTORY, labels.record, labels.recordInfo],
          [BACKGROUND, labels.background, labels.backgroundInfo],
        ],
        ambient: [
          [AMBIENT, labels.ambient, labels.ambientInfo],
          [PANEL, labels.panelGlow, labels.panelGlowInfo],
        ],
      } as const;
      for (const group of ['statistics', 'ambient'] as const)
        for (const [sort, [key, title, description]] of switches[group].entries()) {
          this.settings.add(key, {
            default: true,
            changed: () => {
              if (group === 'statistics') this.counter?.tick();
              else this.ambient();
            },
            ui: {
              path_tokens: category(group),
              title,
              description,
              sort,
              component: 'setting-check-box',
            },
          });
        }
      const selects: readonly Option[] = [...haloOptions, ...sharedOptions];
      for (const [i, [name, title, description, initial, values, unit, titles]] of selects.entries()) {
        this.settings.add(AMBIENT + '.' + name, {
          default: initial,
          changed: () => this.ambient(),
          ui: {
            path_tokens: category('ambient'),
            title,
            description,
            sort: i + switches.ambient.length,
            component: 'setting-select-box',
            data: values.map((value) => ({ value, title: titles?.[value] ?? value + unit })),
          },
        });
      }
      removeCatalogLink(ffz);
      this.enable();
    }
    onEnable() {
      if (!preview) migratePreferences(ffz.settings);
      this.running = true;
      this.counter = startCounter(ffz, this.settings);
      this.ambient();
    }
    onDisable() {
      this.running = false;
      this.ambient();
      this.counter?.stop();
      this.counter = undefined;
    }
  }
  Extra.register(
    ID,
    {
      name: NAME,
      description: labels.description,
      version: __VERSION__,
      website: 'https://github.com/sweatheartzx/ffz-extra',
    },
    __VERSION__,
  );
}

let attempts = 0;
function init() {
  const FFZ = window.FrankerFaceZ;
  const ffz = FFZ?.get?.();
  if (!FFZ?.utilities?.addon?.Addon || !ffz?.settings || !ffz?.addons) {
    if (++attempts < 120) return setTimeout(init, 500);
    return console.warn('[FFZ Extra] FrankerFaceZ did not load.');
  }
  if (!ffz.resolve('addon.' + ID)) register(FFZ, ffz);
}
init();
