import { test, expect, type Page } from '@playwright/test';

async function mockTwitch(page: Page) {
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
    const definitions: Record<string, any> = {};
    w.testDefinitions = definitions;
    const settings = {
      ui_structures: new Map<string, any>(),
      __profiles: [new Map<string, boolean>()],
      get: (k: string) => settings.__profiles[0].get(k) ?? settingsMap[k],
      add: (k: string, d: { default: boolean }) => {
        const token = (d as any).ui.path_tokens[1];
        if (typeof token === 'object')
          token.header_links = [
            { navigate: ['add_ons.changelog.' + document.documentElement.dataset.addon] },
          ];
        definitions[k] = d;
        settingsMap[k] = d.default;
      },
    };
    let requests = 0;
    w.__twitch_pubsub_events = new EventTarget();
    const client = {
      query: async ({ variables }: { variables: { name: string } }) => {
        const other = variables.name === 'other';
        document.documentElement.dataset.requests = String(++requests);
        const status = document.documentElement.dataset.status;
        if (status === 'offline' || status === 'partial')
          return {
            data: { channel: { chatters: { count: 0 } }, user: { id: '42', stream: null } },
            errors: status === 'partial' ? [{ message: 'temporarily unavailable' }] : undefined,
          };
        return {
          data: {
            channel: { chatters: { count: other ? 0 : 7500 + requests } },
            user: {
              id: other ? '43' : '42',
              stream: {
                id: other ? '6' : document.documentElement.dataset.stream || '5',
                viewersCount: 8300,
              },
            },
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
            static register(
              id: string,
              info: { name: string; description: string; version: string },
              version: string,
            ) {
              const ui = {
                component: 'changelog',
                addon: { id },
                path: 'Add-Ons > Changelog > ' + info.name,
              };
              settings.ui_structures.set('addon-changelog.' + id, { ui });
              settings.ui_structures.set('addon-changelog.other', {
                ui: { component: 'changelog', addon: { id: 'other' } },
              });
              settings.ui_structures.set('addon-changelog', { ui: { component: 'changelog' } });
              document.documentElement.dataset.version = version;
              document.documentElement.dataset.infoVersion = info.version;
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
}
test.beforeEach(async ({ page }) => mockTwitch(page));

async function start(page: Page) {
  await page.addScriptTag({ path: 'dist/ffz-extra.user.js' });
  await page.clock.fastForward(1200);
  await expect(page.locator('#ffz-extra-chatters')).toHaveText('(7,501)');
}

test('registers FFZ Extra and creates a new history database on a clean install', async ({
  page,
}) => {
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
      new CustomEvent('notification', {
        detail: { type: 'viewcount', channel_id: '77', viewers: 0 },
      }),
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
        detail: JSON.stringify({
          type: 'viewcount',
          viewers: 8300,
          server_time: Date.now() / 1000,
        }),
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
                JSON.stringify({
                  type: 'viewcount',
                  viewers: 9100,
                  server_time: Date.now() / 1000,
                }),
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
        detail: {
          type: 'viewcount',
          viewers: 9472,
          server_time: Date.now() / 1000,
          channel_id: '42',
        },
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

test('exports numeric stream samples and clears only after confirmation', async ({ page }) => {
  await start(page);
  await page.locator('#ffz-extra-chatters').click();
  await page.getByRole('button', { name: 'History options' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Export stream CSV').click(),
  ]);
  const data = await (await download.createReadStream()).toArray();
  expect(data.join('')).toMatch(/^time_utc,viewers,chat\r\n.+Z,8300,7501\r\n$/);
  const count = () =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const req = indexedDB.open('ffz-extra-history');
        req.onsuccess = () => resolve(req.result);
      });
      const req = db.transaction('samples').objectStore('samples').count();
      return new Promise<number>((resolve) => {
        req.onsuccess = () => {
          db.close();
          resolve(req.result);
        };
      });
    });
  await expect.poll(count).toBe(1);
  page.once('dialog', (d) => d.dismiss());
  await page.getByText('Clear all history').click();
  expect(await count()).toBe(1);
  page.once('dialog', (d) => d.accept());
  await page.getByText('Clear all history').click();
  await expect.poll(count).toBe(0);
  await expect(page.locator('small')).toContainText('History cleared');
  await page.evaluate(() =>
    window.__twitch_pubsub_events!.dispatchEvent(
      new CustomEvent('notification', {
        detail: {
          type: 'viewcount',
          channel_id: '42',
          viewers: 8888,
          server_time: Date.now() / 1000,
        },
      }),
    ),
  );
  await page.clock.fastForward(500);
  await expect.poll(count).toBe(1);
  await expect(page.locator('canvas')).toHaveAttribute('aria-label', /8,888/);
});

test('syncs clear actions across tabs without a retention setting', async ({ page, context }) => {
  await start(page);
  const second = await context.newPage();
  await second.route('**/*', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<html></html>' }),
  );
  await second.goto(page.url());
  await page.locator('#ffz-extra-chatters').click();
  await page.getByRole('button', { name: 'History options' }).click();
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await second.evaluate(() => localStorage.setItem('ffz-extra.clearedAt', String(Date.now())));
  await expect(page.locator('small')).toContainText('History cleared');
});

test('ignores reserved routes, reattaches the badge and avoids per-second DOM scans', async ({
  page,
}) => {
  await page.evaluate(() => {
    history.pushState({}, '', '/drops');
    let n = 0;
    const original = document.querySelector.bind(document);
    document.querySelector = ((selector: string) => {
      if (selector.startsWith('main [data-a-target="animated-channel-viewers-count"]'))
        document.documentElement.dataset.scans = String(++n);
      return original(selector);
    }) as typeof document.querySelector;
  });
  await page.addScriptTag({ path: 'dist/ffz-extra.user.js' });
  await page.clock.runFor(10500);
  await expect(page.locator('html')).not.toHaveAttribute('data-requests', /.+/);
  await page.evaluate(() => history.pushState({}, '', '/example'));
  const badge = page.locator('#ffz-extra-chatters');
  await expect(badge).toHaveText('(7,501)');
  await badge.evaluate((e) => e.remove());
  await expect(badge).toHaveText('(7,501)');
  await page.evaluate(
    () => (document.documentElement.dataset.before = document.documentElement.dataset.scans),
  );
  await page.clock.runFor(30000);
  const scans = await page.evaluate(
    () =>
      Number(document.documentElement.dataset.scans) -
      Number(document.documentElement.dataset.before),
  );
  expect(scans).toBeLessThanOrEqual(14);
  await expect(page.locator('html')).toHaveAttribute('data-requests', '1');
  await page.evaluate(() => history.pushState({}, '', '/inventory'));
  await expect(badge).toHaveCount(0);
});

test('reports long outages without guessing their cause and recovers', async ({ page }) => {
  await page.evaluate(() => {
    const ffz = window.FrankerFaceZ!.get()!;
    const real = ffz.resolve;
    ffz.resolve = ((key: string) =>
      document.documentElement.dataset.restore ? real(key) : null) as typeof real;
  });
  await page.addScriptTag({ path: 'dist/ffz-extra.user.js' });
  const badge = page.locator('#ffz-extra-chatters');
  await page.clock.fastForward(91000);
  await expect(badge).toHaveAttribute('title', /Check for updates/);
  await page.evaluate(() => (document.documentElement.dataset.restore = '1'));
  await page.clock.fastForward(5100);
  await expect(badge).toHaveText('(7,501)');
  await expect(badge).not.toHaveAttribute('title', /Check for updates/);
});

test('isolates the preview from existing user data and disables preview updates', async ({
  page,
}) => {
  await page.evaluate(async () => {
    localStorage.setItem('ffz-extra.retentionDays', '1');
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('ffz-personal-history', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('samples').put('untouched', 1);
      req.onsuccess = () => {
        req.result.close();
        resolve();
      };
      req.onerror = () => reject(req.error);
    });
  });
  const element = await page.addScriptTag({ path: 'preview/ffz-extra-preview.user.js' });
  expect(await element.textContent()).toContain('@downloadURL  none');
  await page.clock.fastForward(1500);
  await page.locator('#ffz-extra-preview-chatters').click();
  await page.getByRole('button', { name: 'History options' }).click();
  await expect(page.getByRole('combobox')).toHaveCount(0);
  page.once('dialog', (d) => d.accept());
  await page.getByText('Clear all history').click();
  await expect(page.locator('small')).toContainText('History cleared');
  expect(
    await page.evaluate(async () => {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open('ffz-personal-history');
        req.onsuccess = () => {
          const read = req.result.transaction('samples').objectStore('samples').get(1);
          read.onsuccess = () => resolve(read.result);
          read.onerror = () => reject(read.error);
        };
      });
    }),
  ).toEqual('untouched');
});

