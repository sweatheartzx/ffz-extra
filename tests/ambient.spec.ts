import { expect, test, type Locator, type Page } from '@playwright/test';

declare const process: { env: { CHROMIUM_PATH?: string } };
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-gpu', '--disable-accelerated-video-decode'],
  },
});
async function setup(page: Page, nested = false, savedPanel?: boolean, path = '/example') {
  const issues: string[] = [];
  page.on('pageerror', (error) => issues.push(error.message));
  await page.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<main><div class="video-player__container" style="height:360px;width:800px;background:black"><video muted style="display:block;width:100%;height:100%;object-fit:contain"></video></div></main>',
    }),
  );
  await page.goto('https://www.twitch.tv' + path);
  if (nested)
    await page.evaluate(() => {
      const v = document.querySelector('video')!;
      const ref = document.createElement('div');
      ref.className = 'video-ref';
      ref.style.cssText = 'position:absolute;inset:0';
      v.parentElement!.style.position = 'relative';
      v.before(ref);
      ref.append(v);
    });
  await page.evaluate(async ({ preview, savedPanel }) => {
    const w = window as unknown as Record<string, unknown>;
    const settingsMap = new Map<string, boolean | number>();
    if (savedPanel !== undefined) {
      const id = preview ? 'ffz-extra-preview' : 'ffz-extra';
      settingsMap.set(id + '.ambient.panel', savedPanel);
    }
    const changes = new Map<string, (value: boolean | number) => void>();
    const events = new Map<string, () => void>();
    w.setPlayerFade = (value: boolean) => {
      const key = 'player.fade-pause-buffer';
      settingsMap.set(key, value);
      events.get(':changed:' + key)?.();
    };
    w.setOption = (name: string, value: boolean | number) => {
      const id = preview ? 'ffz-extra-preview' : 'ffz-extra';
      const key = id + '.ambient' + (name ? '.' + name : '');
      settingsMap.set(key, value);
      changes.get(key)!(value);
    };
    const set = (key: string, value: boolean | number) => {
      settingsMap.set(key, value);
      changes.get(key)?.(value);
    };
    w.setTheater = (value: boolean) => {
      settingsMap.set('layout.is-theater-mode', value);
      events.get(':changed:layout.is-theater-mode')?.();
    };
    const settings = {
      get: (k: string) => settingsMap.get(k),
      __profiles: [{ set, get: (key: string) => settingsMap.get(key), has: (key: string) => settingsMap.has(key) }],
      on: (event: string, callback: () => void) => events.set(event, callback),
      off: (event: string) => events.delete(event),
      add: (
        k: string,
        d: { default: boolean | number; changed: (b: boolean | number) => void },
      ) => {
        if (!settingsMap.has(k)) settingsMap.set(k, k.endsWith('.chatters') ? false : d.default);
        changes.set(k, d.changed);
      },
    };
    w.FrankerFaceZ = {
      get: () => ({ settings, addons: {}, resolve: () => null }),
      utilities: {
        addon: {
          Addon: class {
            settings = settings;
            static register() {
              new this();
            }
            enable() {
              (this as unknown as { onEnable(): void }).onEnable();
            }
          },
        },
      },
    };
    const video = document.querySelector('video')!;
    const source = document.createElement('canvas');
    source.width = 640;
    source.height = 360;
    const ctx = source.getContext('2d')!;
    const draw = () => {
      if (w.glowLetterbox) {
        ctx.fillStyle = '#e08020';
        ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 318, 640, 42);
        ctx.fillStyle = '#2060f0';
        ctx.fillRect(0, 248, 160, 112);
        return;
      }
      if (w.glowStripe) {
        ctx.fillStyle = 'black';
        ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 135, 640, 90);
        return;
      }
      if (Array.isArray(w.glowColors)) {
        const [edge, center] = w.glowColors;
        ctx.fillStyle = '#3040d0';
        ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, 160, 360);
        ctx.fillStyle = center;
        ctx.fillRect(160, 90, 320, 180);
        return;
      }
      ctx.fillStyle = w.flash ? '#ff2020' : '#1540ff';
      ctx.fillRect(0, 0, 320, 360);
      ctx.fillStyle = '#ff2010';
      ctx.fillRect(320, 0, 320, 360);
      ctx.fillStyle = 'white';
      ctx.fillRect(160, 60, 320, 240);
      ctx.fillStyle = '#00ff00';
      for (const x of [0, 630]) ctx.fillRect(x, 0, 10, 360);
      for (const y of [0, 350]) ctx.fillRect(0, y, 640, 10);
    };
    draw();
    setInterval(draw, 33);
    video.srcObject = source.captureStream(30);
    video.muted = true;
    await video.play();
    const proto = CanvasRenderingContext2D.prototype;
    const original = proto.drawImage;
    let samples = 0;
    proto.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: Parameters<typeof original>
    ) {
      if (args[0] === video) document.documentElement.dataset.frames = String(++samples);
      original.apply(this, args);
    } as typeof original;
  }, { preview: nested, savedPanel });
  await page.addScriptTag({
    path: nested ? 'preview/ffz-extra-preview.user.js' : 'release/ffz-extra.user.js',
  });
  return issues;
}

async function bluePixels(page: Page, stage: Locator, positions: number[][]) {
  const png = await stage.screenshot();
  return page.evaluate(
    async ({ base64, positions }) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + base64;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      return positions.map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[2]);
    },
    { base64: png.toString('base64'), positions },
  );
}


test('skips chat nodes while detecting new stream information', async ({ page }) => {
  const issues = await setup(page);
  await expect(page.locator('canvas[data-ffz-ambient]').first()).toBeVisible();
  const chatScans = await page.evaluate(async () => {
    const chat = document.createElement('aside');
    chat.className = 'chat-room';
    document.querySelector('main')!.append(chat);
    await new Promise(requestAnimationFrame);
    let scans = 0;
    const matches = Element.prototype.matches;
    const querySelector = Element.prototype.querySelector;
    try {
      Element.prototype.matches = function (selector) {
        if (chat.contains(this)) scans++;
        return matches.call(this, selector);
      };
      Element.prototype.querySelector = function (this: Element, selector: string) {
        if (chat.contains(this)) scans++;
        return querySelector.call(this, selector);
      } as typeof querySelector;
      for (let i = 0; i < 100; i++) chat.append(document.createElement('div'));
      const info = document.createElement('section');
      info.id = 'live-channel-stream-information';
      info.style.cssText = 'width:800px;height:80px';
      document.querySelector('.video-player__container')!.after(info);
      await new Promise(requestAnimationFrame);
      return scans;
    } finally {
      Element.prototype.matches = matches;
      Element.prototype.querySelector = querySelector;
    }
  });
  expect(chatScans).toBe(0);
  await expect(page.locator('[data-ffz-ambient-panel] canvas')).toBeVisible();
  expect(issues).toEqual([]);
});

for (const scrollPage of [true, false]) {
  test(`moves and fades the same glow while scrolling the ${scrollPage ? 'page' : 'player container'}`, async ({ page }) => {
    const issues = await setup(page);
    await page.evaluate((scrollPage) => {
      const main = document.querySelector('main')!;
      main.style.paddingTop = '48px';
      if (!scrollPage) main.style.cssText += ';height:500px;overflow:auto';
      main.insertAdjacentHTML('beforebegin', `
        <nav class="top-nav" style="position:fixed;inset:0 0 auto;height:48px"></nav>
        <aside class="stream-chat" style="position:fixed;left:808px;top:48px;width:340px;height:500px"></aside>`);
      main.insertAdjacentHTML('beforeend', '<div style="height:1000px"></div>');
      if (!scrollPage) main.querySelector('video')!.pause();
    }, scrollPage);
    const header = page.locator('[data-zone="header"] canvas');
    const chat = page.locator('[data-zone="chat"] canvas');
    await expect(header).toBeVisible();
    await expect(chat).toBeVisible();
    const views = [(await header.elementHandle())!, (await chat.elementHandle())!];
    const measurements = await page.evaluate(async ({ scrollPage, views }) => {
      const main = document.querySelector('main')!;
      const scroller = scrollPage ? document.scrollingElement! : main;
      const query = Document.prototype.querySelectorAll;
      const putImageData = CanvasRenderingContext2D.prototype.putImageData;
      let searches = 0;
      let masks = 0;
      try {
        Document.prototype.querySelectorAll = function (this: Document, selector: string) {
          if (selector === 'video') searches++;
          return query.call(this, selector);
        } as typeof query;
        CanvasRenderingContext2D.prototype.putImageData = function (
          this: CanvasRenderingContext2D, ...args: Parameters<typeof putImageData>
        ) {
          masks++;
          putImageData.apply(this, args);
        } as typeof putImageData;
        const original = views.map(view => view.getBoundingClientRect().top);
        const positions = [];
        for (const offset of [24, 96, 168, 240, 312, 384, 456, 168, 0]) {
          scroller.scrollTop = offset;
          // Twitch can update layout wrapper styles while scrolling.
          main.style.scrollPaddingTop = `${offset}px`;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          positions.push(views.map((view, i) => ({
            drift: view.getBoundingClientRect().top - original[i] + offset,
            opacity: Number(getComputedStyle(view).opacity),
          })));
        }
        return { searches, masks, positions, retained: views.every(view => view.isConnected) };
      } finally {
        Document.prototype.querySelectorAll = query;
        CanvasRenderingContext2D.prototype.putImageData = putImageData;
      }
    }, { scrollPage, views });
    expect(measurements.searches).toBe(0);
    expect(measurements.masks).toBe(0);
    expect(measurements.retained).toBe(true);
    for (const positions of measurements.positions)
      for (const view of positions) expect(Math.abs(view.drift)).toBeLessThan(0.5);
    for (const i of [0, 1]) {
      const opacity = measurements.positions.map(views => views[i].opacity);
      expect(opacity[0]).toBe(1);
      for (let step = 1; step < 6; step++) expect(opacity[step]).toBeLessThan(opacity[step - 1]);
      expect(opacity[6]).toBe(0);
      expect(opacity[7]).toBeCloseTo(opacity[2]);
      expect(opacity[8]).toBe(1);
    }
    expect(issues).toEqual([]);
  });
}

test('limits mask builds during a resize and applies the final width', async ({ page }) => {
  const issues = await setup(page);
  const glow = page.locator('canvas[data-ffz-ambient]').first();
  await expect(glow).toBeVisible();
  const measurements = await page.evaluate(async () => {
    const player = document.querySelector<HTMLElement>('.video-player__container')!;
    const putImageData = CanvasRenderingContext2D.prototype.putImageData;
    const builds: number[] = [];
    CanvasRenderingContext2D.prototype.putImageData = function (
      this: CanvasRenderingContext2D,
      ...args: Parameters<typeof putImageData>
    ) {
      if (Math.max(args[0].width, args[0].height) === 256) builds.push(performance.now());
      putImageData.apply(this, args);
    } as typeof putImageData;
    for (let width = 801; width <= 820; width++) {
      await new Promise(requestAnimationFrame);
      player.style.width = width + 'px';
    }
    return builds;
  });
  await expect(glow).toHaveCSS('width', '90px');
  expect(measurements.length).toBeGreaterThan(0);
  for (let i = 1; i < measurements.length; i++)
    expect(measurements[i] - measurements[i - 1]).toBeGreaterThan(100);
  expect(issues).toEqual([]);
});

