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
    const settingsMap: Record<string, boolean | number> = {};
    const definitions: Record<string, any> = {};
    w.testDefinitions = definitions;
    const settings = {
      ui_structures: new Map<string, any>(),
      __profiles: [new Map<string, boolean | number>()],
      get: (k: string) => settings.__profiles[0].get(k) ?? settingsMap[k],
      add: (k: string, d: { default: boolean | number }) => {
        const token = (d as any).ui.path_tokens[1];
        if (typeof token === 'object')
          token.header_links = [
            { navigate: ['add_ons.changelog.' + document.documentElement.dataset.addon] },
          ];
        definitions[k] = d;
        settingsMap[k] = d.default;
      },
    };
    const handlers = new Set<(...args: any[]) => void>();
    const chatContext = new Map<string, unknown>([
      ['context.channel', 'example'], ['context.channelID', '42'], ['context.moderator', false],
    ]);
    const chatContextEvents = new Map<string, Set<() => void>>();
    const context = {
      get: (key: string) => chatContext.get(key),
      set(key: string, value: unknown) {
        chatContext.set(key, value);
        chatContextEvents.get('changed:' + key)?.forEach(listener => listener());
      },
      on(event: string, listener: () => void) {
        if (!chatContextEvents.has(event)) chatContextEvents.set(event, new Set());
        chatContextEvents.get(event)!.add(listener);
      },
      off(event: string, listener: () => void) {
        chatContextEvents.get(event)?.delete(listener);
      },
    };
    const linkResponses = new Map<string, unknown>();
    const chatLinks = {
      context,
      lastRefresh: false,
      updates: 0,
      get_link_info(url: string, noPromises: boolean, refresh: boolean) {
        this.lastRefresh = refresh;
        const data = linkResponses.get(url) ?? null;
        return noPromises ? data : Promise.resolve(data);
      },
      pluckRichContent(tokens: { url: string }[]) {
        const url = tokens[0]?.url;
        if (!url) return;
        return {
          url,
          card_tooltip: true,
          async getData(refresh: boolean) {
            return {
              ...(await chatLinks.get_link_info(url, false, refresh) as object),
              allow_media: context.get('tooltip.link-images'),
              allow_unsafe: context.get('tooltip.link-nsfw-images'),
            };
          },
        };
      },
      emit(event: string) {
        if (event === ':update-link-resolver') this.updates++;
      },
    };
    w.testLinks = { chatLinks, linkResponses, settings };
    const notices: any[] = [];
    const cards: string[] = [];
    const viewer = { id: 'viewer' };
    const chat = {
      mod_types: { Ban: 1, Timeout: 2, Delete: 3 },
      addNotice(room: string, notice: any) {
        notices.push({ room, notice });
        const area = document.getElementById('test-notices') ?? document.createElement('section');
        area.id = 'test-notices';
        const element = (tag: string, props: Record<string, any>, ...children: (Node | string | null)[]) => {
          const node = document.createElement(tag);
          for (const [key, value] of Object.entries(props)) {
            if (key === 'onClick') node.addEventListener('click', value);
            else if (key === 'style') Object.assign(node.style, value);
            else if (key === 'className') node.className = value;
            else node.setAttribute(key, value);
          }
          node.append(...children.filter((child): child is Node | string => child != null));
          return node;
        };
        area.append(element('div', { className: 'ffz-notice-line user-notice-line' },
          element('div', { className: 'tw-c-text-alt-2' }, notice.renderer(null, {
          props: { onUsernameClick: () => {} },
          ffz_user_click_handler(event: MouseEvent) {
            cards.push(JSON.parse((event.currentTarget as HTMLElement).dataset.user!).login);
          },
        }, element))));
        document.body.append(area);
        return true;
      },
    };
    w.testModeration = {
      context, notices, cards, viewer, handlers,
      emit: (...args: any[]) => { for (const handler of handlers) handler(...args); },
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
      resolve: (key: string) => {
        if (key === 'site.apollo') return { client };
        if (key === 'site.chat') return chat;
        if (key === 'chat') return chatLinks;
        if (key === 'site') return { getUser: () => viewer };
        return null;
      },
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
              w.testAddon = new this();
            }
            enable() {
              (this as unknown as { onEnable: () => void }).onEnable();
            }
            on(event: string, fn: (...args: any[]) => void) {
              if (event === 'chat:mod-user') handlers.add(fn);
            }
            off(event: string, fn: (...args: any[]) => void) {
              if (event === 'chat:mod-user') handlers.delete(fn);
            }
          },
        },
      },
    };
  });
  await page.goto('https://www.twitch.tv/example');
}
test.beforeEach(async ({ page }) => mockTwitch(page));

