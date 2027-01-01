import { startAmbient, type LightingOptions } from './modules/ambient';
import { extraSwitches, migrateSidebarDim, numeric, percentages, readSidebarDim, readZones } from './modules/ambient-settings';
import { labels } from './core/labels';
import { ID, NAME, preview, LEGACY_ID, AMBIENT, ENABLED, HISTORY, BACKGROUND } from './core/shared';
import type { FFZ, FFZGlobal, Settings } from './core/types';
import { startCounter } from './modules/viewers';
import { registerModerationSettings, startModeration } from './modules/moderation';
import { IMAGE_PROXY, startLinkImages } from './modules/link-images';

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
  moderation: { title: labels.modGroup, sort: 2 },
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
  ['fps', labels.frameRate, labels.rateInfo, 15, [0, 5, 10, 15, 24, 30, 60], ' FPS', { 0: labels.original }],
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
    private stopModeration?: ReturnType<typeof startModeration>;
    private stopLinkImages?: ReturnType<typeof startLinkImages>;
    private running = false;
    private ambient() {
      if (!this.running) {
        this.lighting?.stop();
        this.lighting = undefined;
        return;
      }
      const optionsNow: LightingOptions = {
        zones: readZones(this.settings),
        enabled: this.settings.get(AMBIENT + '.enabled') === true,
        button: this.settings.get(AMBIENT + '.button') === true,
        brightness: numeric(this.settings, 'brightness', 100),
        dimSidebar: this.settings.get(AMBIENT + '.dim-sidebar') === true,
        sidebarDim: readSidebarDim(this.settings),
        edgeDepth: numeric(this.settings, 'edge-depth', 10),
        halo: readOptions(this.settings, AMBIENT, haloOptions),
        ...readOptions(this.settings, AMBIENT, sharedOptions),
      };
      if (this.lighting) this.lighting.setOptions(optionsNow);
      else this.lighting = startAmbient(optionsNow, ffz.settings, () => {
        const settings = ffz.settings;
        const profile = settings.main_context?.profiles().next().value ?? settings.__profiles?.[0];
        if (profile && !profile.ephemeral) {
          const key = AMBIENT + '.enabled';
          profile.set(key, this.settings.get(key) !== true);
        }
      });
    }
    constructor(...args: unknown[]) {
      super(...args);
      registerModerationSettings(this.settings, category('moderation'));
      this.settings.add(IMAGE_PROXY, {
        default: false,
        changed: () => {
          if (this.running && this.stopLinkImages) ffz.resolve('chat')?.emit?.(':update-link-resolver');
        },
        ui: {
          path_tokens: category('moderation'), title: labels.imageProxy, description: labels.imageProxyInfo,
          sort: 30, component: 'setting-check-box',
        },
      });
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
      let sort = switches.ambient.length + selects.length;
      for (const [name, title, description] of extraSwitches) {
        this.settings.add(AMBIENT + '.' + name, {
          default: true,
          changed: () => this.ambient(),
          ui: { path_tokens: category('ambient'), title, description, sort: sort++, component: 'setting-check-box' },
        });
      }
      for (const [name, title, value, step] of percentages) {
        this.settings.add(AMBIENT + '.' + name, {
          default: value,
          changed: () => this.ambient(),
          ui: {
            path_tokens: category('ambient'), title, description: '', sort: sort++,
            component: 'setting-select-box',
            data: Array.from({ length: 100 / step + 1 }, (_, i) => ({ value: i * step, title: i * step + '%' })),
          },
        });
      }
      this.settings.add(AMBIENT + '.edge-depth', {
        default: 10,
        changed: () => this.ambient(),
        ui: {
          path_tokens: category('ambient'), title: labels.edgeDepth, description: '',
          sort, component: 'setting-select-box',
          data: [10, 20].map(value => ({ value, title: value + '%' })),
        },
      });
      removeCatalogLink(ffz);
      this.enable();
    }
    onEnable() {
      if (!preview) migratePreferences(ffz.settings);
      migrateSidebarDim(ffz.settings);
      this.running = true;
      this.stopModeration?.();
      this.stopModeration = startModeration(ffz, this.settings, this);
      this.stopLinkImages?.();
      this.stopLinkImages = startLinkImages(ffz, this.settings);
      this.counter = startCounter(ffz, this.settings);
      this.ambient();
    }
    onDisable() {
      this.running = false;
      this.stopModeration?.();
      this.stopModeration = undefined;
      this.stopLinkImages?.();
      this.stopLinkImages = undefined;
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