test('keeps the glow during draw errors and resumes sampling with a delay', async ({ page }) => {
  const issues = await setup(page);
  const glow = page.locator('canvas[data-ffz-ambient]').first();
  await expect(glow).toBeVisible();
  await page.evaluate(() => {
    const original = CanvasRenderingContext2D.prototype.drawImage;
    const element = document.documentElement;
    const firstGlow = document.querySelector('canvas[data-ffz-ambient]');
    let attempts = 0;
    CanvasRenderingContext2D.prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: Parameters<typeof original>
    ) {
      if (args[0] instanceof HTMLVideoElement) {
        const sample = ++attempts;
        element.dataset.glowAttempts = String(sample);
        if (sample <= 2) {
          element.dataset.glowFailure = String(performance.now());
          throw new DOMException('Frame temporarily unavailable', 'InvalidStateError');
        }
        element.dataset.glowRecovered = String(performance.now() - Number(element.dataset.glowFailure));
        element.dataset.sameGlow = String(firstGlow === document.querySelector('canvas[data-ffz-ambient]'));
        CanvasRenderingContext2D.prototype.drawImage = original;
      }
      original.apply(this, args);
    } as typeof original;
  });
  await expect(page.locator('html')).toHaveAttribute('data-glow-attempts', '3');
  await expect(glow).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-same-glow', 'true');
  expect(await page.locator('html').evaluate((el) => Number(el.dataset.glowRecovered))).toBeGreaterThan(900);
  expect(issues).toEqual([]);
});

for (const [title, renderer, economical] of [
  ['caps redraws in Brave with GPU acceleration disabled', null, true],
  ['draws intermediate frames when accelerated WebGL is available', 'ANGLE (Intel Graphics)', false],
  ['caps redraws if WebGL reports a software renderer', 'ANGLE (SwiftShader)', true],
] as const) {
  test(title, async ({ page }) => {
    if (renderer) await page.addInitScript((renderer) => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        type: string,
        options?: WebGLContextAttributes,
      ) {
        if (type !== 'webgl') return getContext.call(this, type, options);
        if (!options?.failIfMajorPerformanceCaveat) throw Error('Expected a hardware acceleration probe');
        const data = document.documentElement.dataset;
        data.webglProbes = String(Number(data.webglProbes ?? 0) + 1);
        return {
          isContextLost: () => false,
          getParameter: () => renderer,
          getExtension: (name: string) => name === 'WEBGL_lose_context' ? {
            loseContext: () => { data.webglProbeReleased = 'true'; },
          } : null,
        };
      } as typeof getContext;
    }, renderer);

    const issues = await setup(page);
    const glow = page.locator('canvas[data-ffz-ambient]').first();
    await expect(glow).toBeVisible();
    const original = await glow.elementHandle();
    await page.evaluate(() => {
      (window as any).setOption('fps', 10);
      (window as any).setOption('smooth', 100);
    });
    await expect.poll(() => glow.evaluate((canvas, old) => canvas === old, original)).toBe(false);
    const { times, samples } = await glow.evaluate(async (canvas) => {
      const drawImage = CanvasRenderingContext2D.prototype.drawImage;
      const times: number[] = [];
      const firstSample = Number(document.documentElement.dataset.frames);
      CanvasRenderingContext2D.prototype.drawImage = function (
        this: CanvasRenderingContext2D,
        ...args: Parameters<typeof drawImage>
      ) {
        if (this.canvas === canvas && this.globalCompositeOperation === 'copy') times.push(performance.now());
        drawImage.apply(this, args);
      } as typeof drawImage;
      try {
        await new Promise(resolve => setTimeout(resolve, 700));
        return { times, samples: Number(document.documentElement.dataset.frames) - firstSample };
      } finally {
        CanvasRenderingContext2D.prototype.drawImage = drawImage;
      }
    });
    expect(samples).toBeGreaterThan(2);
    if (economical) {
      expect(times.length).toBeGreaterThan(2);
      expect(times.length).toBeLessThanOrEqual(samples + 1);
      for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThan(70);
    } else {
      expect(times.length).toBeGreaterThan(samples * 2);
    }
    if (renderer) {
      await expect(page.locator('html')).toHaveAttribute('data-webgl-probes', '1');
      await expect(page.locator('html')).toHaveAttribute('data-webgl-probe-released', 'true');
    }
    expect(issues).toEqual([]);
  });
}

test('keeps CSS filtering when the canvas context cannot apply the blur', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(CanvasRenderingContext2D.prototype, 'filter', {
      configurable: true,
      get: () => 'none',
      set: () => {},
    });
  });
  const issues = await setup(page);
  const glow = page.locator('canvas[data-ffz-ambient]').first();
  await expect(glow).toBeVisible();
  await expect(glow).toHaveCSS('filter', 'blur(48px) brightness(0.4) saturate(0.9)');
  await expect(glow).toHaveCSS('mask-image', /data:image/);
  expect(issues).toEqual([]);
});

test('lights both regions with a shared rounded mask and supports independent visibility', { tag: '@preview' }, async ({ page }) => {
  await page.setViewportSize({ width: 1140, height: 680 });
  const issues = await setup(page, true);
  const stage = page.locator('.video-player__container');
  await stage.evaluate((el) => {
    el.style.width = '1000px';
    const panel = document.createElement('section');
    panel.id = 'live-channel-stream-information';
    panel.style.cssText = 'width:1000px;height:190px;background:black;color:white';
    panel.innerHTML = '<button>Follow</button>';
    el.after(panel);
  });
  const panel = page.locator('#live-channel-stream-information');
  const strips = stage.locator('canvas[data-ffz-ambient]');
  const glow = panel.locator('[data-ffz-ambient-panel] canvas');
  const set = (key: string, value: number | boolean) =>
    page.evaluate(([key, value]) => (window as any).setOption(key, value), [key, value]);
  await expect(strips).toHaveCount(2);
  await expect(glow).toBeVisible();

  await page.evaluate(() => { (window as any).glowColors = ['#3040d0', '#3040d0']; });
  await set('dim', 0);
  await set('saturation', 100);
  await set('smooth', 0);
  await set('panel', true);
  await expect(glow).toBeVisible();
  await expect(strips.first()).toHaveCSS('mask-image', 'none');
  await expect(glow.locator('..')).toHaveCSS('mask-image', 'none');
  const side = () => bluePixels(page, stage, [
    [170, 180], [100, 180], [170, 4], [170, 355], [3, 180],
    [829, 180], [829, 4], [829, 355],
  ]);
  await expect.poll(async () => (await side())[0]).toBeGreaterThan(185);
  const [seam, away, topLeft, bottomLeft, far, right, topRight, bottomRight] = await side();
  expect(seam).toBeGreaterThan(away + 35);
  expect(Math.min(topLeft, bottomLeft)).toBeGreaterThan(seam * 0.9);
  expect(Math.min(topRight, bottomRight)).toBeGreaterThan(right * 0.9);
  expect(far).toBeLessThan(40);

  const below = () => bluePixels(page, panel, [[500, 13], [500, 90], [500, 177], [170, 4]]);
  const [top, middle, bottom, adjoining] = await below();
  expect(top).toBeGreaterThan(middle + 50);
  expect(bottom).toBeLessThan(6);
  const [above] = await bluePixels(page, stage, [[170, 355]]);
  expect(Math.abs(adjoining - above)).toBeLessThan(30);
  expect(adjoining).toBeGreaterThan(100);
  await panel.getByRole('button', { name: 'Follow' }).click();

  const sheet = (await glow.elementHandle())!;
  const framesBefore = await page.locator('html').getAttribute('data-frames');
  await stage.evaluate((el) => {
    (el.nextElementSibling as HTMLElement).style.height = '200px';
    const video = el.querySelector('video')!;
    Object.defineProperties(video, {
      videoWidth: { value: 1280, configurable: true },
      videoHeight: { value: 720, configurable: true },
    });
    video.dispatchEvent(new Event('resize'));
  });
  await expect(glow.locator('..')).toHaveCSS('height', '200px');
  await expect.poll(async () => Number(await page.locator('html').getAttribute('data-frames')))
    .toBeGreaterThan(Number(framesBefore));
  expect(await glow.evaluate((node, before) => node === before, sheet)).toBe(true);

  await expect(glow.locator('..')).toHaveCSS('width', '1000px');
  await stage.evaluate((el) => {
    el.style.width = '900px';
    (el.nextElementSibling as HTMLElement).style.width = '900px';
  });
  await expect(glow.locator('..')).toHaveCSS('width', '900px');
  await expect(strips.first()).toHaveCSS('width', '130px');
  const removed = await page.evaluate(() => ['method', 'reach'].map(key =>
    window.FrankerFaceZ!.get()!.settings.get('ffz-extra-preview.ambient.' + key)));
  expect(removed).toEqual([undefined, undefined]);
  await set('', false);
  await expect(strips).toHaveCount(0);
  await expect(glow).toBeVisible();
  await set('panel', false);
  await expect(glow).toHaveCount(0);
  const frames = await page.locator('html').getAttribute('data-frames');
  await page.waitForTimeout(180);
  await expect(page.locator('html')).toHaveAttribute('data-frames', frames!);
  expect(issues).toEqual([]);
});

test('the glow uses the cached frame after pausing and pauses sampling in the background', { tag: '@preview' }, async ({ page }) => {
  const issues = await setup(page, true);
  const canvas = page.locator('canvas[data-ffz-ambient]').first();
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveCSS('width', '80px');
  await page.locator('video').evaluate((v: HTMLVideoElement) => {
    v.pause();
    v.srcObject = null;
    v.style.opacity = '0';
  });
  await page.evaluate(() => {
    (document.querySelector('.video-player__container') as HTMLElement).style.width = '900px';
  });
  await expect(canvas).toHaveCSS('width', '130px');
  await expect(canvas).toBeVisible();
  const html = page.locator('html');
  const held = await html.getAttribute('data-frames');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(150);
  await expect(html).toHaveAttribute('data-frames', held!);
  expect(issues).toEqual([]);
});