test('Preview switches FFZ link images to wsrv.nl on demand', { tag: '@preview' }, async ({ page }) => {
  await page.addScriptTag({ path: 'preview/ffz-extra-preview.user.js' });
  const result = await page.evaluate(async () => {
    const w = window as any;
    const { chatLinks, linkResponses, settings } = w.testLinks;
    const key = 'ffz-extra-preview.image-proxy';
    const url = 'https://ibb.co/example';
    const source = 'https://i.ibb.co/example/preview.gif?download=1&quality=2';
    const image = {
      type: 'image', url: 'https://catbag.frankerfacez.com/images/100x48,fit,sexample=/' + source, sfw: false,
    };
    const header = { type: 'header', title: 'ImgBB', image: { type: 'ref', name: 'thumbnail' } };
    const data = { short: header, full: [{ type: 'gallery', items: [image] }], fragments: { thumbnail: image } };
    linkResponses.set(url, data);
    const defaultUsesFFZ = chatLinks.get_link_info(url, true) === data;

    settings.__profiles[0].set(key, true);
    w.testDefinitions[key].changed();
    const preview = await chatLinks.get_link_info(url, false, true);
    const proxy = new URL(preview.fragments.thumbnail.url);
    const animated = Object.fromEntries(proxy.searchParams);
    const refreshWasForwarded = chatLinks.lastRefresh === true;
    const cached = chatLinks.get_link_info(url, true);

    linkResponses.set(url, { ...data, unsafe: true });
    const flaggedURL = chatLinks.get_link_info(url, true).fragments.thumbnail.url;
    linkResponses.set(url, { ...data, fragments: { thumbnail: { ...image, url: source } } });
    const directURL = chatLinks.get_link_info(url, true).fragments.thumbnail.url;
    linkResponses.set(url, data);

    const tubbo = 'https://tubbo.lol/26a4d.png';
    linkResponses.set(tubbo, {
      status: 200, unsafe: false, urls: [{ url: tubbo, resolver: 'Metadata', unsafe: false }],
      short: { type: 'header', title: [{ type: 'i18n', key: 'unknown-type' }], subtitle: '-1 B' },
    });
    const tubboData = chatLinks.get_link_info(tubbo, true);
    const tubboPreview = tubboData.short;
    const tubboProxy = new URL(tubboPreview.content.image.url);
    const unavailable = 'https://ibb.co/missing';
    linkResponses.set(unavailable, { status: 404 });
    const missing = await chatLinks.get_link_info(unavailable, false);

    settings.__profiles[0].set(key, false);
    w.testDefinitions[key].changed();
    const disabledUsesFFZ = chatLinks.get_link_info(url, true) === data;
    settings.__profiles[0].set(key, true);
    w.testAddon.onDisable();
    const stoppedUsesFFZ = chatLinks.get_link_info(url, true) === data;
    return {
      original: image.url, source, defaultUsesFFZ, disabledUsesFFZ, stoppedUsesFFZ,
      urls: [cached.fragments.thumbnail.url, preview.full[0].items[0].url, proxy.href],
      title: preview.short.title, ref: preview.short.image, sfw: preview.fragments.thumbnail.sfw,
      flaggedURL, directURL, host: proxy.host, animated, missing, updates: chatLinks.updates,
      tubbo: { url: tubboProxy.searchParams.get('url'), host: tubboProxy.host, nsfw: tubboPreview.nsfw,
        media: tubboPreview.media, alternative: tubboPreview.alternative, gallery: tubboData.full[1].content },
      refreshWasForwarded,
    };
  });
  expect(result).toMatchObject({
    defaultUsesFFZ: true, disabledUsesFFZ: true, stoppedUsesFFZ: true, refreshWasForwarded: true,
    title: 'ImgBB', ref: { type: 'ref', name: 'thumbnail' }, sfw: false, host: 'wsrv.nl', updates: 3,
    flaggedURL: result.original, directURL: result.source, missing: { status: 404 },
    animated: { url: result.source, w: '100', h: '48', n: '-1', output: 'webp' },
    tubbo: { url: 'https://tubbo.lol/26a4d.png', host: 'wsrv.nl', nsfw: true, media: true,
      alternative: { type: 'header', title: '26a4d.png' },
      gallery: { type: 'gallery', items: [{ type: 'image', sfw: false }] } },
  });
  expect(new Set(result.urls).size).toBe(1);
});

