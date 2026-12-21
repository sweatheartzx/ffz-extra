import { expect, test, type Locator, type Page } from '@playwright/test';

declare const process: { env: { CHROMIUM_PATH?: string } };
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-gpu', '--disable-accelerated-video-decode'],
  },
});
async function setup(page: Page, nested = false, savedPanel?: boolean) {
  const issues: string[] = [];
  page.on('pageerror', (error) => issues.push(error.message));
  await page.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<main><div class="video-player__container" style="height:360px;width:800px;background:black"><video muted style="display:block;width:100%;height:100%;object-fit:contain"></video></div></main>',
    }),
  );
  await page.goto('https://www.twitch.tv/example');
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
    const settings = {
      get: (k: string) => settingsMap.get(k),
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
    path: nested ? 'preview/ffz-extra-preview.user.js' : 'dist/ffz-extra.user.js',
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

test('lights both regions with a shared rounded mask and supports independent visibility', async ({ page }) => {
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

  await expect(glow).toHaveCSS('width', '1000px');
  await stage.evaluate((el) => {
    el.style.width = '900px';
    (el.nextElementSibling as HTMLElement).style.width = '900px';
  });
  await expect(glow).toHaveCSS('width', '900px');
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

test('the glow uses the cached frame after pausing and pauses sampling in the background', async ({ page }) => {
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

test('a bright large halo fades into the page before the bottom of the stream panel', async ({ page }) => {
  await page.setViewportSize({ width: 1150, height: 550 });
  await setup(page, true);
  const stage = page.locator('.video-player__container');
  await stage.evaluate((el) => {
    el.style.width = '1000px';
    const panel = document.createElement('section');
    panel.id = 'live-channel-stream-information';
    panel.style.cssText = 'width:1000px;height:100px;background:rgb(14,14,16)';
    panel.innerHTML = '<div><div class="divider" style="border-top:1px solid rgba(83,83,95,0.48);height:90px"><button>Follow</button></div></div>';
    const next = document.createElement('section');
    next.id = 'below-stream-panel';
    next.style.cssText = 'width:1000px;height:32px;background:rgb(14,14,16)';
    el.after(panel, next);
    const w = window as any;
    w.glowColors = ['#3040d0', '#3040d0'];
    w.setOption('dim', 0);
    w.setOption('saturation', 100);
    w.setOption('smooth', 0);
    w.setOption('panel', true);
  });
  const panel = page.locator('#live-channel-stream-information');
  const divider = panel.locator('.divider');
  await expect(panel.locator('[data-ffz-ambient-panel] canvas')).toBeVisible();
  await expect(divider).toHaveCSS('border-top-color', 'rgba(83, 83, 95, 0.48)');

  const side = () => bluePixels(page, stage, [[70, 358], [5, 180], [40, 180], [994, 180]]);
  await expect.poll(async () => (await side())[0]).toBeGreaterThan(100);
  const [above, left, inside, right] = await side();
  expect(inside).toBeGreaterThan(35);
  expect(left).toBeLessThan(40);
  expect(right).toBeLessThan(40);
  const [below, upper, middle, tail, last, bottom] = await bluePixels(page, panel, [
    [70, 1], [500, 20], [500, 55], [500, 82], [500, 94], [500, 99],
  ]);
  const [background] = await bluePixels(page, page.locator('#below-stream-panel'), [[500, 1]]);
  expect(Math.abs(above - below)).toBeLessThan(15);
  expect(upper).toBeGreaterThan(middle + 50);
  expect(middle).toBeGreaterThanOrEqual(tail + 25);
  expect(tail).toBeLessThan(background + 15);
  expect(last).toBe(background);
  expect(bottom).toBe(background);
});

test('filters the nearest-edge colors inside the texture and dims them by 60% by default', async ({ page }) => {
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

test('keeps the natural halo at the player crop in theater without coloring the chat', async ({ page }) => {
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

test('keeps the last rendered colors if a paused player hides the video, covers it and releases its source', async ({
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

test('paused lighting stays above the poster but behind the live badge and both control groups', async ({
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

test('keeps paused strips inside video-ref below nested Twitch controls and the live indicator', async ({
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

test('both regions follow FFZ buffering and stop reading frames while the tab is hidden', async ({ page }) => {
  const issues = await setup(page);
  const stage = page.locator('.video-player__container');
  await stage.evaluate((el) => {
    const panel = document.createElement('section');
    panel.id = 'live-channel-stream-information';
    panel.style.cssText = 'width:800px;height:100px';
    el.after(panel);
  });
  const strip = page.locator('[data-ffz-ambient-clip]').first();
  const panel = page.locator('[data-ffz-ambient-panel]');
  await expect(panel.locator('canvas')).toBeVisible();
  const pinned = await panel.elementHandle();
  await page.evaluate(() => (window as any).setPlayerFade(true));
  await stage.evaluate((el) => (el.dataset.buffering = 'true'));
  await expect(strip).toHaveCSS('filter', 'grayscale(0.25) brightness(0.5)');
  await expect(panel).toHaveCSS('filter', 'grayscale(0.25) brightness(0.5)');
  await stage.evaluate((el) => (el.dataset.buffering = 'false'));
  await expect(panel).toHaveCSS('filter', 'none');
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
