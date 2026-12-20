import { expect, test, type Locator, type Page } from '@playwright/test';

declare const process: { env: { CHROMIUM_PATH?: string } };
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-gpu', '--disable-accelerated-video-decode'],
  },
});
async function setup(page: Page, nested = false) {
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
  await page.evaluate(async (preview) => {
    const w = window as unknown as Record<string, unknown>;
    const settingsMap = new Map<string, boolean | number>();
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
        settingsMap.set(k, k.endsWith('.chatters') ? false : d.default);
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
  }, nested);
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

test('default glow responds to blur and follows FFZ pause and buffer fading', async ({ page }) => {
  const issues = await setup(page);
  const stage = page.locator('.video-player__container');
  const strip = stage.locator('[data-ffz-ambient-clip]').first();
  const video = stage.locator('video');
  await expect(strip).toHaveCSS('mask-image', /linear-gradient/);
  await page.evaluate(() => {
    const w = window as any;
    w.glowStripe = true;
    w.setOption('blur', 0);
    w.setOption('dim', 0);
    w.setOption('saturation', 100);
    w.setOption('smooth', 0);
  });
  const pixels = () => bluePixels(page, stage, [[77, 180], [77, 105], [77, 130], [77, 140]]);
  await expect.poll(async () => {
    const [, , below, above] = await pixels();
    return above - below;
  }).toBeGreaterThan(180);
  const [white, unblurredShoulder] = await pixels();
  expect(unblurredShoulder).toBeLessThan(40);
  expect(white).toBeGreaterThan(225);

  await page.evaluate(() => (window as any).setOption('blur', 64));
  const [peak, shoulder, below, above] = await pixels();
  expect(peak).toBeLessThan(white - 45);
  expect(shoulder).toBeGreaterThan(unblurredShoulder + 10);
  expect(above - below).toBeLessThan(35);

  await page.evaluate(() => (window as any).setPlayerFade(true));
  await expect(strip).toHaveCSS('filter', 'none');
  await stage.evaluate((el) => (el.dataset.buffering = 'true'));
  await expect(strip).toHaveCSS('filter', 'grayscale(0.25) brightness(0.5)');
  expect((await pixels())[0]).toBeCloseTo(peak / 2, -1);
  await stage.evaluate((el) => (el.dataset.buffering = 'false'));
  await expect(strip).toHaveCSS('filter', 'none');

  await video.evaluate((v: HTMLVideoElement) => v.pause());
  await stage.evaluate((el) => (el.dataset.paused = 'true'));
  await expect(strip).toHaveCSS('filter', 'grayscale(0.25) brightness(0.5)');
  const html = page.locator('html');
  const held = await html.getAttribute('data-frames');
  await page.evaluate(() => (window as any).setPlayerFade(false));
  await expect(strip).toHaveCSS('filter', 'none');
  expect((await pixels())[0]).toBeCloseTo(peak, -1);
  await expect(html).toHaveAttribute('data-frames', held!);
  expect(issues).toEqual([]);
});

test('diffused glow mixes nearby colors and fades outward, including on paused resize', async ({
  page,
}) => {
  const issues = await setup(page);
  const strips = page.locator('canvas[data-ffz-ambient]');
  const stage = page.locator('.video-player__container');
  const video = page.locator('video');
  await page.evaluate(() => {
    const w = window as any;
    w.glowColors = ['#3040d0', '#3040d0'];
    w.setOption('blur', 0);
    w.setOption('dim', 0);
    w.setOption('saturation', 100);
    w.setOption('smooth', 0);
    w.setOption('method', 3);
  });
  await expect(strips).toHaveCount(2);
  const red = () =>
    strips.evaluateAll((els) =>
      (els as HTMLCanvasElement[]).map(
        (c) => c.getContext('2d')!.getImageData(0, Math.floor(c.height / 2), 1, 1).data[0],
      ),
    );
  const samples = async () => Number(await page.locator('html').getAttribute('data-frames'));
  await expect.poll(async () => (await red()).every((r) => r > 40 && r < 60)).toBe(true);
  const baseline = await red();
  await page.evaluate(() => ((window as any).glowColors[1] = '#f02020'));
  await expect.poll(async () => (await red()).every((r, i) => r > baseline[i] + 25)).toBe(true);
  const center = await red();
  await page.evaluate(() => ((window as any).glowColors[0] = '#f02020'));
  await expect.poll(async () => (await red())[0]).toBeGreaterThan(center[0] + 110);
  expect((await red())[1]).toBeCloseTo(center[1], 0);
  await page.evaluate(() => ((window as any).glowColors = ['#3040d0', '#3040d0']));
  await expect.poll(async () => (await red()).every((r) => r > 40 && r < 60)).toBe(true);
  await video.evaluate((v: HTMLVideoElement) => {
    v.pause();
    v.srcObject = null;
  });

  const fade = async (positions: number[][], edgeRatio: number) => {
    const [near, mid, far] = await bluePixels(page, stage, positions);
    expect(near).toBeGreaterThan(180);
    expect(Math.abs(mid / near - (1 + edgeRatio) / 2)).toBeLessThan(0.05);
    expect(Math.abs(far / near - edgeRatio)).toBeLessThan(0.05);
  };
  await fade([[78, 180], [40, 180], [1, 180]], 0.4);
  const held = await samples();
  await page.evaluate(() => (window as any).setOption('falloff', 0));
  const [evenNear, evenFar] = await bluePixels(page, stage, [[78, 180], [1, 180]]);
  expect(evenNear).toBeGreaterThan(180);
  expect(evenFar).toBeCloseTo(evenNear, 0);
  await stage.evaluate((e) => {
    e.style.width = '640px';
    e.style.height = '480px';
  });
  await expect(strips.first().locator('..')).toHaveCSS('height', '60px');
  await page.evaluate(() => (window as any).setOption('falloff', 100));
  const [bright, dark] = await bluePixels(page, stage, [[320, 58], [320, 1]]);
  expect(bright).toBeGreaterThan(180);
  expect(dark).toBeLessThan(10);
  await page.evaluate(() => (window as any).setOption('falloff', 75));
  await fade([[320, 58], [320, 30], [320, 1]], 0.25);
  expect(await samples()).toBe(held);
  await stage.evaluate((e) => (e.style.height = '360px'));
  await expect(strips.first()).toBeHidden();
  expect(await samples()).toBe(held);
  expect(issues).toEqual([]);
});

test('holds paused lighting, adapts to resize and stops on disable or exact fit', async ({
  page,
}) => {
  const issues = await setup(page);
  const strips = page.locator('canvas[data-ffz-ambient]');
  const stage = page.locator('.video-player__container');
  await expect(strips).toHaveCount(2);
  const option = (name: string, value: number | boolean) =>
    page.evaluate(([k, v]) => (window as any).setOption(k, v), [name, value]);
  await option('method', 0);
  await expect(strips.first()).toHaveCSS('filter', 'blur(24px) brightness(0.6) saturate(0.9)');
  await option('blur', 0);
  await option('dim', 0);
  await option('saturation', 100);
  await option('smooth', 50);
  await expect(strips.first()).toHaveCSS('width', '80px');
  await expect(strips.last()).toHaveCSS('pointer-events', 'none');
  const samples = async () => Number(await page.locator('html').getAttribute('data-frames'));
  await expect.poll(samples).toBeGreaterThan(2);
  const colors = await strips.evaluateAll((els) =>
    els.map((node) =>
      Array.from((node as HTMLCanvasElement).getContext('2d')!.getImageData(30, 140, 1, 1).data),
    ),
  );
  expect(colors[0][2]).toBeGreaterThan(colors[0][0] + 45);
  expect(colors[1][0]).toBeGreaterThan(colors[1][2] + 45);
  const edges = () =>
    strips.evaluateAll((els) =>
      els.map((el, i) => {
        const canvas = el as HTMLCanvasElement;
        const ctx = canvas.getContext('2d')!;
        const vertical = canvas.width < canvas.height;
        const length = vertical ? canvas.width : canvas.height;
        const green = [0, 9, 10, 20].map((distance) => {
          const p = i ? distance : length - 1 - distance;
          return ctx.getImageData(vertical ? p : 140, vertical ? 140 : p, 1, 1).data[1] > 170;
        });
        return [canvas.width, canvas.height, green];
      }),
    );
  await expect(strips.first()).toHaveCSS('filter', 'none');
  // Zoom leaves the green marker on the outer boundary, with no flip.
  expect(await edges()).toEqual(Array(2).fill([80, 360, [false, false, false, false]]));
  const outside = () =>
    strips.evaluateAll((els) =>
      els.map((el, i) => {
        const c = el as HTMLCanvasElement;
        const ctx = c.getContext('2d')!;
        return (
          (c.width < c.height
            ? ctx.getImageData(i ? c.width - 2 : 1, 140, 1, 1)
            : ctx.getImageData(140, i ? c.height - 2 : 1, 1, 1)
          ).data[1] > 170
        );
      }),
    );
  expect(await outside()).toEqual([true, true]);
  const method = async (value: number) => {
    await option('method', value);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  };
  await option('fps', 10);
  await method(0);
  // A scene change must produce intermediate display values between video samples.
  const changes = await page.evaluate(async () => {
    const w = window as any;
    const ctx = document
      .querySelector<HTMLCanvasElement>('canvas[data-ffz-ambient]')!
      .getContext('2d')!;
    const frames = new Map<string, Set<number>>();
    w.flash = true;
    const start = performance.now();
    while (performance.now() - start < 1250) {
      await new Promise((r) => requestAnimationFrame(r));
      const value = ctx.getImageData(30, 140, 1, 1).data[0];
      const key = document.documentElement.dataset.frames!;
      if (!frames.has(key)) frames.set(key, new Set());
      if (value > 32 && value < 230) frames.get(key)!.add(value);
    }
    return [
      Math.max(...Array.from(frames.values(), (s) => s.size)),
      ctx.getImageData(30, 140, 1, 1).data[0],
    ];
  });
  expect(changes[0]).toBeGreaterThan(1);
  expect(changes[1]).toBeGreaterThan(230);
  await option('smooth', 0);
  await method(1);
  expect(await edges()).toEqual(Array(2).fill([80, 360, [true, true, true, true]]));
  // Resizing preserves the stretched edge across the new 55px bars.
  await stage.evaluate((e) => {
    e.style.width = '430px';
    e.style.height = '180px';
  });
  await expect(strips.first()).toHaveCSS('width', '55px');
  const scaled = await strips.evaluateAll((els) =>
    els.map((el, i) => {
      const ctx = (el as HTMLCanvasElement).getContext('2d')!;
      return [0, 4, 5, 10].map((n) => ctx.getImageData(i ? n : 54 - n, 80, 1, 1).data[1] > 170);
    }),
  );
  expect(scaled).toEqual([
    [true, true, true, true],
    [true, true, true, true],
  ]);
  await stage.evaluate((e) => {
    e.style.width = '800px';
    e.style.height = '360px';
  });
  await expect(strips.first()).toHaveCSS('width', '80px');
  await option('blur', 12);
  await option('dim', 40);
  await option('saturation', 125);
  await option('fps', 30);
  await expect(strips.first()).toHaveCSS('filter', 'blur(12px) brightness(0.6) saturate(1.25)');
  await expect(strips.first().locator('..')).toHaveCSS('width', '80px');
  await expect(strips.first().locator('..')).toHaveCSS('overflow', 'hidden');
  await option('blur', 0);
  await stage.evaluate((e) => (e.style.width = '640px'));
  await expect(strips).toHaveCount(0);
  const previous = await samples();
  await page.waitForTimeout(320);
  expect(await samples()).toBe(previous);
  await stage.evaluate((e) => (e.style.height = '480px'));
  await expect(strips).toHaveCount(2);
  await expect(strips.first()).toHaveCSS('height', '60px');
  expect(await edges()).toEqual(Array(2).fill([640, 60, [true, true, true, true]]));
  await method(0);
  expect(await outside()).toEqual([true, true]);
  expect(await edges()).toEqual(Array(2).fill([640, 60, [false, false, false, false]]));
  await method(1);
  expect(await edges()).toEqual(Array(2).fill([640, 60, [true, true, true, true]]));
  await option('smooth', 70);
  await option('blur', 48);
  await page.locator('video').evaluate((v) => (v as HTMLVideoElement).pause());
  await expect(strips).toHaveCount(2);
  await expect(strips.first()).toHaveCSS('filter', /blur\(48px\)/);
  const frozen = async () => {
    await page.waitForTimeout(150);
    const n = await samples();
    await page.waitForTimeout(310);
    expect(await samples()).toBe(n);
    await expect(strips).toHaveCount(2);
    expect(
      await strips
        .first()
        .evaluate((el) =>
          Array.from(
            (el as HTMLCanvasElement)
              .getContext('2d')!
              .getImageData(155, 155, 1, 1)
              .data.slice(0, 3),
          ).some((n) => n > 60),
        ),
    ).toBe(true);
  };
  await frozen();
  await stage.evaluate((e) => {
    e.style.height = '360px';
    e.style.width = '800px';
  });
  await expect(strips.first().locator('..')).toHaveCSS('width', '80px');
  await frozen();
  await option('', false);
  await expect(strips).toHaveCount(0);
  await option('', true);
  await expect(strips).toHaveCount(2);
  await page.locator('video').evaluate((v) => (v.style.objectFit = 'cover'));
  await expect(strips).toHaveCount(0);
  await page.locator('video').evaluate((v) => (v.style.objectFit = 'contain'));
  await expect(strips).toHaveCount(2);
  await option('blur', 16);
  await expect(strips.first()).toHaveCSS('filter', /blur\(16px\)/);
  await frozen();
  const held = await samples();
  await page.locator('video').evaluate((v) => (v as HTMLVideoElement).play());
  await expect.poll(samples).toBeGreaterThan(held + 12);
  await expect(strips).toHaveCount(2);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(strips).toHaveCount(0);
  const hiddenSamples = await samples();
  await page.waitForTimeout(250);
  expect(await samples()).toBe(hiddenSamples);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(strips).toHaveCount(2);
  await page.locator('video').evaluate((v) => (v.style.objectFit = 'cover'));
  await expect(strips).toHaveCount(0);
  await page.locator('video').evaluate((v) => (v.style.objectFit = 'contain'));
  await expect(strips).toHaveCount(2);
  await option('', false);
  await expect(strips).toHaveCount(0);
  await expect(stage).toHaveCSS('position', 'static');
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
  const verify = async () => {
    await expect(light).toHaveCount(2);
    await expect(light.first()).toHaveCSS('filter', /blur\(24px\)/);
    expect(await light.first().evaluate((c) => c === (window as any).held)).toBe(true);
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
  await verify();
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
  await page.evaluate(() => (window as any).setOption('method', 0));
  const ref = page.locator('.video-ref');
  const lights = ref.locator('canvas[data-ffz-ambient]');
  await expect(lights).toHaveCount(2);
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