test('keeps compact FFZ cards and enlarges media in their hover tooltips', { tag: '@preview' }, async ({ page }) => {
  await page.addStyleTag({ content: `
    .ffz-rich-tip { width: 340px; max-width: 340px; }
    .ffz--chat-card img { width: 56px; height: 48px; }
  ` });
  await page.addScriptTag({ path: 'preview/ffz-extra-preview.user.js' });
  await page.evaluate(async () => {
    const w = window as any;
    const { chatLinks, linkResponses } = w.testLinks;
    const url = 'https://photos.example/item';
    const image = { type: 'image', url: 'https://cdn.example/photo.jpg' };
    const short = { type: 'header', title: 'Gallery title', subtitle: 'Gallery description', image };
    linkResponses.set(url, { short, full: [{ type: 'gallery', items: [image] }], accent: '#FFFFFF' });
    const card = await chatLinks.pluckRichContent([{ url }]).getData();
    const source = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"/>');
    const inline = document.createElement('div');
    inline.className = 'ffz--chat-card';
    const link = document.createElement('a');
    link.href = url;
    link.textContent = `${card.short.title} ${card.short.subtitle}`;
    const thumbnail = document.createElement('img');
    thumbnail.src = source;
    inline.append(link, thumbnail);
    document.body.append(inline);
    link.addEventListener('mouseenter', () => {
      const popup = document.createElement('div');
      popup.className = 'ffz-rich-tip';
      popup.innerHTML = '<div class="ffz--rich-gallery" data-items="1"><div class="ffz--gallery-column" data-items="1"></div></div>';
      const zoom = document.createElement('img');
      zoom.src = source;
      popup.querySelector('.ffz--gallery-column')!.append(zoom);
      document.body.append(popup);
    }, { once: true });
    const textTip = document.createElement('div');
    textTip.className = 'ffz-rich-tip';
    textTip.id = 'text-tip';
    textTip.textContent = 'Text-only preview';
    document.body.append(textTip);
  });

  const card = page.locator('.ffz--chat-card');
  await expect(card).toContainText('Gallery title Gallery description');
  await expect(card.locator('img')).toHaveCSS('width', '56px');
  await card.getByRole('link').hover();
  const tooltip = page.locator('.ffz-rich-tip').filter({ has: page.locator('img') });
  await expect(tooltip).toHaveCSS('width', '400px');
  await expect(tooltip.locator('img')).toHaveCSS('height', '420px');
  await expect(card.locator('img')).toHaveCSS('width', '56px');
  await expect(page.locator('#text-tip')).toHaveCSS('width', '340px');
  await page.setViewportSize({ width: 300, height: 500 });
  await expect(tooltip).toHaveCSS('width', '276px');
  await expect(tooltip.locator('img')).toHaveCSS('height', '300px');
  await page.evaluate(() => (window as any).testAddon.onDisable());
  await expect(page.locator('#ffz-extra-preview-link-image-tooltips')).toHaveCount(0);
});

