import { test, expect, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await page.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<html lang="en"><main><strong data-a-target="animated-channel-viewers-count">8300</strong></main></html>',
    }),
  );
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const settingsMap: Record<string, boolean> = {};
    const settings = {
      __profiles: [new Map<string, boolean>()],
      get: (k: string) => settings.__profiles[0].get(k) ?? settingsMap[k],
      add: (k: string, d: { default: boolean }) => {
        settingsMap[k] = d.default;
      },
    };
    let requests = 0;
    w.__twitch_pubsub_events = new EventTarget();
    const client = {
      query: async ({ variables }: { variables: { name: string } }) => {
        const other = variables.name === 'other';
        document.documentElement.dataset.requests = String(++requests);
        return {
          data: {
            channel: { chatters: { count: other ? 0 : 7500 + requests } },
            user: { id: other ? '43' : '42', stream: { id: other ? '6' : '5', viewersCount: 8300 } },
          },
        };
      },
    };
    const ffz = {
      settings,
      addons: {},
      resolve: (key: string) => (key === 'site.apollo' ? { client } : null),
    };
    w.FrankerFaceZ = {
      get: () => ffz,
      utilities: {
        addon: {
          Addon: class {
            settings = settings;
            static register(id: string, info: { name: string; description: string }) {
              document.documentElement.dataset.addon = id;
              document.documentElement.dataset.name = info.name;
              document.documentElement.dataset.description = info.description;
              new this();
            }
            enable() {
              (this as unknown as { onEnable: () => void }).onEnable();
            }
          },
        },
      },
    };
  });
  await page.goto('https://www.twitch.tv/example');
});

async function start(page: Page) {
  await page.addScriptTag({ path: 'dist/ffz-extra.user.js' });
  await page.clock.fastForward(1200);
  await expect(page.locator('#ffz-extra-chatters')).toHaveText('(7,501)');
}

test('registers FFZ Extra and creates a new history database on a clean install', async ({ page }) => {
  await start(page);
  await expect(page.locator('html')).toHaveAttribute('data-addon', 'ffz-extra');
  await expect(page.locator('html')).toHaveAttribute('data-name', 'FFZ Extra');
  await expect(page.locator('html')).toHaveAttribute(
    'data-description',
    'Extra features and tweaks for Twitch.',
  );
  await expect
    .poll(() => page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name)))
    .toEqual(['ffz-extra-history']);
});

test('imports old preferences without overriding existing choices', async ({ page }) => {
  await page.evaluate(() => {
    const profile = window.FrankerFaceZ!.get()!.settings.__profiles![0];
    profile.set('ffz-personal.chatters', false);
    profile.set('ffz-personal.history', false);
    profile.set('ffz-personal.background', false);
    profile.set('ffz-extra.chatters', true);
  });
  await start(page);
  expect(
    await page.evaluate(() => {
      const settings = window.FrankerFaceZ!.get()!.settings;
      return ['chatters', 'history', 'background'].map((key) => settings.get('ffz-extra.' + key));
    }),
  ).toEqual([true, false, false]);
});

test('renders the chart, deduplicates events and rejects another channel', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const time = Date.now() / 1000;
    const send = (channel_id: string) =>
      window.__twitch_pubsub_events!.dispatchEvent(
        new CustomEvent('notification', {
          detail: JSON.stringify({
            type: 'viewcount',
            channel_id,
            viewers: 9312,
            server_time: time,
          }),
        }),
      );
    send('42');
    send('42');
  });
  await page.clock.fastForward(500);
  const badge = page.locator('#ffz-extra-chatters');
  await expect(badge).toHaveText('(7,502)');
  await badge.click();
  await expect(page.locator('canvas')).toHaveAttribute('aria-label', /9,312/);
  await page.keyboard.press('Escape');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.evaluate(() =>
    window.__twitch_pubsub_events!.dispatchEvent(
      new CustomEvent('notification', { detail: { type: 'viewcount', channel_id: '77', viewers: 0 } }),
    ),
  );
  await page.clock.fastForward(31000);
  await expect(badge).toHaveText('(7,502)');
  await page.evaluate(() => history.pushState({}, '', '/other'));
  await page.clock.fastForward(1500);
  await expect(badge).toHaveText('(0)');
});