async function streams(page: Page) {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const req = indexedDB.open('ffz-extra-history');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const rows = db.transaction('samples').objectStore('samples').getAll();
          rows.onsuccess = () => {
            db.close();
            resolve(rows.result.map((p) => p.stream));
          };
          rows.onerror = () => reject(rows.error);
        };
      }),
  );
}

test('migrates old sessions, keeps a long broadcast and replaces only the channel that restarts', async ({
  page,
}) => {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        localStorage.setItem('ffz-extra.retentionDays', '1');
        const req = indexedDB.open('ffz-extra-history', 1);
        req.onupgradeneeded = () =>
          req.result
            .createObjectStore('samples', { keyPath: ['stream', 'slot'] })
            .createIndex('time', 't');
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('samples', 'readwrite');
          for (const [stream, days] of [
            ['example/4', 7],
            ['example/5', 5],
            ['example/5', 2],
            ['other/3', 4],
            ['other/6', 1],
          ] as const) {
            const t = Date.now() - days * 86400000;
            tx.objectStore('samples').put({
              stream,
              t,
              slot: Math.floor(t / 30000),
              viewers: 5,
              chat: 7,
            });
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
  );
  await start(page);
  await expect
    .poll(() => streams(page))
    .toEqual(['example/5', 'example/5', 'example/5', 'other/6']);
  expect(await page.evaluate(() => localStorage.getItem('ffz-extra.retentionDays'))).toBeNull();
  await page.reload();
  await page.evaluate(() => (document.documentElement.dataset.stream = '123'));
  await start(page);
  await expect.poll(() => streams(page)).toEqual(['example/123', 'other/6']);
});