test('Preview renders local moderation notices and opens the targeted user card', { tag: '@preview' }, async ({ page }) => {
  await page.addScriptTag({ path: 'preview/ffz-extra-preview.user.js' });
  await page.addStyleTag({ content: `
    .ffz-notice-line { border-left: 4px solid #ffbf00 !important; }
    .chatter-name:hover { text-decoration: underline; }
  ` });
  await page.evaluate(() => {
    const subscription = document.createElement('div');
    subscription.id = 'test-subscription';
    subscription.className = 'ffz-notice-line user-notice-line';
    subscription.textContent = 'Subscribed with Prime';
    document.body.append(subscription);
  });
  const notices = page.locator('#test-notices');
  await page.evaluate(() => {
    const w = window as any;
    const mod = w.testModeration;
    const prefs = w.FrankerFaceZ.get().settings.__profiles[0];
    // A saved choice from an old preview must have no effect.
    prefs.set('ffz-extra-preview.moderation.style', 2);
    const emit = (action: number, user: string, target: string | null, event: any) =>
      mod.emit(action, user, target, { channel: '#example', ...event });
    emit(1, 'pixel_fox', null, { id: 'ban' });
    emit(2, 'mango_42', null, { duration: 600, id: 'timeout' });
    emit(3, 'alex', 'disabled', {});
    prefs.set('ffz-extra-preview.moderation.delete', true);
    emit(3, 'alex', 'removed', { body: 'hidden text' });
    emit(3, 'alex', 'removed', {});
    emit(3, 'alex', 'another', {});
    prefs.set('ffz-extra-preview.moderation.delete', false);
  });
  await expect(notices.locator('button')).toHaveCount(4);
  for (const row of await notices.locator('.ffz-notice-line').all()) {
    await expect(row).toHaveCSS('border-left-width', '0px');
    const notice = row.locator('.ffz-extra-moderation-notice');
    await expect(notice).toHaveCSS('border-inline-start-width', '0px');
    await expect(notice).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
  const [ban, timeout, deletion] = await notices.locator('button').all();
  await expect(ban).toHaveCSS('font-weight', '700');
  await expect(ban).toHaveCSS('text-decoration-line', 'none');
  await ban.hover();
  await expect(ban).toHaveCSS('text-decoration-line', 'underline');
  await ban.click();
  await timeout.press('Enter');
  await deletion.press('Space');
  await expect(page.locator('#test-subscription')).toHaveCSS('border-left-width', '4px');
  expect(await page.evaluate(() => (window as any).testDefinitions['ffz-extra-preview.moderation.style'])).toBeUndefined();
  await expect(notices).toContainText('mango_42 was timed out for 10 min');
  await expect(notices).not.toContainText('hidden text');
  const cards = await page.evaluate(() => (window as any).testModeration.cards);
  expect(cards).toEqual(['pixel_fox', 'mango_42', 'alex']);
});

test('moderation notices follow active room, role, chat processing and addon lifecycle', { tag: '@preview' }, async ({ page }) => {
  await page.addScriptTag({ path: 'preview/ffz-extra-preview.user.js' });
  const results = await page.evaluate(() => {
    const w = window as any;
    const mod = w.testModeration;
    const set = (key: string, value: unknown) => mod.context.set(key, value);
    const ban = (room: string, id: string) => mod.emit(1, 'fox', null, { channel: room, id });
    ban('#example', 'first');
    set('context.moderator', true);
    ban('#example', 'mod');
    set('context.moderator', false);
    mod.viewer.id = '42';
    ban('#example', 'owner');
    mod.viewer.id = 'viewer';
    set('chat.disable-handling', true);
    ban('#example', 'external');
    set('chat.disable-handling', false);
    set('context.channel', 'other');
    set('context.channelID', '43');
    ban('#example', 'late');
    mod.emit(1, '', null, { channel: '#other', id: 'clear' });
    ban('#other', 'new');
    w.testAddon.onDisable();
    ban('#other', 'disabled');
    w.testAddon.onEnable();
    w.testAddon.onEnable();
    ban('#other', 'restarted');
    return [mod.notices.map((n: { room: string }) => n.room), mod.handlers.size];
  });
  expect(results).toEqual([['example', 'other', 'other'], 1]);
});

test('FFZ chat stripes follow rendered rows and preserve custom colors', { tag: '@preview' }, async ({ page }) => {
  await page.addScriptTag({ path: 'preview/ffz-extra-preview.user.js' });
  await page.evaluate(() => {
    const list = document.createElement('section');
    list.className = 'chat-scrollable-area__message-container';
    list.innerHTML = `
      <div id="stripe-first" class="chat-line__message">Message one</div>
      <div><div><div id="stripe-notice" class="ffz-notice-line">Notice</div></div></div>
      <div><div></div></div>
      <div><div><div id="stripe-after-blank" class="chat-line__message">Message two</div></div></div>
      <div><div id="stripe-next" class="chat-line__message">Message three</div></div>
      <div hidden><div class="ffz-notice-line">Hidden</div></div>
      <div><div id="stripe-custom" class="chat-line__message ffz-custom-color" style="background-color: rgb(1, 2, 3)">Marked</div></div>
      <div><div><div id="stripe-after-custom" class="chat-line__message">Message four</div></div></div>
    `;
    document.body.append(list);
    const legacyStyle = document.createElement('style');
    legacyStyle.id = 'test-stock-stripes';
    // FFZ's existing rule colors both direct and wrapped rows by DOM position.
    legacyStyle.textContent = `
      .chat-scrollable-area__message-container > div:nth-child(even):is(.chat-line__message, .ffz-notice-line):not(.ffz-custom-color),
      .chat-scrollable-area__message-container > div:nth-child(even) > :is(.chat-line__message, .ffz-notice-line):not(.ffz-custom-color),
      .chat-scrollable-area__message-container > div:nth-child(even) > div > :is(.chat-line__message, .ffz-notice-line):not(.ffz-custom-color) {
        background-color: rgba(0, 0, 0, .1) !important;
      }
    `;
    document.head.append(legacyStyle);
  });
  const toggle = (key: string, enabled: boolean) => page.evaluate(({ key, enabled }) => {
    (window as any).testModeration.context.set(key, enabled);
  }, { key, enabled });
  const stripe = (id: string, color: string) => expect(page.locator('#stripe-' + id)).toHaveCSS('background-color', color);
  const transparent = 'rgba(0, 0, 0, 0)';
  const light = 'rgba(0, 0, 0, 0.1)';
  await stripe('after-blank', light);
  await toggle('chat.lines.alternate', true);
  await stripe('first', transparent);
  await stripe('notice', light);
  await stripe('after-blank', transparent);
  await stripe('next', light);
  await stripe('custom', 'rgb(1, 2, 3)');
  await stripe('after-custom', light);
  await page.locator('html').evaluate(el => el.classList.add('tw-root--theme-dark'));
  await stripe('notice', 'rgba(255, 255, 255, 0.05)');
  await stripe('next', 'rgba(255, 255, 255, 0.05)');
  await toggle('chat.disable-handling', true);
  await expect(page.locator('#ffz-extra-preview-chat-stripes')).toHaveCount(0);
  await toggle('chat.disable-handling', false);
  await stripe('next', 'rgba(255, 255, 255, 0.05)');
  await toggle('chat.lines.alternate', false);
  await page.locator('#test-stock-stripes').evaluate(el => el.remove());
  await expect(page.locator('#ffz-extra-preview-chat-stripes')).toHaveCount(0);
  await stripe('notice', transparent);
  await stripe('next', transparent);
});

async function start(page: Page) {
  await page.addScriptTag({ path: 'release/ffz-extra.user.js' });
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
  await page.addScriptTag({ path: 'release/ffz-extra.user.js' });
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
  await page.addScriptTag({ path: 'release/ffz-extra.user.js' });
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
  await page.addScriptTag({ path: 'release/ffz-extra.user.js' });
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
  await page.addScriptTag({ path: 'release/ffz-extra.user.js' });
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
  await page.addScriptTag({ path: 'release/ffz-extra.user.js' });
  const badge = page.locator('#ffz-extra-chatters');
  await page.clock.fastForward(91000);
  await expect(badge).toHaveAttribute('title', /Check for updates/);
  await page.evaluate(() => (document.documentElement.dataset.restore = '1'));
  await page.clock.fastForward(5100);
  await expect(badge).toHaveText('(7,501)');
  await expect(badge).not.toHaveAttribute('title', /Check for updates/);
});