test('the same halo continues below the stream panel and fades through the next section', { tag: '@preview' }, async ({ page }) => {
  await page.setViewportSize({ width: 1150, height: 550 });
  await setup(page, true);
  const stage = page.locator('.video-player__container');
  await stage.evaluate((el) => {
    el.style.width = '1000px';
    const panel = document.createElement('section');
    panel.id = 'live-channel-stream-information';
    panel.style.cssText = 'width:1000px;height:48px;background:rgb(14,14,16)';
    panel.innerHTML = '<div><div class="divider" style="border-top:1px solid rgba(83,83,95,0.48);height:40px"><button>Follow</button></div></div>';
    const next = document.createElement('section');
    next.id = 'below-stream-panel';
    next.style.cssText = 'width:1000px;height:72px;background:rgb(14,14,16)';
    next.innerHTML = '<button>About the channel</button>';
    el.after(panel, next);
    const w = window as any;
    w.glowColors = ['#3040d0', '#3040d0'];
    w.setOption('dim', 0);
    w.setOption('saturation', 100);
    w.setOption('smooth', 0);
    w.setOption('panel', true);
  });
  const panel = page.locator('#live-channel-stream-information');
  const next = page.locator('#below-stream-panel');
  const divider = panel.locator('.divider');
  await expect(panel.locator('[data-ffz-ambient-panel] canvas')).toBeVisible();
  await expect(next.locator('[data-ffz-ambient-panel] canvas')).toBeVisible();
  await expect(divider).toHaveCSS('border-top-color', 'rgba(83, 83, 95, 0.48)');
  await expect(next).toHaveCSS('background-color', 'rgb(14, 14, 16)');

  const side = () => bluePixels(page, stage, [[70, 358], [5, 180], [40, 180], [994, 180]]);
  await expect.poll(async () => (await side())[0]).toBeGreaterThan(100);
  const [above, left, inside, right] = await side();
  expect(inside).toBeGreaterThan(35);
  expect(left).toBeLessThan(40);
  expect(right).toBeLessThan(40);
  const [below, upper, edge] = await bluePixels(page, panel, [
    [70, 1], [500, 20], [500, 47],
  ]);
  const [join, tail, bottom] = await bluePixels(page, next, [[500, 1], [500, 26], [500, 71]]);
  expect(Math.abs(above - below)).toBeLessThan(15);
  expect(upper).toBeGreaterThan(edge + 30);
  expect(Math.abs(edge - join)).toBeLessThan(10);
  expect(join).toBeGreaterThan(tail + 25);
  expect(tail).toBeGreaterThan(bottom + 5);
  expect(Math.abs(bottom - 16)).toBeLessThanOrEqual(1);
  await next.getByRole('button', { name: 'About the channel' }).click();
  await page.evaluate(() => (window as any).setOption('panel', false));
  await expect(next.locator('[data-ffz-ambient-panel]')).toHaveCount(0);
});

test('filters the nearest-edge colors inside the texture and dims them by 60% by default', { tag: '@preview' }, async ({ page }) => {
  const issues = await setup(page, true);
  const stage = page.locator('.video-player__container');
  await stage.evaluate((el) => {
    el.style.width = '640px';
    const panel = document.createElement('section');
    panel.id = 'live-channel-stream-information';
    panel.style.cssText = 'width:640px;height:100px;background:rgb(14,14,16)';
    el.after(panel);
    const w = window as any;
    w.glowLetterbox = true;
    w.setOption('saturation', 100);
    w.setOption('smooth', 0);
    w.setOption('panel', true);
  });
  const panel = page.locator('#live-channel-stream-information');
  const canvas = panel.locator('[data-ffz-ambient-panel] canvas');
  await expect(canvas).toHaveCSS('filter', 'none');
  const colors = () => bluePixels(page, panel, [[80, 10], [560, 10]]);
  await expect.poll(async () => (await colors())[0]).toBeGreaterThan(24);
  const [dimmed] = await colors();
  const removed = await page.evaluate(() => ['source', 'blur', 'horizontalStrength', 'horizontalWidth'].map(key =>
    window.FrankerFaceZ!.get()!.settings.get('ffz-extra-preview.ambient.' + key)));
  expect(removed).toEqual([undefined, undefined, undefined, undefined]);
  await page.evaluate(() => (window as any).setOption('dim', 0));
  await expect.poll(async () => (await colors())[0]).toBeGreaterThan(dimmed * 1.8);
  const [bright, far] = await colors();
  expect(dimmed / bright).toBeCloseTo(0.4, 1);
  expect(far).toBeLessThan(18);
  expect(issues).toEqual([]);
});

test('keeps the natural halo at the player crop in theater without coloring the chat', { tag: '@preview' }, async ({ page }) => {
  await page.setViewportSize({ width: 930, height: 700 });
  const issues = await setup(page, true);
  const stage = page.locator('.video-player__container');
  await stage.evaluate((el) => {
    el.style.width = '640px';
    el.style.height = '640px';
    el.style.overflow = 'hidden';
    const root = document.createElement('div');
    root.id = 'player-layout';
    el.before(root);
    root.append(el);
    const chat = document.createElement('aside');
    chat.id = 'chat';
    chat.style.cssText = 'position:absolute;left:648px;top:8px;width:250px;height:640px;background:rgb(14,14,16)';
    root.after(chat);
    const w = window as any;
    w.glowColors = ['#3040d0', '#3040d0'];
    w.setOption('dim', 0);
    w.setOption('saturation', 100);
    w.setOption('smooth', 0);
  });
  const settings = await page.evaluate(() => ['verticalWidth','verticalStrength'].map(key =>
    window.FrankerFaceZ!.get()!.settings.get('ffz-extra-preview.ambient.' + key)));
  expect(settings).toEqual([undefined, undefined]);
  const samples = () => bluePixels(page, stage, [[320, 4], [5, 128], [320, 635], [320, 128]]);
  await expect.poll(async () => (await samples())[3]).toBeGreaterThan(185);
  const [normalTop, normalSide, normalBottom] = await samples();
  const chatPixels = () => bluePixels(page, page.locator('#chat'), [[0, 64], [3, 130]]);
  const originalChat = await chatPixels();
  expect(normalTop).toBeLessThan(10);
  expect(normalBottom).toBeLessThan(10);

  const layout = page.locator('#player-layout');
  await layout.evaluate(el => el.classList.add('persistent-player--theatre'));
  await expect.poll(async () => (await samples())[0]).toBeGreaterThan(90);
  const [theaterTop, theaterSide, theaterBottom] = await samples();
  expect(theaterTop).toBeGreaterThan(90);
  expect(theaterBottom).toBeGreaterThan(90);
  expect(theaterSide).toBeGreaterThan(normalSide + 45);
  const theaterChat = await chatPixels();
  for (const [i, value] of theaterChat.entries()) expect(Math.abs(value - originalChat[i])).toBeLessThan(2);

  await layout.evaluate(el => el.classList.remove('persistent-player--theatre'));
  await expect.poll(async () => (await samples())[0]).toBeLessThan(10);
  expect(issues).toEqual([]);
});

test('keeps the natural upper and lower glow to the edges in fullscreen', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 680 });
  const issues = await setup(page);
  const stage = page.locator('.video-player__container');
  await stage.evaluate(player => {
    player.style.height = '640px';
    const root = player.parentElement!;
    const chat = document.createElement('aside');
    chat.className = 'stream-chat';
    chat.style.cssText = 'position:absolute;left:800px;top:0;width:180px;height:640px;background:#101010';
    const button = document.createElement('button');
    button.textContent = 'Full screen';
    button.addEventListener('click', () => root.requestFullscreen());
    chat.append(button);
    root.append(chat);

    const w = window as any;
    w.glowColors = ['#3040d0', '#3040d0'];
    w.setOption('dim', 0);
    w.setOption('smooth', 0);
    w.setOption('chat', false);
  });
  const points = [[4, 65], [400, 65], [795, 65], [4, 574], [400, 574], [795, 574]];
  const samples = () => bluePixels(page, stage, points);
  const outerEdges = () => bluePixels(page, stage, [[400, 4], [400, 635]]);
  await expect.poll(async () => (await samples())[1]).toBeGreaterThan(100);
  expect(Math.max(...await outerEdges())).toBeLessThan(15);

  await page.getByRole('button', { name: 'Full screen' }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe('MAIN');
  const brightnessAtEdges = async () => {
    const [lt, ct, rt, lb, cb, rb] = await samples();
    return Math.min(lt / ct, rt / ct, lb / cb, rb / cb);
  };
  await expect.poll(brightnessAtEdges).toBeGreaterThan(0.82);
  await expect.poll(async () => Math.min(...await outerEdges())).toBeGreaterThan(80);
  const [, nearVideoTop, , , nearVideoBottom] = await samples();
  const [top, bottom] = await outerEdges();
  expect(top).toBeLessThan(nearVideoTop);
  expect(bottom).toBeLessThan(nearVideoBottom);
  const [chatBackground] = await bluePixels(page, page.locator('.stream-chat'), [[10, 200]]);
  expect(chatBackground).toBeLessThanOrEqual(17);

  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(brightnessAtEdges).toBeLessThan(0.78);
  expect(Math.max(...await outerEdges())).toBeLessThan(15);
  expect(issues).toEqual([]);
});

test('keeps the last rendered colors if a paused player hides the video, covers it and releases its source', { tag: '@preview' }, async ({
  page,
}) => {
  const issues = await setup(page, true);
  const player = page.locator('.video-player__container');
  const light = page.locator('canvas[data-ffz-ambient]');
  await expect(light).toHaveCount(2);
  const count = () => page.evaluate(() => Number(document.documentElement.dataset.frames));
  await expect.poll(count).toBeGreaterThan(15);
  await expect(page.locator('.video-ref canvas[data-ffz-ambient]')).toHaveCount(2);
  await page.waitForTimeout(150);
  const last = await page.evaluate(() => {
    const w = window as any;
    const video = document.querySelector('video')!;
    w.held = document.querySelector('canvas[data-ffz-ambient]');
    w.source = video.srcObject;
    video.pause();
    video.style.opacity = '0';
    const cover = document.createElement('div');
    cover.id = 'still';
    cover.style.cssText = 'position:absolute;inset:0;background:black;z-index:1';
    document.querySelector('.video-player__container')!.append(cover);
    return document.documentElement.dataset.frames;
  });
  await page.waitForTimeout(180);
  await expect(light).toHaveCount(2);
  const verify = async (sameCanvas = true) => {
    await expect(light).toHaveCount(2);
    if (sameCanvas) expect(await light.first().evaluate((c) => c === (window as any).held)).toBe(true);
    expect(
      await light.first().evaluate((c) => {
        const clip = c.parentElement!;
        const rect = clip.getBoundingClientRect();
        clip.style.pointerEvents = 'auto';
        const visible = document.elementFromPoint(rect.x + 15, rect.y + 90) === clip;
        clip.style.pointerEvents = 'none';
        return visible;
      }),
    ).toBe(true);
    expect(await count()).toBe(Number(last));
  };
  await verify();
  await page.evaluate(() => {
    const video = document.querySelector('video')!;
    video.srcObject = null;
    video.style.display = 'none';
    video.parentElement!.style.visibility = 'hidden';
  });
  await page.waitForTimeout(300);
  await verify();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(80);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(80);
  await verify();
  await player.evaluate((e) => (e.style.width = '640px'));
  await expect(light.first().locator('..')).toBeHidden();
  await player.evaluate((e) => (e.style.width = '740px'));
  await expect(light.first().locator('..')).toHaveCSS('width', '50px');
  await verify(false);
  await page.evaluate(async () => {
    const v = document.querySelector('video')!;
    document.querySelector('#still')!.remove();
    v.parentElement!.style.visibility = 'visible';
    v.style.display = 'block';
    v.style.opacity = '1';
    v.srcObject = (window as any).source;
    await v.play();
  });
  await expect.poll(count).toBeGreaterThan(Number(last) + 20);
  await expect(light).toHaveCount(2);
  await page.evaluate(() => {
    const v = document.querySelector('video')!;
    v.pause();
    v.style.display = 'none';
  });
  await page.waitForTimeout(150);
  await expect(light).toHaveCount(2);
  await page.evaluate(() => history.pushState({}, '', '/other'));
  await expect(light).toHaveCount(0);
  expect(issues).toEqual([]);
});

