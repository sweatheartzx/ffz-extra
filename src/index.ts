import { startAmbient } from './modules/ambient';
import { labels } from './core/labels';
import { ID, NAME, preview, LEGACY_ID, AMBIENT, ENABLED, HISTORY, BACKGROUND } from './core/shared';
import type { FFZ, FFZGlobal, Settings } from './core/types';
import { startCounter } from './modules/viewers';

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
    NAME,
    {
      key: light ? 'ambient' : 'statistics',
      title: light ? labels.ambientGroup : labels.countsGroup,
      page: true,
    },
  ];
}

const options = [
  ['method', labels.method, labels.methodInfo, 0, [0, 1, 2], ''],
  ['smooth', labels.smooth, labels.smoothInfo, 70, [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], '%'],
  ['blur', labels.blur, labels.blurInfo, 48, [0, 1, 2, 4, 6, 8, 12, 16, 24, 32, 48, 64], ' px'],
  ['dim', labels.dim, labels.dimInfo, 60, [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], '%'],
  [
    'saturation',
    labels.saturation,
    labels.saturationInfo,
    75,
    [0, 25, 50, 75, 90, 100, 110, 125, 150, 175, 200],
    '%',
  ],
  ['fps', labels.frameRate, labels.rateInfo, 15, [0, 10, 15, 24, 30, 60], ' FPS'],
] as const;

function register(FFZ: FFZGlobal, ffz: FFZ) {
  class Extra extends FFZ.utilities.addon.Addon {
    private counter?: ReturnType<typeof startCounter>;
    private stopAmbient?: () => void;
    private running = false;
    private ambient(enabled: boolean) {
      this.stopAmbient?.();
      this.stopAmbient = undefined;
      if (!enabled || !this.running) return;
      const [method, smooth, blur, dim, saturation, fps] = options.map(
        ([name, , , fallback, values]) => {
          const current = this.settings.get(AMBIENT + '.' + name);
          return typeof current === 'number' && values.some((n) => n === current) ? current : fallback;
        },
      );
      this.stopAmbient = startAmbient({ method, smooth, blur, dim, saturation, fps });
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
          changed: () => this.ambient(!!this.settings.get(AMBIENT)),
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
                  ? labels.methods[value]
                  : name === 'fps' && !value
                    ? labels.original
                    : value + unit,
            })),
          },
        });
      }
      this.enable();
    }
    onEnable() {
      if (!preview) migratePreferences(ffz.settings);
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
  Extra.register(ID, { name: NAME, description: labels.description });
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