test('isolates the preview from existing user data and disables preview updates', { tag: '@preview' }, async ({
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
  await page.addScriptTag({ path: 'release/ffz-extra.user.js' });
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
  await page.addScriptTag({ path: 'release/ffz-extra.user.js' });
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
    ...Array(4).fill('moderation'),
    'statistics', 'statistics', 'statistics',
    ...Array(16).fill('ambient'),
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
  await page.evaluate(() => {
    const ffz = window.FrankerFaceZ!.get()!;
    const resolve = ffz.resolve.bind(ffz);
    Object.assign(ffz, {
      resolve(key: string) {
        if (key === 'main_menu') return { SettingMixin: {} };
        if (key === 'vue') return { component() {} };
        return resolve(key);
      },
    });
  });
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
    ['moderation.ban', true, flag, null, null],
    ['moderation.timeout', true, flag, null, null],
    ['moderation.delete', false, flag, null, null],
    ['image-proxy', false, flag, null, null],
    ['chatters', true, flag, null, null],
    ['history', true, flag, null, null],
    ['background', true, flag, null, null],
    ['ambient', true, flag, null, null],
    ['ambient.panel', true, flag, null, null],
    ['ambient.dim', 60, select, null, null],
    ['ambient.saturation', 90, select, null, null],
    ['ambient.smooth', 70, select, null, null],
    ['ambient.fps', 15, select, null, null],
    ...['enabled', 'button', 'dim-sidebar', 'horizontal', 'chat', 'header', 'sidebar-glow']
      .map(name => ['ambient.' + name, true, flag, null, null]),
    ...([
      ['brightness', 100], ['sidebar-dim', 30], ['edge-depth', 10],
    ] as const).map(([name, value]) => ['ambient.' + name, value, select, null, null]),
  ]);
  const dimmers = await page.evaluate(() => (window as any).testDefinitions['ffz-extra.ambient.sidebar-dim'].ui.data);
  expect(dimmers).toEqual(Array.from({ length: 11 }, (_, i) => ({ value: i * 10, title: i * 10 + '%' })));
});