test('polls after silence, rebinds and stops polling when events resume', async ({ page }) => {
  await start(page);
  const badge = page.locator('#ffz-extra-chatters');
  await page.clock.fastForward(91000);
  await expect(badge).toHaveAttribute('title', /Polling/);
  await page.evaluate(() => {
    window.__twitch_pubsub_events = new EventTarget();
  });
  await page.clock.fastForward(1500);
  await page.evaluate(() =>
    window.__twitch_pubsub_events!.dispatchEvent(
      new CustomEvent('notification', {
        detail: JSON.stringify({ type: 'viewcount', viewers: 8300, server_time: Date.now() / 1000 }),
      }),
    ),
  );
  await page.clock.fastForward(1000);
  await expect(badge).toHaveAttribute('title', /Twitch events/);
  await page.clock.fastForward(31000);
  await expect(badge).toHaveText('(7,503)');
});

test('loads a legacy sample from the same stream on reload', async ({ page }) => {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('ffz-personal-history', 1);
        req.onerror = () => reject(req.error);
        req.onupgradeneeded = () => {
          req.result
            .createObjectStore('samples', { keyPath: ['stream', 'slot'] })
            .createIndex('time', 't');
        };
        req.onsuccess = () => {
          const tx = req.result.transaction('samples', 'readwrite');
          const t = Date.now() - 60000;
          tx.objectStore('samples').put({
            stream: 'example/5',
            t,
            slot: Math.floor(t / 30000),
            viewers: 1200,
            chat: 1000,
          });
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await page.addScriptTag({ path: 'dist/ffz-extra.user.js' });
  await page.clock.fastForward(1500);
  await page.locator('#ffz-extra-chatters').click();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('small')).toBeEmpty();
});

test('refreshes immediately after the browser reconnects', async ({ page, context }) => {
  await start(page);
  const badge = page.locator('#ffz-extra-chatters');
  await context.setOffline(true);
  await expect(badge).toHaveText('(—)');
  await page.clock.fastForward(95000);
  await context.setOffline(false);
  await expect(badge).toHaveText('(7,502)');
});

test('restores Russian labels on a Russian Twitch page', async ({ page }) => {
  await page.goto('https://www.twitch.tv/other');
  await page.evaluate(() => {
    document.documentElement.lang = 'ru';
  });
  await page.addScriptTag({ path: 'dist/ffz-extra.user.js' });
  await expect(page.locator('html')).toHaveAttribute(
    'data-description',
    'Дополнительные функции и настройки для Twitch.',
  );
  await expect(page.locator('#ffz-extra-chatters')).toHaveAttribute('title', /Аккаунтов в чате/);
});

test('retries a failed channel subscription and retires it on normal traffic', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const state = document.documentElement.dataset;
    let attempts = 0,
      stops = 0;
    window.__twitch_pubsub_client = {
      listen({ topic }, handler) {
        state.topic = topic;
        state.attempts = String(++attempts);
        const stop = () => {
          state.stops = String(++stops);
        };
        if (attempts === 2)
          document.addEventListener(
            'backup',
            () =>
              handler(
                JSON.stringify({ type: 'viewcount', viewers: 9100, server_time: Date.now() / 1000 }),
              ),
            { once: true },
          );
        return Object.assign(stop, {
          listenPromise: Promise.resolve({ status: attempts === 1 ? 'error' : 'success' }),
        });
      },
    };
  });
  await page.clock.fastForward(91000);
  await expect(page.locator('html')).toHaveAttribute('data-topic', 'video-playback-by-id.42');
  await expect(page.locator('html')).toHaveAttribute('data-stops', '1');
  await page.clock.fastForward(6000);
  await expect(page.locator('html')).toHaveAttribute('data-attempts', '2');
  await page.evaluate(() => document.dispatchEvent(new Event('backup')));
  await page.clock.fastForward(1500);
  await expect(page.locator('#ffz-extra-chatters')).toHaveAttribute('title', /Twitch events/);
  await page.evaluate(() =>
    window.__twitch_pubsub_events!.dispatchEvent(
      new CustomEvent('notification', {
        detail: { type: 'viewcount', viewers: 9472, server_time: Date.now() / 1000, channel_id: '42' },
      }),
    ),
  );
  await page.clock.fastForward(1000);
  await expect(page.locator('html')).toHaveAttribute('data-stops', '2');
  await expect(page.locator('#ffz-extra-chatters')).toHaveText('(7,504)');
});

test('keeps the chart functional if IndexedDB is unavailable', async ({ page }) => {
  await page.goto('https://www.twitch.tv/example');
  await page.evaluate(
    () =>
      Object.defineProperty(window, 'indexedDB', {
        get() {
          throw new Error('Unavailable');
        },
      }) && true,
  );
  await page.addScriptTag({ path: 'dist/ffz-extra.user.js' });
  await page.locator('#ffz-extra-chatters').click();
  await expect(page.locator('small')).toContainText('Storage unavailable');
  await expect(page.locator('canvas')).toBeVisible();
});