test('paused lighting stays above the poster but behind the live badge and both control groups', { tag: '@preview' }, async ({
  page,
}) => {
  const issues = await setup(page, true);
  const light = page.locator('canvas[data-ffz-ambient]');
  await expect(light).toHaveCount(2);
  await page.evaluate(() => {
    const player = document.querySelector('.video-player__container')!;
    const root = document.createElement('div');
    root.dataset.aTarget = 'video-player';
    root.style.cssText = 'position:relative;width:800px;height:360px';
    player.before(root);
    root.append(player);
    const controls = document.createElement('div');
    controls.className = 'video-player__overlay';
    controls.style.cssText =
      'position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(#0008,transparent 20%,transparent 80%,#0008)';
    for (const [id, place, color] of [
      ['live', 'top:10px;right:12px', 'red'],
      ['player-play-pause-button', 'bottom:10px;left:12px', 'white'],
      ['player-fullscreen-button', 'bottom:10px;right:12px', 'lime'],
    ]) {
      const marker = document.createElement('button');
      marker.dataset.aTarget = id;
      marker.className = 'marker';
      marker.style.cssText =
        'pointer-events:auto;position:absolute;width:44px;height:25px;border:0;background:' +
        color +
        ';' +
        place;
      marker.onclick = () => (marker.dataset.clicked = 'yes');
      controls.append(marker);
    }
    root.append(controls);
    document.querySelector('video')!.dispatchEvent(new Event('playing'));
  });
  await page.waitForTimeout(160);
  const baseline = async () => {
    const pictures = [];
    for (const el of await page.locator('.marker').all()) pictures.push(await el.screenshot());
    return pictures;
  };
  const before = await baseline();
  await page.evaluate(() => {
    const v = document.querySelector('video')!;
    v.pause();
    v.style.opacity = '0';
    const still = document.createElement('canvas');
    still.className = 'pause-poster';
    still.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;background:black;z-index:1';
    document.querySelector('.video-player__container')!.append(still);
  });
  await page.waitForTimeout(100);
  await expect(light).toHaveCount(2);
  const compare = async () => {
    const images = await baseline();
    expect(images).toHaveLength(3);
    for (const [i, bytes] of images.entries())
      expect(bytes.equals(before[i]), 'covered marker ' + i).toBe(true);
  };
  await compare();
  for (const button of await page.locator('.marker').all()) {
    await button.click();
    await expect(button).toHaveAttribute('data-clicked', 'yes');
  }
  // Controls can also be siblings of the video in the same container.
  await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>('.video-player__overlay')!;
    document.querySelector('.video-player__container')!.append(panel);
    panel.style.zIndex = '2';
  });
  await compare();
  await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>('.video-player__overlay')!;
    document.querySelector('.pause-poster')!.remove();
    panel.style.zIndex = 'auto';
    document.querySelector('video')!.dispatchEvent(new Event('pause'));
  });
  await compare();
  expect(issues).toEqual([]);
});

test('keeps paused strips inside video-ref below nested Twitch controls and the live indicator', { tag: '@preview' }, async ({
  page,
}) => {
  const issues = await setup(page, true);
  const ref = page.locator('.video-ref');
  const lights = ref.locator('canvas[data-ffz-ambient]');
  await expect(lights).toHaveCount(2);
  await expect(lights.first()).toBeVisible();
  // A second, hidden control group outside video-ref is not the visible HUD.
  await ref.evaluate((el) => {
    const panel = document.createElement('div');
    panel.className = 'video-player__default-player';
    panel.style.cssText = 'position:absolute;inset:0';
    panel.innerHTML = `<div class="video-player__overlay" style="position:absolute;inset:0">
      <div class="player-overlay-background" style="position:absolute;inset:0;background:linear-gradient(#0005,transparent,#0005)"></div>
      <div class="tw-transition"><div class="top-bar"><span class="tw-channel-status-text-indicator" style="position:absolute;right:12px;top:14px;background:red;color:white">LIVE</span></div></div>
      <div class="tw-transition"><div class="player-controls" data-a-target="player-controls">
       <button data-a-target="player-play-pause-button" style="position:absolute;bottom:8px;left:8px;background:white">Play</button>
       <button data-a-target="player-fullscreen-button" style="position:absolute;bottom:8px;right:8px;background:white">Full</button>
      </div></div>
    </div>`;
    el.append(panel);
    const hidden = panel.querySelector('.player-controls')!.cloneNode(true) as HTMLElement;
    hidden.hidden = true;
    el.after(hidden);
  });
  const markers = ref.locator('.tw-channel-status-text-indicator,button');
  await expect(markers).toHaveCount(3);
  const shots = () => Promise.all([0, 1, 2].map((i) => markers.nth(i).screenshot()));
  const initial = await shots();
  const check = async () => {
    await page.waitForTimeout(100);
    const after = await shots();
    for (const [i, bytes] of after.entries())
      expect(bytes.equals(initial[i]), 'covered marker ' + i).toBe(true);
    await expect(lights).toHaveCount(2);
    expect(
      await ref.evaluate((el) => {
        const v = el.querySelector('video')!;
        const a = v.nextElementSibling;
        const b = a?.nextElementSibling;
        return (
          !!a?.querySelector('[data-ffz-ambient]') &&
          !!b?.querySelector('[data-ffz-ambient]') &&
          !!b.nextElementSibling?.classList.contains('video-player__default-player')
        );
      }),
    ).toBe(true);
  };
  await page.locator('video').evaluate((v) => (v as HTMLVideoElement).pause());
  await check();
  await ref.evaluate((el) => {
    const panel = el.querySelector('.video-player__default-player')!;
    panel.replaceWith(panel.cloneNode(true));
    el.querySelector('video')!.style.opacity = '0';
  });
  await check();
  await ref.evaluate((el) => {
    el.querySelector('video')!.style.opacity = '1';
  });
  await page.locator('video').evaluate((v) => (v as HTMLVideoElement).play());
  await check();
  expect(issues).toEqual([]);
});

test('restores panel glow after an in-page channel transition without resizing the player', async ({ page }) => {
  const issues = await setup(page);
  await page.evaluate(() => {
    const player = document.querySelector('.video-player__container') as HTMLElement;
    const wrapper = document.createElement('div');
    wrapper.id = 'stream-info-wrapper';
    wrapper.innerHTML = '<section id="live-channel-stream-information" style="width:800px;height:80px">First channel</section>';
    player.after(wrapper);
    (window as any).setOption('', false);
    (window as any).setOption('panel', true);
  });
  const panel = page.locator('#live-channel-stream-information');
  const wrapper = page.locator('#stream-info-wrapper');
  const glow = panel.locator('[data-ffz-ambient-panel]');
  await expect(glow.locator('canvas')).toBeVisible();

  // Twitch can reuse the information section inside a temporary hidden wrapper.
  await page.evaluate(() => {
    (document.querySelector('#stream-info-wrapper') as HTMLElement).style.visibility = 'hidden';
    history.pushState({}, '', '/secondchannel');
  });
  await expect(glow).toHaveCount(0);
  await panel.evaluate((section) => { section.textContent = 'Second channel'; });
  await wrapper.evaluate((el) => { el.style.visibility = 'visible'; });
  await expect(glow.locator('canvas')).toBeVisible({ timeout: 2000 });

  // A React content update may replace the children of the same section.
  await panel.evaluate((section) => { section.textContent = 'Updated stream title'; });
  await expect(glow).toHaveCount(1, { timeout: 2000 });
  await expect(glow.locator('canvas')).toBeVisible();
  expect(issues).toEqual([]);
});

test('keeps the same panel glow while a sidebar card opens an accessibility dialog', async ({ page }) => {
  const issues = await setup(page);
  await page.evaluate(() => {
    const root = document.querySelector('main')!;
    const panel = document.createElement('section');
    panel.id = 'live-channel-stream-information';
    panel.style.cssText = 'width:800px;height:80px';
    root.append(panel);
    const sidebar = document.createElement('aside');
    sidebar.style.cssText = 'position:absolute;left:825px;top:50px';
    sidebar.innerHTML = '<button>Another channel</button>';
    root.append(sidebar);
    sidebar.addEventListener('mouseenter', () => {
      const dialog = document.createElement('div');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'false');
      dialog.textContent = 'Channel information';
      document.body.append(dialog);
      root.setAttribute('aria-hidden', 'true');
    });
    sidebar.addEventListener('mouseleave', () => {
      root.removeAttribute('aria-hidden');
      document.querySelector('[role="dialog"]')?.remove();
    });
    (window as any).setOption('', false);
    (window as any).setOption('panel', true);
  });
  const glow = page.locator('[data-ffz-ambient-panel]');
  await expect(glow.locator('canvas')).toBeVisible();
  const initial = await glow.elementHandle();
  const frameCount = () => page.evaluate(() => Number(document.documentElement.dataset.frames));
  const frames = await frameCount();
  await page.getByRole('button', { name: 'Another channel' }).hover();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('aria-hidden', 'true');
  await expect.poll(frameCount).toBeGreaterThan(frames + 3);
  expect(await glow.evaluate((e, before) => e === before, initial!)).toBe(true);
  await page.mouse.move(700, 40);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(glow.locator('canvas')).toBeVisible();
  expect(issues).toEqual([]);
});


test('honors an existing panel opt-out in the stable build', async ({ page }) => {
  const issues = await setup(page, false, false);
  await page.evaluate(() => {
    const panel = document.createElement('section');
    panel.id = 'live-channel-stream-information';
    panel.style.cssText = 'width:800px;height:100px';
    document.querySelector('.video-player__container')!.after(panel);
  });
  const panel = page.locator('[data-ffz-ambient-panel="ffz-extra"]');
  await expect(page.locator('canvas[data-ffz-ambient="ffz-extra"]')).toHaveCount(2);
  await expect(panel).toHaveCount(0);
  await page.evaluate(() => (window as any).setOption('panel', true));
  await expect(panel.locator('canvas')).toBeVisible();
  expect(issues).toEqual([]);
});