test('keeps an explicit panel opt-out and a custom dimmer when upgrading', async ({ page }) => {
  await page.evaluate(() => {
    const profile = window.FrankerFaceZ!.get()!.settings.__profiles![0];
    profile.set('ffz-extra.ambient.panel', false);
    profile.set('ffz-extra.ambient.dim', 30);
    profile.set('ffz-extra.ambient.method', 1);
    profile.set('ffz-extra.ambient.sidebar-dim', 48);
  });
  await start(page);
  expect(await page.evaluate(() =>
    window.FrankerFaceZ!.get()!.settings.__profiles![0].get('ffz-extra.ambient.sidebar-dim'))).toBe(50);
  const state = await page.evaluate(() => {
    const settings = window.FrankerFaceZ!.get()!.settings;
    const defs = (window as any).testDefinitions;
    return [settings.get('ffz-extra.ambient.panel'), settings.get('ffz-extra.ambient.dim'),
      Object.hasOwn(defs, 'ffz-extra.ambient.method'), defs['ffz-extra.ambient.panel'].default];
  });
  expect(state).toEqual([false, 30, false, true]);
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
    { tag: preview ? '@preview' : '@stable' },
    async ({ page }) => {
      const id = preview ? 'ffz-extra-preview' : 'ffz-extra';
      if (preview) await page.evaluate(() => (document.documentElement.lang = 'ru-RU'));
      const script = await page.addScriptTag({
        path: (preview ? 'preview/' : 'release/') + id + '.user.js',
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
          glowSettings: Object.entries(defs)
            .filter(([key]) => key === id + '.ambient' || key.startsWith(id + '.ambient.'))
            .map(([key, d]: [string, any]) => [
              key.slice(id.length + 1), d.ui.path_tokens[2].key, d.ui.sort,
            ])
            .sort((a, b) => Number(a[2]) - Number(b[2])),
          panelDefault: defs[id + '.ambient.panel'].default,
          panelTitle: defs[id + '.ambient.panel'].ui.title,
        };
      }, id);
      await expect(page.locator('html')).toHaveAttribute('data-version', version);
      await expect(page.locator('html')).toHaveAttribute('data-info-version', version);
      expect(result.size).toBe(2);
      expect(result.own).toBe(false);
      expect(result.general).toBe(true);
      expect(result.headers).toEqual(Array(23).fill(null));
      const content = await script.textContent();
      const base = 'https://github.com/sweatheartzx/ffz-extra/releases/latest/download/ffz-extra';
      expect(content).toContain(`// @updateURL    ${preview ? 'none' : base + '.meta.js'}\n`);
      expect(content).toContain(`// @downloadURL  ${preview ? 'none' : base + '.user.js'}\n`);
      expect(content).not.toContain('## 0.4.1');
      expect(content).not.toContain('Журнал изменений');
      expect(result.other).toEqual({ component: 'changelog', addon: { id: 'other' } });
      expect(result.group).toBe(preview ? 'Свечение' : 'Glow');
      expect(result.glowSettings).toEqual([
        'ambient', 'ambient.panel', 'ambient.dim', 'ambient.saturation', 'ambient.smooth', 'ambient.fps',
        ...['enabled', 'button', 'dim-sidebar', 'horizontal', 'chat', 'header', 'sidebar-glow', 'brightness',
          'sidebar-dim', 'edge-depth'].map(name => 'ambient.' + name),
      ].map((key, sort) => [key, 'ambient', sort]));
      expect(result.toggle).toBe(preview ? 'Боковые полосы' : 'Side bars');
      expect(result.panelTitle).toBe(preview ? 'Под стримом' : 'Below the stream');
      expect(result.panelDefault).toBe(true);
    },
  );
}