test('a missing counter or a partial response never clears samples, a confirmed offline response does', async ({
  page,
}) => {
  await start(page);
  await expect.poll(() => streams(page)).toEqual(['example/5']);
  await page.evaluate(() => {
    document.documentElement.dataset.status = 'partial';
    document.querySelector('strong')!.remove();
  });
  await page.clock.fastForward(6500);
  await expect(page.locator('html')).toHaveAttribute('data-requests', '2');
  expect(await streams(page)).toEqual(['example/5']);
  await page.reload();
  await page.evaluate(() => {
    document.documentElement.dataset.status = 'offline';
    document.querySelector('strong')!.remove();
  });
  await page.addScriptTag({ path: 'dist/ffz-extra.user.js' });
  await expect.poll(() => streams(page)).toEqual([]);
});

test('an offline response clears a visible chart while a failed query keeps it', async ({
  page,
}) => {
  await start(page);
  await page.locator('#ffz-extra-chatters').click();
  await expect(page.locator('canvas')).toBeVisible();
  for (const status of ['partial', 'offline']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.status = value;
      window.__twitch_pubsub_events!.dispatchEvent(
        new CustomEvent('notification', {
          detail: {
            type: 'viewcount',
            channel_id: '42',
            viewers: 0,
            server_time: Date.now() / 1000,
          },
        }),
      );
    }, status);
    await page.clock.fastForward(4000);
    await expect.poll(() => streams(page)).toEqual(status === 'partial' ? ['example/5'] : []);
    if (status === 'partial') await expect(page.locator('canvas')).toBeVisible();
    else await expect(page.locator('canvas')).toBeHidden();
  }
});