test('all glow regions follow the FFZ pause and buffering setting and stop sampling in hidden tabs', async ({ page }) => {
  const issues = await setup(page);
  const stage = page.locator('.video-player__container');
  await stage.evaluate((el) => {
    const panel = document.createElement('section');
    panel.id = 'live-channel-stream-information';
    panel.style.cssText = 'width:800px;height:100px';
    el.after(panel);
    el.before(Object.assign(document.createElement('nav'), {
      className: 'top-nav',
      style: 'position:absolute;top:0;left:0;width:1100px;height:8px',
    }));
    el.after(Object.assign(document.createElement('aside'), {
      className: 'stream-chat',
      style: 'position:absolute;top:8px;left:808px;width:300px;height:360px',
    }));
    const profile = window.FrankerFaceZ!.get()!.settings.__profiles![0];
    profile.set('ffz-extra.ambient.power.header', 0);
    profile.set('ffz-extra.ambient.power.chat', 15);
  });
  const strip = page.locator('[data-ffz-ambient-clip]').first();
  const panel = page.locator('[data-ffz-ambient-panel]');
  const header = page.locator('[data-ffz-ambient-region][data-zone="header"]');
  const chat = page.locator('[data-ffz-ambient-region][data-zone="chat"]');
  const regions = [strip, panel, header, chat];
  for (const region of regions) {
    await expect(region.locator('canvas')).toBeVisible();
    await expect(region).toHaveCSS('opacity', '1');
  }
  await page.evaluate(() => (window as any).setOption('brightness', 65));
  for (const region of regions) await expect(region).toHaveCSS('opacity', '0.65');
  const pinned = await panel.elementHandle();
  await page.evaluate(() => (window as any).setPlayerFade(true));
  const fading = 'grayscale(0.25) brightness(0.5)';
  await stage.evaluate((el) => (el.dataset.buffering = 'true'));
  for (const region of regions) await expect(region).toHaveCSS('filter', fading);
  await stage.evaluate((el) => (el.dataset.buffering = 'false'));
  for (const region of regions) await expect(region).toHaveCSS('filter', 'none');
  const video = page.locator('video');
  await video.evaluate((el: HTMLVideoElement) => el.pause());
  for (const region of regions) await expect(region).toHaveCSS('filter', fading);
  await page.evaluate(() => (window as any).setPlayerFade(false));
  for (const region of regions) await expect(region).toHaveCSS('filter', 'none');
  await video.evaluate((el: HTMLVideoElement) => el.play());
  await page.evaluate(() => (window as any).setPlayerFade(true));
  for (const region of regions) await expect(region).toHaveCSS('filter', 'none');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const frames = page.locator('html');
  const held = await frames.getAttribute('data-frames');
  await page.waitForTimeout(200);
  await expect(frames).toHaveAttribute('data-frames', held!);
  expect(await panel.evaluate((el, prev) => el === prev, pinned!)).toBe(true);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'visibilityState');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(async () => Number(await frames.getAttribute('data-frames'))).toBeGreaterThan(Number(held));
  expect(await panel.evaluate((el, prev) => el === prev, pinned!)).toBe(true);
  expect(issues).toEqual([]);
});

test('extends the preview glow to the page and restores each zone independently', async ({ page }) => {
  const issues = await setup(page);
  await page.evaluate(() => {
    const player = document.querySelector('.video-player__container')!;
    (player as HTMLElement).style.cssText += ';margin-left:96px;margin-top:52px';
    const w = window as any;
    w.glowColors = ['#3060ff', '#3060ff'];
    w.setOption('dim', 0);
    w.setOption('smooth', 0);
    window.FrankerFaceZ!.get()!.settings.__profiles![0].set('ffz-extra.ambient.chat-width', 100);
    player.insertAdjacentHTML('beforebegin',
      '<nav class="top-nav" style="position:absolute;top:0;left:0;width:1200px;height:52px">' +
      '<div class="top-nav__menu" style="height:52px;background:#0c0c0c"><input aria-label="Search"></div></nav>' +
      '<aside class="side-nav" style="position:absolute;left:0;top:52px;width:100px;height:360px"><button>Channel</button></aside>');
    player.insertAdjacentHTML('afterend',
      '<section id="live-channel-stream-information" style="margin-left:96px;width:800px;height:100px">Title</section>' +
      '<aside class="stream-chat" style="position:absolute;left:904px;top:52px;width:300px;height:360px;background:#0c0c0c">' +
      '<section class="chat-room" style="height:100%;background:#0c0c0c"><input aria-label="Message"></section></aside>');
    player.insertAdjacentHTML('beforeend',
      '<div class="player-controls__right-control-group" style="position:absolute;right:0;bottom:0">' +
      '<button data-a-target="player-theatre-mode-button">Theater</button></div>');
  });
  const region = (name: string) => page.locator('[data-ffz-ambient-region][data-zone="' + name + '"]');
  for (const zone of ['chat', 'header']) await expect(region(zone)).toBeVisible();
  await expect(region('sidebar')).toBeVisible();
  await expect(region('chat')).toHaveCSS('width', '90px');
  await expect(region('header')).toHaveCSS('left', '0px');
  await expect(region('header')).toHaveCSS('width', '994px');
  const chat = page.locator('.stream-chat');
  const chatColors = () => bluePixels(page, chat, [[5, 165], [43, 165], [93, 165], [120, 165]]);
  await expect.poll(async () => (await chatColors())[0]).toBeGreaterThan(19);
  const [near, middle, end, outside] = await chatColors();
  expect(near).toBeGreaterThan(middle);
  expect(middle).toBeGreaterThan(end);
  expect(end).toBeLessThanOrEqual(13);
  expect(outside).toBeLessThanOrEqual(13);
  const navigation = page.locator('.top-nav');
  const [leftEdge, aboveSidebar, nearPlayer, center, inside, overChat, farther, outsideChat] =
    await bluePixels(page, navigation, [[2, 47], [55, 47], [105, 47], [500, 47],
      [890, 47], [922, 47], [966, 47], [999, 47]]);
  expect(leftEdge).toBeGreaterThan(13);
  expect(aboveSidebar).toBeGreaterThan(leftEdge + 3);
  expect(nearPlayer).toBeGreaterThan(aboveSidebar);
  const [leftBar] = await bluePixels(page, page.locator('.video-player__container'), [[1, 2]]);
  expect(Math.abs(nearPlayer - leftBar)).toBeLessThanOrEqual(18);
  expect(center).toBeGreaterThan(19);
  expect(overChat).toBeGreaterThan(inside * 0.55);
  expect(overChat).toBeGreaterThan(farther);
  expect(farther).toBeGreaterThan(outsideChat);
  expect(outsideChat).toBeLessThanOrEqual(13);

  await page.evaluate(() => (window as any).setOption('chat', false));
  await expect(region('chat')).toHaveCount(0);
  await expect(region('header')).toHaveCSS('width', '994px');
  const [activeHeader, offChat] = await bluePixels(page, navigation, [[922, 47], [999, 47]]);
  expect(Math.abs(activeHeader - overChat)).toBeLessThanOrEqual(2);
  expect(offChat).toBeLessThanOrEqual(13);
  await page.evaluate(() => (window as any).setOption('chat', true));
  await page.getByRole('textbox', { name: 'Search' }).fill('Twitch');
  await page.getByRole('textbox', { name: 'Message' }).fill('Test chat');

  await chat.evaluate(el => { el.style.width = '400px'; });
  await expect(region('chat')).toHaveCSS('width', '120px');
  await expect(region('header')).toHaveCSS('width', '1024px');
  await chat.evaluate(el => { el.style.width = '300px'; });
  const sidebar = page.locator('.side-nav');
  const shade = sidebar.locator('[data-ffz-ambient-shade]');
  await expect(shade).toHaveCSS('opacity', '0.3');
  await sidebar.hover();
  await expect(shade).toHaveCSS('opacity', '0');
  await page.getByRole('textbox', { name: 'Message' }).hover();
  await expect(shade).toHaveCSS('opacity', '0.3');
  await page.getByRole('textbox', { name: 'Search' }).focus();
  await page.keyboard.press('Tab');
  await expect(sidebar.getByRole('button')).toBeFocused();
  await expect(shade).toHaveCSS('opacity', '0');
  await page.keyboard.press('Tab');
  await expect(shade).toHaveCSS('opacity', '0.3');
  await page.evaluate(() => (window as any).setOption('dim-sidebar', false));
  await expect(shade).toHaveCount(0);
  await expect(region('sidebar')).toBeVisible();
  await page.evaluate(() => (window as any).setOption('dim-sidebar', true));
  await expect(shade).toHaveCSS('opacity', '0.3');

  await expect(region('chat')).toHaveCSS('width', '90px');
  await expect(region('header')).toHaveCSS('width', '994px');

  await page.evaluate(() => (window as any).setTheater(true));
  await expect(region('chat')).toBeVisible();
  await expect(region('header')).toHaveCount(0);
  await expect(region('sidebar')).toHaveCount(0);
  await expect(shade).toHaveCount(0);
  await expect(page.locator('[data-ffz-ambient-panel]')).toHaveCount(0);
  await page.evaluate(() => (window as any).setTheater(false));

  const toggle = page.getByRole('button', { name: 'Ambient lighting' });
  const tooltip = page.locator('[data-ffz-ambient-control] [role="tooltip"]');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).not.toHaveAttribute('title');
  await expect(toggle).toHaveCSS('border-radius', '50%');
  await page.mouse.move(0, 0);
  await page.getByRole('textbox', { name: 'Search' }).focus();
  await expect(tooltip).toBeHidden();
  await toggle.hover();
  await expect(tooltip).toHaveText('Ambient lighting');
  await expect(tooltip).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(tooltip).toBeHidden();
  await page.getByRole('button', { name: 'Theater' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(toggle).toBeFocused();
  await expect(tooltip).toBeVisible();
  await page.getByRole('textbox', { name: 'Search' }).focus();
  await expect(tooltip).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-ffz-ambient-clip], [data-ffz-ambient-region], [data-ffz-ambient-panel]')).toHaveCount(0);
  await toggle.click();
  await expect(region('chat')).toHaveCSS('width', '90px');
  await expect(page.locator('[data-ffz-ambient-panel]')).toBeVisible();
  for (const zone of ['', 'horizontal', 'panel', 'chat', 'header', 'sidebar-glow'])
    await page.evaluate(key => (window as any).setOption(key, false), zone);
  await expect(page.locator('[data-ffz-ambient-clip], [data-ffz-ambient-region], [data-ffz-ambient-panel]')).toHaveCount(0);
  await expect(shade).toBeVisible();
  const frames = await page.locator('html').getAttribute('data-frames');
  await page.waitForTimeout(200);
  await expect(page.locator('html')).toHaveAttribute('data-frames', frames!);
  await page.evaluate(() => (window as any).setOption('button', false));
  await expect(toggle).toHaveCount(0);
  await expect(tooltip).toHaveCount(0);
  expect(issues).toEqual([]);
});

