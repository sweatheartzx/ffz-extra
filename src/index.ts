import { labels } from './core/labels';
import { ID, LEGACY_ID, ENABLED, HISTORY, BACKGROUND } from './core/shared';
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

function register(FFZ: FFZGlobal, ffz: FFZ) {
  class Extra extends FFZ.utilities.addon.Addon {
    private stopCounter?: () => void;
    constructor(...args: unknown[]) {
      super(...args);
      this.settings.add(ENABLED, {
        default: true,
        ui: {
          path: 'Add-Ons > FFZ Extra >> Twitch',
          title: labels.enable,
          description: labels.enableInfo,
          component: 'setting-check-box',
        },
      });
      for (const [key, title, description] of [
        [HISTORY, labels.record, labels.recordInfo],
        [BACKGROUND, labels.background, labels.backgroundInfo],
      ])
        this.settings.add(key, {
          default: true,
          ui: {
            path: 'Add-Ons > FFZ Extra >> Twitch',
            title,
            description,
            component: 'setting-check-box',
          },
        });
      this.enable();
    }
    onEnable() {
      migratePreferences(ffz.settings);
      this.stopCounter = startCounter(ffz, this.settings);
    }
    onDisable() {
      this.stopCounter?.();
    }
  }
  Extra.register(ID, { name: 'FFZ Extra', description: labels.description });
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
