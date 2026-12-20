import { DIFFUSED_GLOW, startAmbient } from './modules/ambient';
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

function category(light: boolean) {
  return [
    'Add-Ons',
    page,
    {
      key: light ? 'ambient' : 'statistics',
      title: light ? labels.ambientGroup : labels.countsGroup,
      page: true,
    },
  ];
}

const falloffValues = [0, 15, 30, 45, 60, 75, 90, 100];

function updateAmbientPreferences(settings: Settings) {
  const methodKey = AMBIENT + '.method';
  const falloffKey = AMBIENT + '.falloff';
  for (const profile of settings.__profiles ?? []) {
    // Replace the retired method without changing the IDs of the remaining methods.
    if (profile.get(methodKey) === 2) profile.set(methodKey, DIFFUSED_GLOW);

    const falloff = profile.get(falloffKey);
    if (
      typeof falloff === 'number' && falloff >= 0 && falloff <= 100 &&
      !falloffValues.includes(falloff)
    ) {
      const nearest = falloffValues.reduce((best, value) =>
        Math.abs(value - falloff) < Math.abs(best - falloff) ? value : best,
      );
      profile.set(falloffKey, nearest);
    }
  }
}

const options = [
  ['method', labels.method, labels.methodInfo, DIFFUSED_GLOW, [0, 1, DIFFUSED_GLOW], ''],
  [
    'smooth',
    labels.smooth,
    labels.smoothInfo,
    70,
    [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
    '%',
  ],
  ['blur', labels.blur, labels.blurInfo, 24, [0, 1, 2, 4, 6, 8, 12, 16, 24, 32, 48, 64], ' px'],
  ['dim', labels.dim, labels.dimInfo, 40, [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], '%'],
  [
    'saturation',
    labels.saturation,
    labels.saturationInfo,
    90,
    [0, 25, 50, 75, 90, 100, 110, 125, 150, 175, 200],
    '%',
  ],
  ['fps', labels.frameRate, labels.rateInfo, 15, [0, 10, 15, 24, 30, 60], ' FPS'],
  ['falloff', labels.falloff, labels.falloffInfo, 60, falloffValues, '%'],
] as const;

function selectOption(value: unknown, fallback: number, values: readonly number[]) {
  return typeof value === 'number' && values.includes(value) ? value : fallback;
}

function register(FFZ: FFZGlobal, ffz: FFZ) {
  class Extra extends FFZ.utilities.addon.Addon {
    private counter?: ReturnType<typeof startCounter>;
    private lighting?: ReturnType<typeof startAmbient>;
    private running = false;
    private ambient(enabled: boolean) {
      this.lighting?.stop();
      this.lighting = undefined;
      if (!enabled || !this.running) return;
      const [method, smooth, blur, dim, saturation, fps, falloff] = options.map(
        ([name, , , fallback, values]) =>
          selectOption(this.settings.get(AMBIENT + '.' + name), fallback, values),
      );
      this.lighting = startAmbient(
        { method, smooth, blur, dim, saturation, fps, falloff },
        ffz.settings,
      );
    }
    constructor(...args: unknown[]) {
      super(...args);
      const switches = [
        [ENABLED, labels.enable, labels.enableInfo],
        [HISTORY, labels.record, labels.recordInfo],
        [BACKGROUND, labels.background, labels.backgroundInfo],
        [AMBIENT, labels.ambient, labels.ambientInfo],
      ] as const;
      for (const [sort, [key, title, description]] of switches.entries()) {
        this.settings.add(key, {
          default: true,
          changed: (value) => {
            if (key === AMBIENT) this.ambient(!!value);
            else this.counter?.tick();
          },
          ui: {
            path_tokens: category(key === AMBIENT),
            title,
            description,
            sort: key === AMBIENT ? 0 : sort,
            component: 'setting-check-box',
          },
        });
      }
      for (const [i, [name, title, description, initial, values, unit]] of options.entries()) {
        this.settings.add(AMBIENT + '.' + name, {
          default: initial,
          changed: (value) => {
            if (name === 'falloff') this.lighting?.setFalloff(selectOption(value, initial, values));
            else this.ambient(!!this.settings.get(AMBIENT));
          },
          ui: {
            path_tokens: category(true),
            title,
            description,
            sort: i + 1,
            component: 'setting-select-box',
            data: values.map((value) => ({
              value,
              title:
                name === 'method'
                  ? labels.methods[value as keyof typeof labels.methods]
                  : name === 'fps' && !value
                    ? labels.original
                    : value + unit,
            })),
          },
        });
      }
      removeCatalogLink(ffz);
      this.enable();
    }
    onEnable() {
      if (!preview) migratePreferences(ffz.settings);
      updateAmbientPreferences(ffz.settings);
      this.running = true;
      this.counter = startCounter(ffz, this.settings);
      this.ambient(!!this.settings.get(AMBIENT));
    }
    onDisable() {
      this.running = false;
      this.ambient(false);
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