test('the player button inherits the FFZ tooltip colors when the theme changes', { tag: '@preview' }, async ({ page }) => {
  await setup(page, true);
  await page.addStyleTag({ content: `
    :root { --color-background-tooltip: #fff; --color-text-tooltip: #0e0e10; }
    :root.tw-root--theme-light { --color-background-tooltip: #18181b; --color-text-tooltip: #fff; }
    .ffz-il-tooltip {
      background-color: var(--color-background-tooltip);
      color: var(--color-text-tooltip);
    }
  ` });
  await page.locator('.video-player__container').evaluate(player => {
    player.insertAdjacentHTML('beforeend', '<div class="player-controls__right-control-group"></div>');
  });
  await page.getByRole('button', { name: 'Ambient lighting' }).hover();
  const tooltip = page.getByRole('tooltip', { name: 'Ambient lighting' });
  await expect(tooltip).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(tooltip).toHaveCSS('color', 'rgb(14, 14, 16)');
  await page.locator('html').evaluate(root => root.classList.add('tw-root--theme-light'));
  await expect(tooltip).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await expect(tooltip).toHaveCSS('color', 'rgb(255, 255, 255)');
});

test('shows glow through live chat wrappers styled after the canvas is mounted', async ({ page }) => {
  const issues = await setup(page);
  await page.evaluate(() => {
    const w = window as any;
    w.glowColors = ['#3060ff', '#3060ff'];
    w.setOption('dim', 0);
    w.setOption('smooth', 0);
    document.querySelector('.video-player__container')!.insertAdjacentHTML('afterend', `
      <aside class="stream-chat" style="position:absolute;left:808px;top:8px;width:300px;height:360px;background:#18181b">
        <section class="chat-room" style="height:100%;background:#18181b">
          <div class="chat-room__content" style="height:100%">
            <div class="chat-list--default" style="height:100%;background:#18181b">
              <div class="Layout-sc-1xcs6mc-0 InjectLayout-sc-1i43xsx-0 cEeCjq" style="height:100%">
                <div class="scrollable-area" data-a-target="chat-scroller"
                     style="height:100%;background-image:linear-gradient(#18181b,#18181b)">
                  <div class="chat-scrollable-area__message-container" style="height:100%;background:#18181b">
                    <div class="chat-line__message" style="background:#292932">Styled chat message</div>
                    <input aria-label="Message">
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </aside>`);
  });
  const chat = page.locator('.stream-chat');
  const imageColor = async () => (await bluePixels(page, chat, [[5, 165]]))[0];
  await expect.poll(imageColor).toBeGreaterThan(35);
  const clip = chat.locator('[data-zone="chat"]');
  const original = await clip.elementHandle();
  // Reproduce a background added to Twitch's anonymous chat layout wrapper.
  await page.addStyleTag({ content: `
    .stream-chat .chat-list--default > .cEeCjq { background: #18181b !important; }
  ` });
  await expect(chat.locator('.cEeCjq')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect.poll(imageColor).toBeGreaterThan(35);
  expect(await clip.evaluate((element, previous) => element === previous, original)).toBe(true);
  await expect(chat.locator('.chat-line__message')).toHaveCSS('background-color', 'rgb(41, 41, 50)');
  await chat.getByRole('textbox', { name: 'Message' }).fill('chat input');

  await page.evaluate(() => (window as any).setOption('chat', false));
  await expect(chat.locator('[data-zone="chat"]')).toHaveCount(0);
  await expect(chat.locator('.chat-list--default')).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await expect(chat.locator('.cEeCjq')).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await expect(chat.locator('[data-a-target="chat-scroller"]')).toHaveCSS('background-image', /linear-gradient/);
  await expect.poll(async () => Math.abs((await imageColor()) - 27)).toBeLessThanOrEqual(1);
  expect(issues).toEqual([]);
});

test('lights the rotating chat leaderboard after advancing past a promotion', async ({ page }) => {
  const issues = await setup(page);
  await page.evaluate(() => {
    const w = window as any;
    w.glowColors = ['#3060ff', '#3060ff'];
    w.setOption('dim', 0);
    w.setOption('smooth', 0);
    document.querySelector('.video-player__container')!.insertAdjacentHTML('afterend', `
      <aside class="stream-chat" style="position:absolute;left:808px;top:8px;width:300px;height:360px;background:#18181b">
        <section class="chat-room" style="height:100%">
          <div class="chat-room__content" style="height:100%;--color-background-base:#18181b;--color-background-alt:#45424d">
            <div id="chat-promotion" style="height:30px;background:var(--color-background-alt)">
              <button id="bonus">Bonus Round</button>
              <button id="next-leaderboard" hidden>Next leaderboard</button>
            </div>
            <template id="ranking-template">
              <div id="leaderboard-shell" style="height:80px;background:var(--color-background-base)">
                <div id="leaderboard-inner" style="height:100%;background:#18181b">
                  <button id="leaderboard-title" style="margin-left:24px;background:#18181b">Rank
                    <span class="channelLeaderboardHeaderRotating__users--MXQ0V">Top gifters</span>
                  </button>
                  <button id="leaderboard-arrow" style="background:#34323a">Next</button>
                </div>
              </div>
              <div id="leaderboard-expanded" hidden style="height:110px;background:#18181b">
                <div class="scrollable-area bitsLeaderboardExpanded__scrollable--ZFd5c">
                  <div>Weekly Top Gifters</div>
                  <button id="gift-sub" style="background:#9147ff">Gift 1 sub</button>
                </div>
              </div>
            </template>
            <div class="community-highlight" style="background:#5735a8">Pinned announcement</div>
          </div>
        </section>
      </aside>`);
    const next = document.querySelector<HTMLButtonElement>('#next-leaderboard')!;
    document.querySelector('#bonus')!.addEventListener('click', () => { next.hidden = false; });
    next.addEventListener('click', () => {
      const template = document.querySelector<HTMLTemplateElement>('#ranking-template')!;
      template.after(template.content.cloneNode(true));
      document.querySelector('#leaderboard-arrow')!.addEventListener('click', () => {
        const summary = document.querySelector('[class*="channelLeaderboardHeaderRotating__users--"]')!;
        const ticker = document.createElement('span');
        ticker.className = 'marqueeAnimation--RVNWa';
        ticker.innerHTML = '<span class="bitsLeaderboardExpandedTopThreeEntry--cmhnc">Top clips</span>';
        summary.replaceWith(ticker);
      }, { once: true });
      document.querySelector('#leaderboard-title')!.addEventListener('click', () => {
        document.querySelector<HTMLElement>('#leaderboard-shell')!.hidden = true;
        document.querySelector<HTMLElement>('#leaderboard-expanded')!.hidden = false;
      }, { once: true });
    }, { once: true });
  });
  await page.addStyleTag({ content: '#leaderboard-title:hover { background: #423952 !important; }' });
  const chat = page.locator('.stream-chat');
  const glow = chat.locator('[data-zone="chat"]');
  await expect(glow).toHaveCSS('width', '90px');
  await chat.getByRole('button', { name: 'Bonus Round' }).click();
  await chat.getByRole('button', { name: 'Next leaderboard' }).click();
  await page.mouse.move(20, 560);
  const shell = chat.locator('#leaderboard-shell');
  const inner = chat.locator('#leaderboard-inner');
  const title = chat.locator('#leaderboard-title');
  await expect(shell).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(inner).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(title).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const colors = () => bluePixels(page, chat, [[5, 81], [99, 81]]);
  await expect.poll(async () => (await colors())[0]).toBeGreaterThan(35);
  expect((await colors())[1]).toBeLessThanOrEqual(28);
  await expect(chat.locator('#chat-promotion')).toHaveCSS('background-color', 'rgb(69, 66, 77)');
  await expect(chat.locator('#leaderboard-arrow')).toHaveCSS('background-color', 'rgb(52, 50, 58)');
  await expect(chat.locator('.community-highlight')).toHaveCSS('background-color', 'rgb(87, 53, 168)');
  await chat.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(chat.getByText('Top clips', { exact: true })).toBeVisible();
  await expect(shell).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(inner).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect.poll(async () => (await colors())[0]).toBeGreaterThan(35);
  await title.hover();
  await expect(title).toHaveCSS('background-color', 'rgb(66, 57, 82)');
  // Opening the ranking replaces the rotating header with a separate scroller.
  await title.click();
  const expanded = chat.locator('#leaderboard-expanded');
  await expect(expanded).toBeVisible();
  await expect(expanded).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(chat.locator('#gift-sub')).toHaveCSS('background-color', 'rgb(145, 71, 255)');
  await expect.poll(async () => (await colors())[0]).toBeGreaterThan(35);
  await page.evaluate(() => (window as any).setOption('chat', false));
  await expect(glow).toHaveCount(0);
  await expect(shell).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await expect(inner).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await expect(expanded).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  expect(issues).toEqual([]);
});

for (const cssBlur of [false, true]) {
  const path = cssBlur ? '/videos/123' : '/example';
  const name = cssBlur ? 'a VOD using CSS blur' : 'a stream using canvas blur';
  test(`joins the header and description glow to the chat on ${name}`, { tag: '@preview' }, async ({ page }) => {
    await page.setViewportSize({ width: 1250, height: 720 });
    if (cssBlur) await page.addInitScript(() => {
      Object.defineProperty(CanvasRenderingContext2D.prototype, 'filter', {
        configurable: true,
        get: () => 'none',
        set: () => {},
      });
    });
    const issues = await setup(page, true, undefined, path);
    const panelSelector = cssBlur ? '.video-info-bar' : '#live-channel-stream-information';
    await page.evaluate((vod) => {
      document.body.style.cssText = 'margin:0;min-height:700px;background:#18181b';
      const media = document.querySelector<HTMLElement>('.video-player__container')!;
      media.style.cssText += ';position:absolute;top:52px;left:50px;width:640px';
      media.insertAdjacentHTML('afterend', `
        <nav class="top-nav" style="position:absolute;inset:0 0 auto;height:52px">
          <div class="top-nav__menu" style="height:100%;background:#18181b">
            <button data-a-target="user-menu-toggle" aria-label="Profile" style="position:absolute;right:8px">
              <div style="background:#18181b"><span class="tw-avatar" style="background:inherit">P</span></div>
            </button>
          </div>
        </nav>
        <section ${vod ? 'class="video-info-bar"' : 'id="live-channel-stream-information"'}
          style="position:absolute;left:50px;top:412px;width:640px;height:58px;background:#24242a">
          <button>Follow</button>
        </section>
        <aside class="${vod ? 'video-chat' : 'stream-chat'}"
          style="position:absolute;left:690px;top:52px;width:340px;height:608px;background:#18181b">
          <div class="${vod ? 'video-chat__message-list-wrapper' : 'chat-room'}"
            style="height:100%;background:#18181b"></div>
        </aside>`);
      const w = window as any;
      w.glowColors = ['#3060ff', '#3060ff'];
      w.setOption('dim', 0);
      w.setOption('smooth', 0);
      w.setOption('saturation', 100);
      w.setOption('panel', true);
    }, cssBlur);
    const header = page.locator('[data-ffz-ambient-region][data-zone="header"]');
    const chat = page.locator('[data-ffz-ambient-region][data-zone="chat"]');
    const panel = page.locator(panelSelector);
    const under = panel.locator('[data-ffz-ambient-panel]');
    const avatar = page.locator('[data-a-target="user-menu-toggle"] > div');
    await expect(header).toHaveCSS('width', '792px');
    await expect(chat).toHaveCSS('width', '102px');
    await expect(avatar).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(page.getByRole('button', { name: 'Profile' })).toBeEnabled();
    await expect(under).toHaveCSS('height', '96px');
    await expect(under).toHaveCSS('background-image', /rgb\(36, 36, 42\) 58px/);
    await expect(panel).toHaveCSS('height', '58px');
    await expect(page.getByRole('button', { name: 'Follow' })).toBeEnabled();
    const colors = () => bluePixels(page, page.locator('body'), [
      [710, 49], [710, 54], [755, 49], [755, 54], [800, 49], [800, 54],
      [688, 477], [692, 477], [688, 512], [692, 512],
      [460, 469], [460, 470],
    ]);
    await expect.poll(async () => (await colors())[6]).toBeGreaterThan(36);
    const [headNear, chatNear, headTail, chatTail, headOutside, chatOutside,
      description, chatBottom, descriptionEnd, chatEnd, beforeEdge, afterEdge] = await colors();
    expect(headNear).toBeGreaterThan(headTail);
    expect(chatNear).toBeGreaterThan(chatTail);
    expect(Math.abs(headTail - chatTail)).toBeLessThanOrEqual(10);
    for (const background of [headOutside, chatOutside, descriptionEnd, chatEnd]) {
      expect(Math.abs(background - 27)).toBeLessThanOrEqual(1);
    }
    expect(Math.abs(description - chatBottom)).toBeLessThanOrEqual(16);
    expect(Math.abs(beforeEdge - afterEdge)).toBeLessThanOrEqual(6);

    await page.evaluate(() => (window as any).setOption('header', false));
    await expect(avatar).toHaveCSS('background-color', 'rgb(24, 24, 27)');
    await expect(chat).toBeVisible();
    await expect(under).toHaveCSS('height', '96px');
    await page.evaluate(() => (window as any).setOption('chat', false));
    await expect(under).toHaveCSS('height', '96px');
    await expect(under).toBeVisible();
    expect(issues).toEqual([]);
  });
}

test('crops the header without shortening the halo when the chat is closed', { tag: '@preview' }, async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 650 });
  const issues = await setup(page, true);
  await page.evaluate(() => {
    const media = document.querySelector<HTMLElement>('.video-player__container')!;
    media.style.cssText += ';position:absolute;left:60px;top:52px;width:640px';
    media.insertAdjacentHTML('beforebegin', `
      <nav class="top-nav" style="position:absolute;top:0;left:0;width:1000px;height:52px">
        <div class="top-nav__menu" style="height:100%;background:#18181b"></div>
      </nav>`);
    const w = window as any;
    w.glowColors = ['#3060ff', '#3060ff'];
    w.setOption('dim', 0);
    w.setOption('smooth', 0);
  });
  const navigation = page.locator('.top-nav');
  const glow = navigation.locator('[data-zone="header"]');
  await expect(glow).toHaveCSS('width', '1000px');
  const wide = () => bluePixels(page, navigation, [[62, 48], [692, 48], [740, 48], [990, 48]]);
  await expect.poll(async () => (await wide())[2]).toBeGreaterThan(60);
  const [left, right, beyondPlayer, far] = await wide();
  expect(left).toBeGreaterThan(70);
  expect(right).toBeGreaterThan(beyondPlayer);
  expect(far).toBeLessThanOrEqual(28);

  await navigation.evaluate((nav: HTMLElement) => {
    nav.style.left = '59px';
    nav.style.width = '644px';
  });
  await expect(glow).toHaveCSS('width', '644px');
  await expect(glow).toHaveCSS('mask-image', 'none');
  const [nearLeft, nearRight] = await bluePixels(page, navigation, [[3, 48], [633, 48]]);
  expect(Math.abs(nearLeft - left)).toBeLessThanOrEqual(5);
  expect(Math.abs(nearRight - right)).toBeLessThanOrEqual(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1100);
  expect(issues).toEqual([]);
});