test('recording can continue independently of the chat count display', async ({ page }) => {
  await page.evaluate(() =>
    window.FrankerFaceZ!.get()!.settings.__profiles![0].set('ffz-extra.chatters', false),
  );
  await page.addScriptTag({ path: 'dist/ffz-extra.user.js' });
  await expect(page.locator('#ffz-extra-chatters')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-requests', '1');
  await expect.poll(() => streams(page)).toEqual(['example/5']);
});

test('keeps history tools only in the chart and uses the dark Twitch panel color', async ({
  page,
}) => {
  await page.evaluate(() =>
    document.documentElement.style.setProperty('--color-background-alt', '#252529'),
  );
  await start(page);
  const groups = await page.evaluate(() => {
    const defs = (window as any).testDefinitions;
    return Object.values(defs).map((d: any) => (d.ui.extra ? 'extra' : d.ui.path_tokens[2].key));
  });
  expect(groups).toEqual([
    'statistics',
    'statistics',
    'statistics',
    'ambient',
    'ambient',
    'ambient',
    'ambient',
    'ambient',
    'ambient',
    'ambient',
    'ambient',
  ]);
  await page.locator('#ffz-extra-chatters').click();
  await expect(page.locator('section small')).toBeEmpty();
  await expect(page.locator('section')).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await page.getByRole('button', { name: 'History options' }).click();
  await expect(page.locator('section select')).toHaveCount(0);
  await expect(page.getByText('Export stream CSV')).toBeEnabled();
});

test('ships the selected defaults and leaves every FFZ control independently editable', async ({
  page,
}) => {
  await start(page);
  const settings = await page.evaluate(() => {
    const defs = (window as any).testDefinitions;
    return Object.entries(defs).map(([k, d]: [string, any]) => [
      k.replace('ffz-extra.', ''),
      d.default,
      d.ui.component,
      d.requires ?? null,
      d.process ?? null,
    ]);
  });
  const flag = 'setting-check-box',
    select = 'setting-select-box';
  expect(settings).toEqual([
    ['chatters', true, flag, null, null],
    ['history', true, flag, null, null],
    ['background', true, flag, null, null],
    ['ambient', true, flag, null, null],
    ['ambient.method', 3, select, null, null],
    ['ambient.smooth', 70, select, null, null],
    ['ambient.blur', 24, select, null, null],
    ['ambient.dim', 40, select, null, null],
    ['ambient.saturation', 90, select, null, null],
    ['ambient.fps', 15, select, null, null],
    ['ambient.falloff', 60, select, null, null],
  ]);
});

test('updates retired ambient preferences while keeping valid saved choices', async ({ page }) => {
  await page.evaluate(() => {
    const { __profiles } = window.FrankerFaceZ!.get()!.settings;
    const savedMethod = new Map<string, number>([['ffz-extra.ambient.method', 1]]);
    __profiles!.push(savedMethod);
    __profiles![0].set('ffz-extra.ambient.method', 2);
    __profiles![0].set('ffz-extra.ambient.falloff', 70);
    __profiles![0].set('ffz-extra.ambient.blur', 48);
  });
  await start(page);
  const profiles = await page.evaluate(
    () => window.FrankerFaceZ!.get()!.settings.__profiles!.map(
      (profile) => ['method', 'falloff', 'blur'].map((key) => profile.get('ffz-extra.ambient.' + key)),
    ),
  );
  expect(profiles).toEqual([[3, 75, 48], [1, undefined, undefined]]);
});

test('turning history off keeps the current count and disables the chart and database', async ({
  page,
}) => {
  await page.evaluate(() =>
    window.FrankerFaceZ!.get()!.settings.__profiles![0].set('ffz-extra.history', false),
  );
  await start(page);
  await page.locator('#ffz-extra-chatters').click();
  await expect(page.locator('#ffz-extra-history')).toHaveCount(0);
  await page.evaluate(() =>
    window.__twitch_pubsub_events!.dispatchEvent(
      new CustomEvent('notification', { detail: { type: 'viewcount', viewers: 8300 } }),
    ),
  );
  await page.clock.fastForward(1000);
  await expect(page.locator('#ffz-extra-chatters')).toHaveText('(7,502)');
  expect(await page.evaluate(() => indexedDB.databases())).toEqual([]);
});

test('pauses hidden sampling when background history is off and resumes on return', async ({
  page,
}) => {
  await page.evaluate(() =>
    window.FrankerFaceZ!.get()!.settings.__profiles![0].set('ffz-extra.background', false),
  );
  await start(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.__twitch_pubsub_events!.dispatchEvent(
      new CustomEvent('notification', { detail: { type: 'viewcount', viewers: 8300 } }),
    );
  });
  await page.clock.fastForward(100000);
  await expect(page.locator('html')).toHaveAttribute('data-requests', '1');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('#ffz-extra-chatters')).toHaveText('(7,502)');
});

test('closing the tab and returning a day later restores the same stream, a new stream starts fresh', async ({
  page: original,
  context,
}) => {
  await start(original);
  await expect.poll(() => streams(original)).toEqual(['example/5']);
  await original.close();
  const page = await context.newPage();
  await mockTwitch(page);
  await page.clock.fastForward(86400000);
  await start(page);
  const rows = async () => {
    await page.locator('#ffz-extra-chatters').click();
    await page.getByRole('button', { name: 'History options' }).click();
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Export stream CSV').click(),
    ]);
    const contents = (await (await file.createReadStream()).toArray()).join('');
    return contents.trim().split('\r\n').length - 1;
  };
  expect(await rows()).toBe(2);
  await page.reload();
  await page.evaluate(() => (document.documentElement.dataset.stream = '99'));
  await start(page);
  expect(await rows()).toBe(1);
});