test('lights the collapsed and expanded channel sidebar independently of dimming', { tag: '@preview' }, async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 680 });
  const issues = await setup(page, true);
  await page.addStyleTag({ content: 'html .side-nav__overlay-wrapper { background-color: #26262c !important; }' });
  await page.evaluate(() => {
    const media = document.querySelector<HTMLElement>('.video-player__container')!;
    media.style.cssText += ';position:absolute;top:50px;left:50px;width:640px';
    media.insertAdjacentHTML('beforebegin', `
      <aside class="side-nav side-nav--collapsed" data-a-target="side-nav-bar-collapsed"
        style="position:absolute;top:50px;left:0;width:50px;height:520px;background:#26262c">
        <button>Toggle channels</button>
        <div>
          <div class="side-nav__overlay-wrapper" style="position:absolute;inset:26px 0 0">
            <div class="side-nav__scrollable_content">
              <a href="#channel">A channel</a>
            </div>
          </div>
        </div>
      </aside>`);
    const sidebar = document.querySelector<HTMLElement>('.side-nav')!;
    sidebar.querySelector('button')!.addEventListener('click', () => {
      const collapsed = sidebar.classList.toggle('side-nav--collapsed');
      sidebar.dataset.aTarget = collapsed ? 'side-nav-bar-collapsed' : 'side-nav-bar-expanded';
      media.style.left = sidebar.style.width = collapsed ? '50px' : '240px';
    });
    const w = window as any;
    w.glowColors = ['#3060ff', '#3060ff'];
    w.setOption('dim', 0);
    w.setOption('smooth', 0);
    w.setOption('header', false);
    w.setOption('dim-sidebar', false);
  });
  const sidebar = page.locator('.side-nav');
  const glow = sidebar.locator('[data-ffz-ambient-region][data-zone="sidebar"]');
  const shade = sidebar.locator('[data-ffz-ambient-shade]');
  const overlay = sidebar.locator('.side-nav__overlay-wrapper');
  const toggle = sidebar.getByRole('button', { name: 'Toggle channels' });
  await expect(glow).toHaveCSS('width', '50px');
  await expect(glow).toHaveCSS('pointer-events', 'none');
  await expect(overlay).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(shade).toHaveCount(0);
  await expect.poll(async () => (await bluePixels(page, sidebar, [[46, 165]]))[0]).toBeGreaterThan(75);

  await toggle.click();
  await expect(glow).toHaveCSS('width', '240px');
  const expandedColors = () => bluePixels(page, sidebar, [[12, 165], [110, 165], [232, 165]]);
  await expect.poll(async () => (await expandedColors())[2]).toBeGreaterThan(75);
  const [far, middle, near] = await expandedColors();
  expect(near).toBeGreaterThan(middle + 20);
  expect(middle).toBeGreaterThan(far + 12);
  await sidebar.getByRole('link', { name: 'A channel' }).click();
  await expect(glow).toBeVisible();

  await page.evaluate(() => (window as any).setOption('dim-sidebar', true));
  await expect(shade).toHaveCount(1);
  await expect(glow).toBeVisible();
  await page.evaluate(() => (window as any).setOption('sidebar-glow', false));
  await expect(glow).toHaveCount(0);
  await expect(overlay).toHaveCSS('background-color', 'rgb(38, 38, 44)');
  await expect(shade).toHaveCount(1);
  await page.evaluate(() => (window as any).setOption('sidebar-glow', true));
  await toggle.click();
  await expect(glow).toHaveCSS('width', '50px');
  await expect(overlay).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.locator('.video-player__container').evaluate((player: HTMLElement) => { player.style.left = '0'; });
  await expect(glow).toHaveCount(0);
  expect(issues).toEqual([]);
});

test('keeps the docked player against the chat while Twitch updates the sidebar width', async ({ page }) => {
  const issues = await setup(page);
  await page.evaluate(() => {
    const media = document.querySelector<HTMLElement>('.video-player__container')!;
    const area = document.createElement('div');
    area.className = 'root-scrollable__wrapper';
    area.style.cssText = 'position:absolute;left:50px;right:0;top:8px;height:360px';
    const column = document.createElement('aside');
    column.className = 'right-column right-column--beside';
    column.style.cssText = 'position:absolute;right:0;width:300px;top:8px;height:360px';
    column.innerHTML = '<div class="channel-root__right-column--expanded" style="height:100%">' +
      '<div class="stream-chat" style="height:100%;background:#18181b"></div></div>';
    const player = document.createElement('div');
    player.className = 'persistent-player';
    player.style.cssText = 'position:absolute;left:0;top:0;height:360px;overflow:hidden';
    const rail = document.createElement('aside');
    rail.className = 'side-nav side-nav--collapsed';
    rail.style.cssText = 'position:absolute;top:8px;left:0;width:50px;height:360px';
    rail.innerHTML = '<button>Toggle sidebar</button>';
    media.before(rail, area, column);
    player.append(media);
    area.append(player);
    media.style.width = '100%';
    player.style.width = area.clientWidth - 300 + 'px';
    rail.querySelector('button')!.addEventListener('click', () => {
      const collapsed = rail.classList.toggle('side-nav--collapsed');
      area.style.left = rail.style.width = collapsed ? '50px' : '240px';
      setTimeout(() => { player.style.width = area.clientWidth - 300 + 'px'; }, 200);
    });
  });
  const player = page.locator('.persistent-player');
  const chat = page.locator('.stream-chat');
  await expect(player).toHaveAttribute('data-ffz-ambient-docked', /ffz-extra/);
  await expect(chat.locator('[data-zone="chat"]')).toHaveCSS('mask-image', /transparent|rgba\(0, 0, 0, 0\)/);
  const bounds = () => page.evaluate(() => {
    const player = document.querySelector<HTMLElement>('.persistent-player')!;
    const area = player.parentElement!;
    const button = document.querySelector<HTMLButtonElement>('.side-nav button')!;
    button.click();
    const actual = player.getBoundingClientRect().right;
    const target = document.querySelector('.stream-chat')!.getBoundingClientRect().left;
    const nativeWidth = parseFloat(player.style.width);
    return { mismatch: Math.abs(actual - target), widthDelay: Math.abs(nativeWidth - (area.clientWidth - 300)) };
  });
  const open = await bounds();
  expect(open.mismatch).toBeLessThanOrEqual(1);
  expect(open.widthDelay).toBeGreaterThan(100);
  await expect.poll(async () => player.evaluate(el => (el as HTMLElement).style.width))
    .toBe(await player.evaluate(el => el.clientWidth + 'px'));
  const closed = await bounds();
  expect(closed.mismatch).toBeLessThanOrEqual(1);
  expect(closed.widthDelay).toBeGreaterThan(100);
  await page.evaluate(() => (window as any).setTheater(true));
  await expect(player).not.toHaveAttribute('data-ffz-ambient-docked');
  expect(issues).toEqual([]);
});

test('restores the opaque chat background when Twitch overlays chat on a narrow player', { tag: '@preview' }, async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 680 });
  const issues = await setup(page, true);
  await page.evaluate(() => {
    const media = document.querySelector<HTMLElement>('.video-player__container')!;
    media.insertAdjacentHTML('beforebegin', `
      <nav class="top-nav" style="position:absolute;inset:0 0 auto;height:48px"></nav>
      <div class="root-scrollable__wrapper" style="position:absolute;inset:48px 0 auto 50px;height:360px">
        <div class="persistent-player" style="position:absolute;height:100%;overflow:hidden"></div>
      </div>
      <aside class="right-column right-column--beside" style="position:absolute;top:48px;right:0;width:300px;height:360px">
        <div class="channel-root__right-column--expanded" style="height:100%">
          <div class="stream-chat" style="height:100%;background:#18181b">
            <div class="chat-room" style="height:100%;background:#18181b">
              <button>Collapse Chat</button>
            </div>
          </div>
        </div>
      </aside>`);
    const player = document.querySelector<HTMLElement>('.persistent-player')!;
    player.append(media);
    media.style.width = '100%';
    const syncNativeWidth = () => {
      const areaWidth = player.parentElement!.clientWidth;
      player.style.width = (innerWidth <= 800 ? areaWidth : areaWidth - 300) + 'px';
    };
    syncNativeWidth();
    addEventListener('resize', syncNativeWidth);
  });
  const player = page.locator('.persistent-player');
  const chatRoom = page.locator('.chat-room');
  const chatGlow = page.locator('[data-ffz-ambient-region][data-zone="chat"]');
  const headerGlow = page.locator('[data-ffz-ambient-region][data-zone="header"]');
  await expect(player).toHaveAttribute('data-ffz-ambient-docked', /ffz-extra/);
  await expect(chatGlow).toHaveCSS('width', '90px');
  await expect(chatRoom).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  await page.setViewportSize({ width: 780, height: 680 });
  await expect(player).not.toHaveAttribute('data-ffz-ambient-docked');
  await expect(player).toHaveCSS('width', '730px');
  await expect(chatGlow).toHaveCount(0);
  await expect(chatRoom).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await expect(chatRoom.getByRole('button', { name: 'Collapse Chat' })).toBeVisible();
  await expect(headerGlow).toBeVisible();

  await page.setViewportSize({ width: 1100, height: 680 });
  await expect(player).toHaveAttribute('data-ffz-ambient-docked', /ffz-extra/);
  await expect(chatGlow).toHaveCSS('width', '90px');
  await expect(chatRoom).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  await page.evaluate(() => {
    const { setOption } = window as any;
    for (const zone of ['', 'horizontal', 'header', 'panel', 'dim-sidebar']) setOption(zone, false);
  });
  await expect(headerGlow).toHaveCount(0);
  await expect(chatGlow).toBeVisible();
  await page.locator('video').evaluate((video: HTMLVideoElement) => {
    video.pause();
    video.style.display = 'none';
  });
  await expect(chatGlow).toBeVisible();
  await page.setViewportSize({ width: 780, height: 680 });
  await expect(chatGlow).toHaveCount(0);
  await expect(chatRoom).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  expect(issues).toEqual([]);
});

test('lights the expanded Gift Sub Level details without recoloring its header or reward cards', async ({ page }) => {
  const issues = await setup(page);
  await page.evaluate(() => {
    const w = window as any;
    w.glowColors = ['#3060ff', '#3060ff'];
    w.setOption('dim', 0);
    w.setOption('smooth', 0);
    document.querySelector('.video-player__container')!.insertAdjacentHTML('afterend', `
      <aside class="stream-chat" style="position:absolute;left:808px;top:8px;width:300px;height:360px;background:#18181b">
        <section class="chat-room" style="height:100%">
          <div class="chat-room__content" style="height:100%">
            <div id="promo-header" style="height:40px;background-image:linear-gradient(#1e69ff,#1e69ff)">
              <button id="expand-gift-level">Gift Sub Level</button>
            </div>
            <template id="gift-level-template">
              <div class="flnDkl" style="height:240px;background:#18181b">
                <div class="detail--RUxhR" style="height:100%;background:#18181b">
                  <div class="card--b0ZZU" style="height:40px;background:#292930">Bonus Round</div>
                  <button id="gift-reward" style="background:#9147ff">Gift a sub</button>
                </div>
              </div>
            </template>
          </div>
        </section>
      </aside>`);
    document.querySelector('#expand-gift-level')!.addEventListener('click', () => {
      const template = document.querySelector<HTMLTemplateElement>('#gift-level-template')!;
      template.after(template.content.cloneNode(true));
    }, { once: true });
  });
  const chat = page.locator('.stream-chat');
  await chat.getByRole('button', { name: 'Gift Sub Level' }).click();
  await expect(chat.locator('.flnDkl')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(chat.locator('.detail--RUxhR')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(chat.locator('#promo-header')).toHaveCSS('background-image', /linear-gradient/);
  await expect(chat.locator('.card--b0ZZU')).toHaveCSS('background-color', 'rgb(41, 41, 48)');
  await expect(chat.locator('#gift-reward')).toHaveCSS('background-color', 'rgb(145, 71, 255)');
  await expect.poll(async () => (await bluePixels(page, chat, [[5, 165]]))[0]).toBeGreaterThan(35);
  await page.evaluate(() => (window as any).setOption('chat', false));
  await expect(chat.locator('.flnDkl')).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  expect(issues).toEqual([]);
});

test('lights the backdrop around an expanded pinned message without making the card transparent', async ({ page }) => {
  const issues = await setup(page);
  await page.evaluate(() => {
    const w = window as any;
    w.glowColors = ['#3060ff', '#3060ff'];
    w.setOption('dim', 0);
    w.setOption('smooth', 0);
    document.querySelector('.video-player__container')!.insertAdjacentHTML('afterend', `
      <aside class="stream-chat" style="position:absolute;left:808px;top:8px;width:300px;height:360px;background:#18181b">
        <section class="chat-room" style="height:100%">
          <div class="chat-room__content" style="height:100%;padding-top:35px;box-sizing:border-box">
            <div id="pinned-stack" style="background:#18181b;padding:0 10px 8px">
              <div id="pinned-transition" class="tw-transition-group" style="background:#18181b">
                <article class="community-highlight" style="background:#18181b">
                  <div class="pinned-chat__highlight-card pinned-chat__highlight-card__collapsed" style="height:70px">
                    <button aria-label="Expand pinned message">Expand</button>
                    <p>Example pinned message</p>
                  </div>
                </article>
              </div>
            </div>
            <article id="other-highlight" class="community-highlight" style="background:#5735a8">Another highlight</article>
          </div>
        </section>
      </aside>`);
    document.querySelector('button[aria-label="Expand pinned message"]')!.addEventListener('click', () => {
      const pin = document.querySelector<HTMLElement>('.pinned-chat__highlight-card')!;
      pin.classList.remove('pinned-chat__highlight-card__collapsed');
      pin.style.height = '125px';
    }, { once: true });
  });
  const chat = page.locator('.stream-chat');
  const stack = chat.locator('#pinned-stack');
  const transition = chat.locator('#pinned-transition');
  const pinned = chat.locator('.community-highlight').first();
  await expect(chat.locator('[data-zone="chat"]')).toBeVisible();
  await expect(stack).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await chat.getByRole('button', { name: 'Expand pinned message' }).click();
  await expect(stack).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(transition).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(pinned).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await expect(chat.locator('#other-highlight')).toHaveCSS('background-color', 'rgb(87, 53, 168)');
  await expect.poll(async () => (await bluePixels(page, chat, [[4, 107]]))[0]).toBeGreaterThan(35);

  await page.evaluate(() => (window as any).setOption('chat', false));
  await expect(chat.locator('[data-zone="chat"]')).toHaveCount(0);
  await expect(stack).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  await expect(transition).toHaveCSS('background-color', 'rgb(24, 24, 27)');
  expect(issues).toEqual([]);
});

test('lights the visible VOD information after direct entry and in-page navigation', async ({ page }) => {
  const issues = await setup(page, false, undefined, '/videos/2969187301');
  const appendVod = async (id: string) => page.evaluate(id => {
    const player = document.querySelector<HTMLElement>('.video-player__container')!;
    player.style.width = '640px';
    const content = document.createElement('div');
    content.className = 'channel-info-content';
    content.innerHTML = `<section id="${id}" style="height:120px;width:640px;background:rgb(14,14,16)"><h1>Recording</h1></section>
      <div style="height:50px;background:rgb(14,14,16)" class="recommendations">Next</div>`;
    player.after(content);
    const w = window as any;
    w.glowColors = ['#3060ff', '#3060ff'];
    w.setOption('dim', 0);
    w.setOption('smooth', 0);
  }, id);
  const glow = page.locator('[data-ffz-ambient-panel]');
  await page.evaluate(() => {
    const player = document.querySelector('.video-player__container')!;
    player.before(Object.assign(document.createElement('div'), { className: 'video-info-bar', hidden: true }));
  });
  await appendVod('vod-first');
  await expect(page.locator('#vod-first').locator(glow)).toBeVisible();
  await expect(page.locator('[data-ffz-ambient-clip]')).toHaveCount(0);
  const panelColors = () => bluePixels(page, page.locator('#vod-first'), [[320, 8], [320, 117]]);
  await expect.poll(async () => (await panelColors())[0]).toBeGreaterThan(24);
  expect((await panelColors())[1]).toBeLessThanOrEqual(17);
  const [recommendations] = await bluePixels(page, page.locator('.recommendations'), [[320, 5]]);
  expect(recommendations).toBeLessThanOrEqual(17);

  await page.evaluate(() => {
    document.querySelector('.channel-info-content')!.setAttribute('hidden', '');
    history.pushState({}, '', '/example');
    document.querySelector('.video-player__container')!.insertAdjacentHTML('afterend',
      '<section id="live-channel-stream-information" style="height:120px;width:640px">Live</section>');
  });
  await expect(page.locator('#live-channel-stream-information').locator(glow)).toBeVisible();
  await expect(page.locator('#vod-first').locator(glow)).toHaveCount(0);
  await page.evaluate(() => {
    document.querySelector('#live-channel-stream-information')!.remove();
    history.pushState({}, '', '/videos/2966662996');
  });
  await appendVod('vod-second');
  await expect(page.locator('#vod-second').locator(glow)).toBeVisible();
  await expect(glow).toHaveCount(1);
  await page.evaluate(() => (window as any).setOption('panel', false));
  await expect(glow).toHaveCount(0);
  expect(issues).toEqual([]);
});