test('compresses a long pause and shows its duration and the real samples on both sides', async ({
  page,
}) => {
  const time = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const req = indexedDB.open('ffz-extra-history', 1);
        req.onupgradeneeded = () =>
          req.result
            .createObjectStore('samples', { keyPath: ['stream', 'slot'] })
            .createIndex('time', 't');
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('samples', 'readwrite');
          const now = Date.now();
          for (const [age, viewers] of [
            [690, 900],
            [660, 920],
            [60, 1100],
            [30, 1120],
          ]) {
            const t = now - age * 1000;
            tx.objectStore('samples').put({
              stream: 'example/5',
              slot: Math.floor(t / 30000),
              t,
              viewers,
              chat: 760,
            });
          }
          tx.oncomplete = () => {
            db.close();
            resolve(
              new Date(now - 60000).toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23',
              }),
            );
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await start(page);
  await page.locator('#ffz-extra-chatters').click();
  const chart = page.locator('canvas');
  const box = (await chart.boundingBox())!;
  const center = 48 + (box.width - 54 - 18) / 3 + 9;
  const move = async (x: number) => {
    await page.mouse.move(box.x + x, box.y + 70);
    await page.clock.fastForward(50);
  };
  await move(center);
  await expect(page.locator('time')).toHaveText('Gap 00:10:00');
  await expect(page.locator('nav b')).toHaveText(['—', '—']);
  await move(center - 10);
  await expect(page.locator('nav b').first()).toHaveText('920');
  await move(center + 10);
  await expect(page.locator('nav b').first()).toHaveText('1,100');
  await expect(page.locator('time')).toHaveText(time);
});

test('refreshes an open chart as soon as a background tab returns', async ({ page }) => {
  await start(page);
  await page.locator('#ffz-extra-chatters').click();
  const chart = page.locator('section canvas');
  await expect(chart).toHaveAttribute('aria-label', /7,501/);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.__twitch_pubsub_events!.dispatchEvent(
      new CustomEvent('notification', {
        detail: {
          type: 'viewcount',
          channel_id: '42',
          viewers: 9312,
          server_time: Date.now() / 1000,
        },
      }),
    );
  });
  await page.clock.fastForward(1000);
  await expect(page.locator('html')).toHaveAttribute('data-requests', '2');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('#ffz-extra-chatters')).toHaveText('(7,502)');
  expect(await chart.getAttribute('aria-label')).toContain('7,502');
  await expect(page.locator('html')).toHaveAttribute('data-requests', '2');
});

for (const preview of [false, true]) {
  test(
    'removes only the external add-on changelog for ' +
      (preview ? 'Russian preview' : 'English stable'),
    async ({ page }) => {
      const id = preview ? 'ffz-extra-preview' : 'ffz-extra';
      if (preview) await page.evaluate(() => (document.documentElement.lang = 'ru-RU'));
      const script = await page.addScriptTag({
        path: (preview ? 'preview/' : 'dist/') + id + '.user.js',
      });
      const version = (await script.textContent())!.match(/@version\s+(\S+)/)![1];
      const result = await page.evaluate((id) => {
        const items = window.FrankerFaceZ!.get()!.settings.ui_structures!;
        const own = items.has('addon-changelog.' + id);
        const defs = (window as any).testDefinitions;
        const group = defs[id + '.ambient'].ui;
        return {
          own,
          general: items.has('addon-changelog'),
          headers: Object.values(defs).map((d: any) => d.ui.path_tokens[1].header_links ?? null),
          other: items.get('addon-changelog.other')!.ui!,
          size: items.size,
          group: group.path_tokens[2].title,
          toggle: group.title,
          methods: defs[id + '.ambient.method'].ui.data,
          blur: defs[id + '.ambient.blur'].ui.description,
          falloff: defs[id + '.ambient.falloff'].ui,
        };
      }, id);
      await expect(page.locator('html')).toHaveAttribute('data-version', version);
      await expect(page.locator('html')).toHaveAttribute('data-info-version', version);
      expect(result.size).toBe(2);
      expect(result.own).toBe(false);
      expect(result.general).toBe(true);
      expect(result.headers).toEqual(Array(11).fill(null));
      const content = await script.textContent();
      expect(content).not.toContain('## 0.4.1');
      expect(content).not.toContain('Журнал изменений');
      expect(result.other).toEqual({ component: 'changelog', addon: { id: 'other' } });
      expect(result.group).toBe(preview ? 'Фоновая подсветка' : 'Ambient lighting');
      expect(result.toggle).toBe(
        preview ? 'Включить фоновую подсветку' : 'Enable ambient lighting',
      );
      expect(result.blur).toContain(preview ? 'контуры' : 'details');
      expect(result.methods.map(({ value }: { value: number }) => value)).toEqual([0, 1, 3]);
      expect(result.methods[2].title).toBe(preview ? 'Рассеянное свечение' : 'Diffused glow');
      expect(result.falloff.title).toBe(preview ? 'Затухание свечения' : 'Glow falloff');
      expect(result.falloff.data.map(({ value }: { value: number }) => value)).toEqual(
        [0, 15, 30, 45, 60, 75, 90, 100],
      );
    },
  );
}
