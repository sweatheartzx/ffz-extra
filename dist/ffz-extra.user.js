// ==UserScript==
// @name         FFZ Extra
// @namespace    https://github.com/sweatheartzx/ffz-extra
// @version      0.5.4
// @description  Extra features and tweaks for Twitch.
// @homepageURL  https://github.com/sweatheartzx/ffz-extra
// @updateURL    https://raw.githubusercontent.com/sweatheartzx/ffz-extra/main/dist/ffz-extra.meta.js
// @downloadURL  https://raw.githubusercontent.com/sweatheartzx/ffz-extra/main/dist/ffz-extra.user.js
// @match        https://www.twitch.tv/*
// @run-at       document-end
// @grant        none
// @sandbox      raw
// @noframes
// ==/UserScript==
"use strict";
(() => {
  // src/core/labels.ts
  var locale = (globalThis.document?.documentElement?.lang || globalThis.navigator?.language || "en").toLowerCase().startsWith("ru") ? "ru-RU" : "en-US";
  var english = {
    description: "Extra features and tweaks for Twitch.",
    history: "Viewer history",
    close: "Close",
    chat: "In chat",
    viewers: "Viewers",
    actions: "History options",
    export: "Export stream CSV",
    clear: "Clear all history",
    confirm: "Delete recorded history for all channels in this browser? Recording will continue.",
    cleared: "History cleared. Waiting for the next sample.",
    saveError: "Could not change local history. Check browser storage.",
    unavailable: "Twitch data is still unavailable. Check for updates. Retrying automatically.",
    retry: "Waiting for fresh data. Retrying automatically.",
    memory: "Storage unavailable. History will be lost on reload.",
    loading: "Loading…",
    unknown: "Could not identify this stream. Retrying.",
    ambient: "In the player",
    ambientInfo: "Fills the empty space around the video with colors from the stream. Turns off when the picture fills the player.",
    countsGroup: "Viewer statistics",
    ambientGroup: "Glow",
    panelGlow: "Below the stream",
    panelGlowInfo: "Colors the background behind the stream title, tags and channel buttons.",
    smooth: "Transition smoothing",
    smoothInfo: "Higher values make color changes more gradual, especially when the scene cuts.",
    gap: "Gap",
    dim: "Darkening",
    dimInfo: "Darken the bars to make them less distracting in dim scenes. Video brightness stays the same.",
    saturation: "Saturation",
    saturationInfo: "Below 100%, colors look more muted. Above 100%, they look more vivid than in the video.",
    frameRate: "Refresh rate",
    rateInfo: "How often the glow samples colors from the video. Without graphics acceleration, this also limits redraws during transitions.",
    original: "Match video",
    from: "From ",
    to: " to ",
    viewersValue: ". Viewers ",
    chatValue: ", in chat ",
    k: "k",
    chatCount: "Chat accounts: ",
    noChat: "No chat data",
    query: "Contacting Twitch…",
    ratio: "\nChat to viewer ratio: ",
    open: "\nClick to open viewer history",
    poll: "\nPolling every 30 seconds",
    events: "\nUpdated by Twitch events",
    enable: "Show chat count next to live viewers",
    enableInfo: "The number in parentheses shows how many accounts are connected to chat. Click it to open the chart when history is on.",
    record: "Record viewer history",
    recordInfo: "Keeps a chart for the current stream on each channel, even if you hide the counter. Return to the same stream to continue the chart.",
    background: "Record in background tabs",
    backgroundInfo: "When history is enabled, keep recording while you use another tab. Turn this off to pause recording when you switch tabs."
  };
  var russian = {
    description: "Дополнительные функции и настройки для Twitch.",
    history: "История онлайна",
    close: "Закрыть",
    chat: "В чате",
    viewers: "Зрители",
    actions: "Управление историей",
    export: "CSV этого стрима",
    clear: "Очистить всю историю",
    confirm: "Удалить историю всех каналов в этом браузере? Новые замеры продолжат записываться.",
    cleared: "История очищена. Ждём следующий замер.",
    saveError: "Не удалось изменить историю. Проверь доступ к хранилищу браузера.",
    unavailable: "Данные Twitch долго недоступны. Проверь обновления аддона. Продолжаем попытки.",
    retry: "Нет свежих данных. Повторим запрос автоматически.",
    memory: "Хранилище недоступно. История только до перезагрузки.",
    loading: "Получаем данные…",
    unknown: "Не удалось определить эфир. Повторим запрос.",
    ambient: "В плеере",
    ambientInfo: "Заполняет свободное место вокруг видео цветами кадра. Работает только там, где видны чёрные полосы.",
    countsGroup: "Статистика онлайна",
    ambientGroup: "Свечение",
    panelGlow: "Под стримом",
    panelGlowInfo: "Добавляет цвета кадра на фон за заголовком стрима, тегами и кнопками канала.",
    smooth: "Плавность переходов",
    smoothInfo: "Чем выше значение, тем плавнее подсветка меняет цвет при резкой смене сцен.",
    gap: "Пауза",
    dim: "Затемнение",
    dimInfo: "Снижает яркость подсветки, чтобы фон меньше отвлекал от видео. На яркость самого видео не влияет.",
    saturation: "Насыщенность",
    saturationInfo: "При значениях ниже 100% цвета становятся более приглушёнными, выше 100% — более насыщенными.",
    frameRate: "Частота обновления",
    rateInfo: "Как часто свечение считывает цвета видео. Без аппаратного ускорения этот параметр также ограничивает перерисовку переходов.",
    original: "Как у видео",
    from: "С ",
    to: " по ",
    viewersValue: ". Зрители ",
    chatValue: ", в чате ",
    k: "к",
    chatCount: "Аккаунтов в чате: ",
    noChat: "Нет данных чата",
    query: "Запрос к Twitch…",
    ratio: "\nОтношение к онлайну: ",
    open: "\nНажми, чтобы открыть историю онлайна",
    poll: "\nРезервное обновление каждые 30 секунд",
    events: "\nОбновляется по событиям Twitch",
    enable: "Показывать число аккаунтов в чате рядом с онлайном",
    enableInfo: "Число в скобках показывает, сколько аккаунтов подключено к чату. Если запись истории включена, нажми на число, чтобы открыть график.",
    record: "Записывать историю онлайна",
    recordInfo: "Записывает число зрителей и участников чата, даже если счётчик скрыт. При возврате на тот же эфир график восстановится.",
    background: "Записывать историю в фоновой вкладке",
    backgroundInfo: "Продолжает обновлять график, пока ты в другой вкладке. Работает только при включённой записи истории."
  };
  var labels = locale === "ru-RU" ? russian : english;

  // src/core/shared.ts
  var preview = false;
  var ID = preview ? "ffz-extra-preview" : "ffz-extra";
  var NAME = preview ? "FFZ Extra Preview" : "FFZ Extra";
  var LEGACY_ID = "ffz-personal";
  var ENABLED = ID + ".chatters";
  var PERIOD = 3e4;
  var format = new Intl.NumberFormat(locale);
  var native = 'main [data-a-target="animated-channel-viewers-count"]';
  var alternative = 'main .ffz--meta-tray [data-key="viewers"]';
  var AMBIENT = ID + ".ambient";
  var HISTORY = ID + ".history";
  var BACKGROUND = ID + ".background";
  var GAP = 9e4;
  function channel(path = location.pathname) {
    const login = /^\/([a-z0-9_]+)\/?$/i.exec(path)?.[1].toLowerCase();
    return !login || [
      "directory",
      "downloads",
      "drops",
      "inventory",
      "jobs",
      "settings",
      "subscriptions",
      "videos",
      "wallet",
      "login",
      "signup",
      "search",
      "turbo",
      "friends",
      "messages",
      "payments",
      "prime",
      "store",
      "team",
      "teams"
    ].includes(login) ? null : login;
  }
  var valid = (n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  var fmt = (n) => valid(n) ? format.format(n) : "—";

  // src/modules/ambient.ts
  var PLAYER = '.video-player__container, .video-player, [data-a-target="video-player"], .video-ref';
  var GLOW_SAMPLES = 128;
  var STREAM_INFO = "#live-channel-stream-information";
  var CHAT = '.right-column, .chat-room, [data-a-target="right-column-chat-bar"], [data-a-target="chat-scroller"]';
  var HALO_LAYOUT_INTERVAL = 120;
  function hidden() {
    return document.visibilityState === "hidden" || document.hidden;
  }
  function hasGraphicsAcceleration() {
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    try {
      const gl = probe.getContext("webgl", { failIfMajorPerformanceCaveat: true });
      if (!gl) return false;
      try {
        if (gl.isContextLost()) return false;
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        const renderer = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
        return !/swiftshader|llvmpipe|softpipe|software|microsoft basic render|\bwarp\b/i.test(renderer);
      } finally {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    } catch {
      return false;
    }
  }
  var THEATER_SETTING = "layout.is-theater-mode";
  var THEATER_PLAYER = ".persistent-player--theatre, .video-player--theatre, .channel-page__video-player--theatre-mode";
  var FADE_SETTING = "player.fade-pause-buffer";
  var GLOW_BLUR = 48;
  var EDGE_BAND = 0.1;
  var HORIZONTAL_FADE_STRENGTH = 45;
  function bars(width, height, vw, vh) {
    if (!(width > 0 && height > 0 && vw > 0 && vh > 0)) return null;
    const scale = Math.min(width / vw, height / vh);
    const x = (width - vw * scale) / 2;
    const y = (height - vh * scale) / 2;
    const size = Math.max(x, y);
    return size >= 2 ? { sides: x > y, size } : null;
  }
  function layout(video, parent) {
    const style = getComputedStyle(video);
    const matrix = new DOMMatrixReadOnly(style.transform === "none" ? void 0 : style.transform);
    const box = video.getBoundingClientRect();
    const area = parent.getBoundingClientRect();
    if (!box.width || !box.height || !area.width || !area.height || !video.videoWidth || style.visibility !== "visible" || style.opacity === "0" || !matrix.is2D || matrix.a !== 1 || matrix.d !== 1 || matrix.b !== 0 || matrix.c !== 0 || style.objectPosition !== "50% 50%")
      return null;
    const width = parent.clientWidth;
    const height = parent.clientHeight;
    if (Math.abs(box.left + box.right - area.left - area.right) > 3 || Math.abs(box.top + box.bottom - area.top - area.bottom) > 3 || box.width > area.width + 1 || box.height > area.height + 1)
      return null;
    const fit = style.objectFit;
    if (fit === "contain" || fit === "scale-down" && (video.videoWidth >= width || video.videoHeight >= height)) {
      const expected = Math.min(area.width / video.videoWidth, area.height / video.videoHeight);
      if (box.width + 1 < video.videoWidth * expected || box.height + 1 < video.videoHeight * expected)
        return null;
      return { bars: bars(width, height, video.videoWidth, video.videoHeight) };
    }
    if (fit === "fill" || fit === "cover") {
      if (box.width < area.width - 1 && box.height < area.height - 1) return null;
      return { bars: bars(width, height, box.width, box.height) };
    }
    return null;
  }
  function filters({ dim, saturation }, blur) {
    return [
      "blur(" + blur + "px)",
      dim && "brightness(" + (100 - dim) + "%)",
      saturation !== 100 && "saturate(" + saturation + "%)"
    ].filter(Boolean).join(" ");
  }
  function makeSurface(smooth, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.style.cssText = "position:absolute;display:block;visibility:hidden;pointer-events:none;max-width:none;max-height:none";
    const output = canvas.getContext("2d", { alpha: false });
    const target = smooth ? document.createElement("canvas") : canvas;
    target.width = width;
    target.height = height;
    const ctx = target.getContext("2d", { alpha: false });
    if (!ctx || !output) return;
    ctx.imageSmoothingQuality = "high";
    return {
      canvas,
      ctx,
      mix(alpha) {
        if (target === canvas) return;
        output.globalAlpha = alpha;
        output.drawImage(target, 0, 0);
      }
    };
  }
  function makeClip() {
    const clip = document.createElement("div");
    clip.setAttribute("aria-hidden", "true");
    clip.style.cssText = "position:absolute;overflow:hidden;pointer-events:none";
    return clip;
  }
  function blendWeight(elapsed, smooth) {
    return smooth ? -Math.expm1(-Math.max(elapsed, 0) / (2.8 * smooth)) : 1;
  }
  function pauseHost(parent) {
    const container = '.video-player__container, [data-a-target="video-player"], .video-player';
    if (parent.matches(container)) return parent;
    const rect = parent.getBoundingClientRect();
    let host = parent;
    for (let el = parent.parentElement; el; el = el.parentElement) {
      if (!el.matches(PLAYER)) continue;
      const box = el.getBoundingClientRect();
      if (Math.abs(rect.left - box.left) > 1 || Math.abs(rect.top - box.top) > 1 || Math.abs(rect.width - box.width) > 1 || Math.abs(rect.height - box.height) > 1)
        break;
      host = el;
      if (el.matches(container)) break;
    }
    return host;
  }
  function placeOverPoster(host, video, first, second) {
    let media = null;
    let level = 0;
    const ui = '.video-player__overlay, .player-controls, .player-overlay-background, button, [role="button"], [data-a-target^="player-"]';
    for (const el of host.children) {
      if (el === first || el === second) continue;
      const source = el.contains(video);
      if (!source) {
        if (el.matches(ui) || el.querySelector(ui)) continue;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") continue;
        if (!el.matches('canvas, img, .video-ref, [data-a-target="video-ref"]') && (!style.backgroundColor.startsWith("rgb(") || style.backgroundImage !== "none" || el.childElementCount))
          continue;
        const rect = el.getBoundingClientRect(), area = host.getBoundingClientRect();
        if (Math.abs(rect.width - area.width) > 1 || Math.abs(rect.height - area.height) > 1 || Math.abs(rect.left - area.left) > 1 || Math.abs(rect.top - area.top) > 1)
          continue;
      }
      media = el;
      level = Math.max(level, Number(getComputedStyle(el).zIndex) || 0);
    }
    first.style.zIndex = second.style.zIndex = level ? String(level) : "auto";
    const next = media ? media.nextSibling : host.firstChild;
    if (next !== first || first.nextSibling !== second) {
      if (media) media.after(first, second);
      else host.prepend(first, second);
    }
  }
  function paintEdge(ctx, frame, sides, far) {
    const { width, height } = frame;
    const bandWidth = width * EDGE_BAND;
    const bandHeight = height * EDGE_BAND;
    const x = sides && far ? width - bandWidth : 0;
    const y = !sides && far ? height - bandHeight : 0;
    ctx.drawImage(
      frame,
      x,
      y,
      sides ? bandWidth : width,
      sides ? height : bandHeight,
      0,
      0,
      sides ? 1 : GLOW_SAMPLES,
      sides ? GLOW_SAMPLES : 1
    );
  }
  function smoothstep(t) {
    const value = Math.max(0, Math.min(1, t));
    return value * value * (3 - 2 * value);
  }
  function edgeOpacity(distance, width, strength) {
    return width ? 1 - strength / 100 * (1 - smoothstep(distance / width)) : 1;
  }
  var PANEL_FADE = [[0.16, 1], [0.34, 0.85], [0.55, 0.48], [0.73, 0.16], [0.85, 0.03], [0.92, 0]];
  var PANEL_MASK = "linear-gradient(to bottom, " + PANEL_FADE.map(([stop, alpha]) => `rgba(0,0,0,${alpha}) ${Math.round(stop * 100)}%`).join(", ") + ")";
  function cornerMixer(width, height) {
    const create = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas.getContext("2d");
    };
    if (!width || !height) return;
    const mask = create(), mix = create();
    if (!mask || !mix) return;
    const pixels = mask.createImageData(width, height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        pixels.data[(y * width + x) * 4 + 3] = Math.round(255 * smoothstep((y + 0.5) / (x + y + 1)));
    mask.putImageData(pixels, 0, 0);
    return (side, end, right, bottom) => {
      mix.globalCompositeOperation = "copy";
      mix.drawImage(end, right ? GLOW_SAMPLES - 1 : 0, 0, 1, 1, 0, 0, width, height);
      mix.globalCompositeOperation = "destination-in";
      mix.setTransform(right ? 1 : -1, 0, 0, bottom ? 1 : -1, right ? 0 : width, bottom ? 0 : height);
      mix.drawImage(mask.canvas, 0, 0);
      mix.resetTransform();
      mix.globalCompositeOperation = "destination-over";
      mix.drawImage(side, 0, bottom ? GLOW_SAMPLES - 1 : 0, 1, 1, 0, 0, width, height);
      return mix.canvas;
    };
  }
  function createHalo(width, height, bars2, panel, theater, look) {
    const x = bars2?.sides ? bars2.size : 0;
    const y = bars2 && !bars2.sides ? bars2.size : 0;
    const videoWidth = width - 2 * x, videoHeight = height - 2 * y;
    if (videoWidth < 1 || videoHeight < 1) return;
    const reachX = x + width * 0.075;
    const reachY = y + Math.max(96, height * 0.2);
    const fieldWidth = videoWidth + 2 * reachX, fieldHeight = videoHeight + 2 * reachY;
    const scale = 256 / Math.max(fieldWidth, fieldHeight);
    const surface = makeSurface(0, Math.ceil(fieldWidth * scale), Math.ceil(fieldHeight * scale));
    const mask = document.createElement("canvas");
    if (!surface) return;
    const { ctx, canvas } = surface;
    const tw = mask.width = canvas.width, th = mask.height = canvas.height;
    const filtered = makeSurface(0, tw, th);
    if (filtered && "filter" in filtered.ctx) {
      filtered.ctx.filter = filters(look, GLOW_BLUR * scale);
      filtered.ctx.globalCompositeOperation = "copy";
    }
    const texture = filtered?.ctx.filter && filtered.ctx.filter !== "none" ? filtered : void 0;
    const maskContext = mask.getContext("2d");
    if (!maskContext) return;
    const alpha = maskContext.createImageData(tw, th);
    const radius = Math.min(videoWidth / reachX, videoHeight / reachY, 1) * 0.32;
    const left = Math.max(0, panel?.x ?? 0);
    const right = Math.min(width, panel ? panel.x + panel.width : width);
    const horizontalWidth = Math.min(64, reachX * 0.5);
    const sideFade = theater ? 0 : x ? Math.min(horizontalWidth, x) : horizontalWidth;
    const topFade = theater ? 0 : Math.min(64, reachY * 0.5, y);
    const bottomFade = panel ? 0 : topFade;
    for (let j = 0; j < th; j++) {
      const worldY = (j + 0.5) * fieldHeight / th + y - reachY;
      const dy = (Math.abs(worldY - height / 2) - videoHeight / 2) / reachY + radius;
      const vertical = edgeOpacity(worldY, topFade, 100) * edgeOpacity(height - worldY, bottomFade, 100);
      for (let i = 0; i < tw; i++) {
        const worldX = (i + 0.5) * fieldWidth / tw + x - reachX;
        const dx = (Math.abs(worldX - width / 2) - videoWidth / 2) / reachX + radius;
        const distance = Math.hypot(Math.max(0, dx), Math.max(0, dy)) + Math.min(0, Math.max(dx, dy)) - radius;
        const horizontal = edgeOpacity(Math.min(worldX - left, right - worldX), sideFade, HORIZONTAL_FADE_STRENGTH);
        const strength = (1 - smoothstep(distance)) * horizontal * vertical;
        alpha.data[(j * tw + i) * 4 + 3] = Math.round(255 * strength);
      }
    }
    maskContext.putImageData(alpha, 0, 0);
    const px = Math.round(reachX * tw / fieldWidth), py = Math.round(reachY * th / fieldHeight);
    const iw = tw - 2 * px, ih = th - 2 * py;
    const mixCorner = cornerMixer(px, py);
    const edges = [true, false].flatMap(
      (sides) => [false, true].map((far) => ({
        sides,
        far,
        sample: makeSurface(0, sides ? 1 : GLOW_SAMPLES, sides ? GLOW_SAMPLES : 1)
      }))
    );
    let previous;
    return {
      canvas: texture?.canvas ?? canvas,
      mask,
      cssFilter: texture ? "" : filters(look, GLOW_BLUR),
      cssMask: texture ? "" : `url("${mask.toDataURL()}")`,
      width: fieldWidth,
      height: fieldHeight,
      x: x - reachX,
      y: y - reachY,
      paint(frame) {
        if (frame === previous) return;
        ctx.drawImage(frame.canvas, px, py, iw, ih);
        for (const { sides, far, sample: sample2 } of edges) {
          if (!sample2) continue;
          paintEdge(sample2.ctx, frame.canvas, sides, far);
          if (sides)
            ctx.drawImage(sample2.canvas, far ? px + iw : 0, py, px, ih);
          else
            ctx.drawImage(sample2.canvas, px, far ? py + ih : 0, iw, py);
        }
        for (const [j, farY] of [false, true].entries()) {
          for (const [i, farX] of [false, true].entries()) {
            const side = edges[i].sample?.canvas, top = edges[j + 2].sample?.canvas;
            const cx = farX ? px + iw : 0, cy = farY ? py + ih : 0;
            if (mixCorner && side && top)
              ctx.drawImage(mixCorner(side, top, farX, farY), cx, cy);
            else if (side)
              ctx.drawImage(side, 0, farY ? GLOW_SAMPLES - 1 : 0, 1, 1, cx, cy, px, py);
            else if (top)
              ctx.drawImage(top, farX ? GLOW_SAMPLES - 1 : 0, 0, 1, 1, cx, cy, px, py);
          }
        }
        texture?.ctx.drawImage(canvas, 0, 0);
        previous = frame;
      }
    };
  }
  function cssHaloSurface(halo, smooth, { x, y }) {
    const surface = makeSurface(smooth, halo.canvas.width, halo.canvas.height);
    if (!surface) return;
    const { canvas, ctx } = surface;
    canvas.style.left = `${halo.x - x}px`;
    canvas.style.top = `${halo.y - y}px`;
    canvas.style.width = `${halo.width}px`;
    canvas.style.height = `${halo.height}px`;
    canvas.style.maskImage = halo.cssMask;
    canvas.style.maskSize = "100% 100%";
    canvas.style.filter = halo.cssFilter;
    return {
      ...surface,
      paint(frame) {
        halo.paint(frame);
        ctx.drawImage(halo.canvas, 0, 0);
      }
    };
  }
  function haloSurface(halo, smooth, region, panel = false) {
    if (halo.cssFilter) return cssHaloSurface(halo, smooth, region);
    const scaleX = halo.canvas.width / halo.width, scaleY = halo.canvas.height / halo.height;
    const x = (region.x - halo.x) * scaleX, y = (region.y - halo.y) * scaleY;
    const w = region.width * scaleX, h = region.height * scaleY;
    if (w <= 0 || h <= 0) return;
    const width = Math.ceil(w), height = Math.ceil(h);
    const surface = makeSurface(smooth, width, height);
    if (!surface) return;
    const mask = document.createElement("canvas");
    const canvas = document.createElement("canvas");
    mask.width = canvas.width = width;
    mask.height = canvas.height = height;
    const matte = mask.getContext("2d"), output = canvas.getContext("2d");
    if (!matte || !output) return;
    canvas.style.cssText = surface.canvas.style.cssText;
    canvas.style.left = canvas.style.top = "0";
    canvas.style.width = region.width + "px";
    canvas.style.height = region.height + "px";
    matte.drawImage(halo.mask, x, y, w, h, 0, 0, width, height);
    if (panel) {
      const fade = matte.createLinearGradient(0, 0, 0, height);
      for (const [stop, alpha] of PANEL_FADE) fade.addColorStop(stop, `rgba(0,0,0,${alpha})`);
      matte.globalCompositeOperation = "destination-in";
      matte.fillStyle = fade;
      matte.fillRect(0, 0, width, height);
    }
    const present = () => {
      output.globalCompositeOperation = "copy";
      output.drawImage(surface.canvas, 0, 0);
      output.globalCompositeOperation = "destination-in";
      output.drawImage(mask, 0, 0);
    };
    return {
      canvas,
      paint(frame) {
        halo.paint(frame);
        surface.ctx.drawImage(halo.canvas, x, y, w, h, 0, 0, width, height);
        if (!smooth) present();
      },
      mix(alpha) {
        if (!smooth) return;
        surface.mix(alpha);
        present();
      }
    };
  }
  function playerStrips({ sides, size }, width, height, smooth, halo) {
    const w = sides ? size : width;
    const h = sides ? height : size;
    function strip(far) {
      const surface = haloSurface(halo, smooth, {
        x: sides && far ? width - w : 0,
        y: !sides && far ? height - h : 0,
        width: w,
        height: h
      });
      if (!surface) return;
      const clip = makeClip();
      clip.dataset.ffzAmbientClip = ID;
      clip.style[sides ? "top" : "left"] = "0";
      clip.style[sides ? far ? "right" : "left" : far ? "bottom" : "top"] = "0";
      clip.style.width = w + "px";
      clip.style.height = h + "px";
      surface.canvas.dataset.ffzAmbient = ID;
      clip.append(surface.canvas);
      return { clip, ...surface };
    }
    const a = strip(false), b = strip(true);
    return a && b ? [a, b] : null;
  }
  function panelBounds(panel, host) {
    const rect = panel.getBoundingClientRect(), anchor = host.getBoundingClientRect();
    return {
      x: rect.left + panel.clientLeft - anchor.left - host.clientLeft,
      y: rect.top + panel.clientTop - anchor.top - host.clientTop,
      width: panel.clientWidth,
      height: panel.clientHeight
    };
  }
  function panelStrip(panel, bounds, halo, smooth) {
    const profile = haloSurface(halo, smooth, bounds, true);
    if (!profile) return;
    const clip = makeClip();
    clip.dataset.ffzAmbientPanel = ID;
    clip.style.inset = "0";
    clip.style.zIndex = "-1";
    if (halo.cssFilter) clip.style.maskImage = PANEL_MASK;
    clip.append(profile.canvas);
    const oldPosition = panel.style.position;
    const oldIsolation = panel.style.isolation;
    const relative = getComputedStyle(panel).position === "static";
    if (relative) panel.style.position = "relative";
    panel.style.isolation = "isolate";
    panel.prepend(clip);
    return {
      clip,
      canvas: profile.canvas,
      width: bounds.width,
      height: bounds.height,
      mix: profile.mix,
      paint: profile.paint,
      x: bounds.x,
      y: bounds.y,
      stop() {
        clip.remove();
        if (relative && panel.style.position === "relative") panel.style.position = oldPosition;
        if (panel.style.isolation === "isolate") panel.style.isolation = oldIsolation;
      }
    };
  }
  function lighting(video, parent, host, geometry, contentBars, panel, options, theater, saved) {
    const path = location.pathname;
    const width = host.clientWidth, height = host.clientHeight;
    const vw = video.videoWidth || saved?.width || 0;
    const vh = video.videoHeight || saved?.height || 0;
    const bounds = panel && panelBounds(panel, host);
    const halo = createHalo(width, height, contentBars, bounds, theater, options.halo);
    if (!halo) return;
    const strips = geometry && playerStrips(geometry, width, height, options.smooth, halo);
    const below = panel && bounds && panelStrip(panel, bounds, halo, options.smooth);
    const surfaces = [...strips || [], ...below ? [below] : []];
    if (!surfaces.length) return;
    const oldHostPosition = host.style.position;
    const positionHost = host !== parent && getComputedStyle(host).position === "static";
    const oldPosition = parent.style.position;
    const relative = !!strips && getComputedStyle(parent).position === "static";
    if (relative) parent.style.position = "relative";
    if (strips) video.after(...strips.map(({ clip }) => clip));
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = GLOW_SAMPLES;
    const sample2 = canvas.getContext("2d", { alpha: false });
    if (sample2) sample2.imageSmoothingQuality = "high";
    let frame = saved;
    let pending = 0;
    let stopped = false;
    let held = false;
    let nestedControls = false;
    let previous = video.currentTime;
    let due = 0;
    let retryAt = 0;
    let failures = 0;
    let retryTimer;
    let lastMix = 0;
    let mixDue = 0;
    let lastSample = 0;
    let mixing = false;
    let painted = false;
    let needsSample = !saved;
    const { economical, smooth, fps } = options;
    const interval = fps ? 1e3 / fps : 0;
    const mixInterval = economical ? interval : 0;
    function nextUpdate(deadline, time, interval2) {
      return (deadline && time - deadline < interval2 ? deadline : time) + interval2;
    }
    function paint(next, time, immediate) {
      for (const surface of surfaces) {
        surface.paint(next);
        if (immediate || !painted) surface.mix(1);
        if (!painted) surface.canvas.style.visibility = "visible";
      }
      mixing = !!smooth && painted && !immediate;
      lastSample = time;
      if (!mixing) {
        lastMix = time;
        mixDue = time + mixInterval;
      }
      painted = true;
    }
    if (frame && !needsSample) paint(frame, performance.now(), true);
    function suspend() {
      cancelAnimationFrame(pending);
      clearTimeout(retryTimer);
      retryTimer = void 0;
      pending = 0;
      mixing = false;
    }
    function queueFrame() {
      if (pending || retryTimer !== void 0 || hidden()) return;
      const delay = retryAt - performance.now();
      if (delay > 0) {
        retryTimer = setTimeout(() => {
          retryTimer = void 0;
          queueFrame();
        }, delay);
      } else {
        pending = requestAnimationFrame(tick);
      }
    }
    function tick(time) {
      pending = 0;
      if (stopped || held || hidden() || !video.isConnected || video.parentElement !== parent || video.ended)
        return;
      const position = video.currentTime;
      if (sample2 && video.readyState >= 2 && !video.seeking && (needsSample || position !== previous) && time + 1 >= due) {
        try {
          sample2.drawImage(video, 0, 0, canvas.width, canvas.height);
          const next = { canvas, width: vw, height: vh };
          paint(next, time, video.paused || needsSample);
          frame = next;
          failures = 0;
          retryAt = 0;
          previous = position;
          needsSample = false;
          due = nextUpdate(due, time, interval);
        } catch {
          retryAt = time + 500 * 2 ** Math.min(failures++, 4);
          queueFrame();
          return;
        }
      }
      if (mixing && time + 1 >= mixDue) {
        const settled = time - lastSample >= 2.8 * smooth * 5;
        for (const surface of surfaces)
          surface.mix(settled ? 1 : blendWeight(time - lastMix, smooth));
        lastMix = time;
        mixDue = nextUpdate(mixDue, time, mixInterval);
        mixing = !settled;
      }
      if (!video.paused) queueFrame();
    }
    function placePaused() {
      if (!strips) return;
      const [first, second] = strips.map(({ clip }) => clip);
      const hud = parent.querySelector(
        ":scope > .video-player__default-player, :scope > .video-player__overlay"
      );
      if (hud) nestedControls = true;
      if (nestedControls && parent.isConnected && host.contains(parent)) {
        first.style.removeProperty("z-index");
        second.style.removeProperty("z-index");
        if (video.parentElement === parent) {
          if (video.nextSibling !== first || first.nextSibling !== second) video.after(first, second);
        } else if (hud && (hud.previousSibling !== second || second.previousSibling !== first)) {
          hud.before(first, second);
        }
        return;
      }
      placeOverPoster(host, video, first, second);
    }
    const pausedChildren = new MutationObserver(() => {
      if (held && !stopped && !hidden()) placePaused();
    });
    function freeze(now) {
      if (!painted || stopped) return;
      if (!held) {
        held = true;
        suspend();
        if (strips) {
          if (positionHost) host.style.position = "relative";
          pausedChildren.observe(host, { childList: true });
          if (host !== parent) pausedChildren.observe(parent, { childList: true });
        }
      }
      placePaused();
      if (!strips) return;
      for (const strip of strips) strip.clip.style.display = now ? "block" : "none";
    }
    function resume(force) {
      if (stopped) return;
      if (held) {
        held = false;
        pausedChildren.disconnect();
        if (strips) {
          if (positionHost && host.style.position === "relative") host.style.position = oldHostPosition;
          for (const { clip } of strips) clip.style.removeProperty("z-index");
          video.after(...strips.map(({ clip }) => clip));
        }
      }
      if (force) needsSample = true;
      queueFrame();
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      suspend();
      pausedChildren.disconnect();
      if (held && strips && positionHost && host.style.position === "relative")
        host.style.position = oldHostPosition;
      for (const strip of strips || []) strip.clip.remove();
      if (relative && parent.style.position === "relative") parent.style.position = oldPosition;
      if (below) below.stop();
    }
    return {
      stop,
      freeze,
      resume,
      suspend,
      path,
      host,
      video,
      parent,
      width,
      height,
      geometry: strips ? geometry : null,
      panel: below ? panel : null,
      panelWidth: below ? below.width : 0,
      panelHeight: below ? below.height : 0,
      panelX: below ? below.x : 0,
      panelY: below ? below.y : 0,
      contentBars,
      theater,
      frame: () => frame,
      connected: () => !stopped && surfaces.every(({ clip }) => clip.isConnected),
      detached: () => !stopped && surfaces.some(({ clip }) => !clip.isConnected)
    };
  }
  function startAmbient(initial, settings) {
    let options = initial;
    const appearance = document.createElement("style");
    const clipSelector = `[data-ffz-ambient-clip="${ID}"]`;
    const panelSelector = `[data-ffz-ambient-panel="${ID}"]`;
    const fadeEvent = `:changed:${FADE_SETTING}`;
    const theaterEvent = `:changed:${THEATER_SETTING}`;
    function syncAppearance() {
      const fade2 = settings.get(FADE_SETTING) === true ? `.video-player__container:is([data-paused="true"], [data-buffering="true"])
            ${clipSelector}, ${panelSelector}[data-ffz-player-faded="true"] {
          filter: grayscale(0.25) brightness(0.5);
        }` : "";
      appearance.textContent = `
      :root.tw-root--theme-light ${panelSelector} { opacity: 0.24; }
      ${fade2}`;
    }
    settings.on?.(fadeEvent, syncAppearance);
    settings.on?.(theaterEvent, schedule);
    syncAppearance();
    document.head.append(appearance);
    let video = null;
    let parent = null;
    let host = null;
    let media = null;
    let info = null;
    let layoutAncestors = /* @__PURE__ */ new Set();
    let layer;
    let economical;
    let redraw = false, rebuild = false, disposed = false;
    let pending = 0;
    let lastLayout = 0;
    let layoutTimer;
    const seen = /* @__PURE__ */ new Map();
    const resize = new ResizeObserver(schedule);
    const viewport = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) seen.set(target, isIntersecting);
      schedule();
    });
    const changes = new MutationObserver(schedule);
    const fade = new MutationObserver(syncFade);
    const tree = new MutationObserver((records) => {
      if (hidden()) return;
      if (video && !video.isConnected || info && !info.isConnected || layer?.detached() || records.some(({ type, target, addedNodes }) => {
        if (target instanceof Element && target.closest(CHAT)) return false;
        if (type === "attributes")
          return !!options.panel && (target === info || target.matches(STREAM_INFO));
        for (const node of addedNodes)
          if (node instanceof Element && (node.matches("video, " + STREAM_INFO) || node.querySelector("video, " + STREAM_INFO)))
            return true;
        return false;
      }))
        schedule();
    });
    const visibility = { attributes: true, attributeFilter: ["class", "style", "hidden", "aria-hidden"] };
    function syncFade() {
      const clip = info?.querySelector(panelSelector);
      if (clip) clip.dataset.ffzPlayerFaded = String(
        media?.dataset.paused === "true" || media?.dataset.buffering === "true"
      );
    }
    function clear() {
      layer?.stop();
      layer = void 0;
    }
    function find() {
      if (!channel() && !/^\/videos\/\d+/.test(location.pathname)) return null;
      let best = null;
      let area = 0;
      for (const item of document.querySelectorAll("video")) {
        if (!item.closest(PLAYER) || item.closest('[data-a-target="preview-card"]')) continue;
        const score = item.clientWidth * item.clientHeight;
        if (score > area) {
          best = item;
          area = score;
        }
      }
      return best;
    }
    function observe(next, wrap, nextHost, nextInfo) {
      const ancestors = /* @__PURE__ */ new Set();
      for (const element of [nextInfo, nextHost])
        for (let ancestor = element?.parentElement; ancestor; ancestor = ancestor.parentElement)
          ancestors.add(ancestor);
      if (next === video && wrap === parent && nextHost === host && nextInfo === info && ancestors.size === layoutAncestors.size && Array.from(ancestors).every((element) => layoutAncestors.has(element))) return;
      layoutAncestors = ancestors;
      resize.disconnect();
      viewport.disconnect();
      changes.disconnect();
      fade.disconnect();
      seen.clear();
      video = next;
      parent = wrap;
      host = nextHost;
      info = nextInfo;
      media = wrap?.closest(".video-player__container") ?? wrap;
      for (const target of /* @__PURE__ */ new Set([next, wrap, nextHost, nextInfo])) {
        if (!target) continue;
        resize.observe(target);
        changes.observe(target, visibility);
      }
      for (const ancestor of layoutAncestors) changes.observe(ancestor, visibility);
      if (nextHost) viewport.observe(nextHost);
      if (nextInfo) viewport.observe(nextInfo);
      if (media) fade.observe(media, { attributes: true, attributeFilter: ["data-paused", "data-buffering"] });
    }
    function eligiblePanel(panel, player) {
      if (document.fullscreenElement || seen.get(panel) === false || panel.closest("[hidden]") || getComputedStyle(panel).visibility !== "visible")
        return false;
      const a = panel.getBoundingClientRect(), b = player.getBoundingClientRect();
      return a.width > 0 && a.height > 0 && a.bottom > 0 && a.top < window.innerHeight && a.top >= b.bottom - 2 && a.top - b.bottom <= 48 && a.right > b.left && a.left < b.right;
    }
    function update() {
      pending = 0;
      if (hidden()) return;
      let next = find();
      const samePath = layer?.path === location.pathname;
      if (!next && layer?.video.paused && samePath && layer.host.isConnected)
        next = layer.video;
      const canHold = !!(layer && samePath && next === layer.video && next.paused && layer.frame() && layer.connected());
      const wrap = next?.parentElement ?? (canHold ? layer.parent : null);
      const nextHost = canHold ? layer.host : wrap && pauseHost(wrap);
      const panel = options.panel && channel() ? document.querySelector(STREAM_INFO) : null;
      observe(next, wrap, nextHost, panel);
      if (!next || !wrap || !nextHost || next.ended || next === document.pictureInPictureElement) {
        clear();
        return;
      }
      const theater = !document.fullscreenElement && (settings.get(THEATER_SETTING) === true || !!wrap.closest(THEATER_PLAYER));
      const measured = layout(next, wrap);
      const source = samePath && layer?.video === next && layer.parent === wrap ? layer.frame() : void 0;
      const contentBars = !measured && canHold && source ? bars(nextHost.clientWidth, nextHost.clientHeight, source.width, source.height) : measured?.bars ?? null;
      const geometry = options.player && seen.get(nextHost) !== false ? contentBars : null;
      const below = (measured || canHold) && panel && eligiblePanel(panel, nextHost) ? panel : null;
      const bounds = below && panelBounds(below, nextHost);
      const samePanel = below === layer?.panel && (!bounds || bounds.width === layer.panelWidth && bounds.height === layer.panelHeight && Math.abs(bounds.x - layer.panelX) < 0.5 && Math.abs(bounds.y - layer.panelY) < 0.5);
      const sameAxis = geometry?.sides === layer?.geometry?.sides;
      const sameSize = layer?.width === nextHost.clientWidth && layer.height === nextHost.clientHeight && geometry?.size === layer.geometry?.size && contentBars?.size === layer.contentBars?.size && contentBars?.sides === layer.contentBars?.sides;
      const sameResolution = !source || !next.videoWidth || source.width === next.videoWidth && source.height === next.videoHeight;
      const sameLayer = sameResolution && layer?.connected() && samePath && layer.video === next && layer.parent === wrap && layer.host === nextHost && layer.theater === theater && !rebuild;
      const keep = sameLayer && samePanel && sameAxis && sameSize;
      const needsRedraw = redraw;
      redraw = rebuild = false;
      const wait = lastLayout + HALO_LAYOUT_INTERVAL - performance.now();
      if (sameLayer && !keep && below === layer.panel && sameAxis && wait > 0) {
        layoutTimer ??= setTimeout(() => {
          layoutTimer = void 0;
          schedule();
        }, wait);
        if (canHold && !needsRedraw) layer.freeze(geometry);
        else layer.resume(needsRedraw);
        return;
      }
      clearTimeout(layoutTimer);
      layoutTimer = void 0;
      if (keep) {
        if (canHold && !needsRedraw) layer.freeze(geometry);
        else layer.resume(needsRedraw);
        return;
      }
      if (canHold && !measured && !below && !layer.panel && options.player && !geometry && !needsRedraw) {
        layer.freeze(null);
        return;
      }
      clear();
      if (!geometry && !below) return;
      if (!source && (next.seeking || next.readyState < 2)) return;
      economical ??= !hasGraphicsAcceleration();
      layer = lighting(
        next,
        wrap,
        nextHost,
        geometry,
        contentBars,
        below,
        { ...options, economical },
        theater,
        sameResolution ? source : void 0
      );
      lastLayout = performance.now();
      if (next.paused && source && sameResolution && !needsRedraw) layer?.freeze(geometry);
      else layer?.resume(!source || !sameResolution || needsRedraw);
      syncFade();
    }
    function schedule() {
      if (disposed || pending || hidden()) return;
      pending = requestAnimationFrame(update);
    }
    function changed(event) {
      if (event.target instanceof HTMLVideoElement && event.target !== video && !event.target.closest(PLAYER)) return;
      if (event.type === "resize" && !(event.target instanceof HTMLVideoElement)) return;
      if (event.target === video) {
        if (event.type === "pause" && !hidden()) layer?.freeze(layer.geometry);
        if (event.type === "seeked" || event.type === "loadeddata") redraw = true;
      }
      schedule();
    }
    function suspend() {
      cancelAnimationFrame(pending);
      clearTimeout(layoutTimer);
      layoutTimer = void 0;
      pending = 0;
      layer?.suspend();
    }
    function visibilityChanged() {
      if (hidden()) suspend();
      else schedule();
    }
    function layoutChanged(event) {
      if (info && (event.target === document || layoutAncestors.has(event.target)))
        schedule();
    }
    const events = [
      "playing",
      "canplay",
      "loadeddata",
      "resize",
      "pause",
      "seeked",
      "emptied",
      "ended",
      "enterpictureinpicture",
      "leavepictureinpicture",
      "fullscreenchange"
    ];
    for (const event of events) document.addEventListener(event, changed, true);
    document.addEventListener("visibilitychange", visibilityChanged);
    document.addEventListener("scroll", layoutChanged, { capture: true, passive: true });
    document.addEventListener("transitionend", layoutChanged);
    const navigation = window.navigation;
    navigation?.addEventListener("currententrychange", schedule);
    window.addEventListener("popstate", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", visibilityChanged);
    window.addEventListener("pagehide", suspend);
    tree.observe(document.body, { subtree: true, childList: true, attributeFilter: ["id"] });
    schedule();
    return {
      setOptions(next) {
        const changed2 = options.smooth !== next.smooth || options.fps !== next.fps || options.panel !== next.panel || options.player !== next.player || options.halo.dim !== next.halo.dim || options.halo.saturation !== next.halo.saturation;
        options = next;
        syncAppearance();
        if (changed2) {
          rebuild = true;
          schedule();
        }
      },
      stop() {
        disposed = true;
        settings.off?.(fadeEvent, syncAppearance);
        settings.off?.(theaterEvent, schedule);
        appearance.remove();
        suspend();
        for (const event of events) document.removeEventListener(event, changed, true);
        document.removeEventListener("visibilitychange", visibilityChanged);
        document.removeEventListener("scroll", layoutChanged, true);
        document.removeEventListener("transitionend", layoutChanged);
        navigation?.removeEventListener("currententrychange", schedule);
        window.removeEventListener("popstate", schedule);
        window.removeEventListener("resize", schedule);
        window.removeEventListener("pageshow", visibilityChanged);
        window.removeEventListener("pagehide", suspend);
        resize.disconnect();
        viewport.disconnect();
        changes.disconnect();
        fade.disconnect();
        tree.disconnect();
        clear();
      }
    };
  }

  // src/core/playback.ts
  function listenPlayback(state, receive) {
    let source = null, backup = null, closed = false;
    let retryAt = 0, failures = 0, lastBind = 0;
    let lastGlobal = Date.now();
    function dropBackup() {
      const old = backup;
      backup = null;
      try {
        old?.stop?.()?.catch?.(() => {
        });
      } catch {
      }
    }
    function failed(entry) {
      if (entry !== backup) return;
      dropBackup();
      retryAt = Date.now() + Math.min(6e4, 5e3 * 2 ** Math.min(failures++, 4));
    }
    function decode(raw, scoped) {
      if (closed || !raw) return;
      let msg;
      try {
        msg = typeof raw === "string" ? JSON.parse(raw) : raw;
      } catch {
        return;
      }
      if (msg?.type !== "viewcount" || !valid(msg.viewers)) return;
      const id = msg.channel_id ?? msg.broadcaster_id ?? msg.channelID;
      if (id != null && state.channelId && String(id) !== state.channelId) return;
      const now = Date.now();
      const server = Number(msg.server_time);
      if (Number.isFinite(server) && server > 0) {
        if (server <= state.lastServer) {
          if (!scoped && backup && server === state.lastServer) {
            lastGlobal = now;
            failures = 0;
            dropBackup();
          }
          return;
        }
        state.lastServer = server;
      } else if (now - state.lastDelivery < 3e3) return;
      state.lastDelivery = now;
      const trusted = scoped || id != null && String(id) === state.channelId;
      if (!scoped) {
        lastGlobal = now;
        failures = 0;
        dropBackup();
      } else if (backup) {
        failures = 0;
        backup.last = now;
      }
      receive({
        viewers: msg.viewers,
        trusted,
        at: now,
        server: Number.isFinite(server) && server > 0 ? server : null
      });
    }
    function globalEvent(e) {
      decode(e.detail, false);
    }
    function unbind() {
      try {
        source?.removeEventListener("notification", globalEvent);
      } catch {
      }
      source = null;
    }
    function maintain(force = false) {
      if (closed) return;
      const now = Date.now();
      const target = window.__twitch_pubsub_events;
      if (force || source !== target || now - lastGlobal >= GAP && now - lastBind >= PERIOD) {
        unbind();
        lastBind = now;
        if (target?.addEventListener) {
          try {
            target.addEventListener("notification", globalEvent);
            source = target;
          } catch {
          }
        }
      }
      if (force) {
        dropBackup();
        retryAt = 0;
        failures = 0;
      }
      if (now - lastGlobal < GAP || !state.channelId || !navigator.onLine) return;
      if (backup && now - backup.last >= GAP) failed(backup);
      if (backup || now < retryAt) return;
      const entry = backup = { last: now };
      try {
        const client = window.__twitch_pubsub_client;
        if (typeof client?.listen !== "function") return failed(entry);
        const stop = client.listen({ topic: "video-playback-by-id." + state.channelId }, (raw) => {
          if (backup === entry) decode(raw, true);
        });
        if (typeof stop !== "function") return failed(entry);
        entry.stop = stop;
        if (stop.listenPromise)
          Promise.resolve(stop.listenPromise).then(
            (result) => {
              if (result?.status === "error") failed(entry);
            },
            () => failed(entry)
          );
      } catch {
        failed(entry);
      }
    }
    return {
      maintain,
      close() {
        closed = true;
        unbind();
        dropBackup();
      }
    };
  }

  // src/core/twitch.ts
  var name = (value) => ({ kind: "Name", value });
  var variable = { kind: "Variable", name: name("name") };
  var select = (...selections) => ({ kind: "SelectionSet", selections });
  var field = (key, child, args = []) => ({
    kind: "Field",
    name: name(key),
    arguments: args,
    directives: [],
    ...child ? { selectionSet: select(...[child].flat()) } : {}
  });
  function makeQuery(history, event = false) {
    const fields = [
      field("channel", field("chatters", field("count")), [
        { kind: "Argument", name: name("name"), value: variable }
      ])
    ];
    if (history)
      fields.push(
        field(
          "user",
          [field("id"), field("stream", event ? field("id") : [field("id"), field("viewersCount")])],
          [{ kind: "Argument", name: name("login"), value: variable }]
        )
      );
    return {
      kind: "Document",
      definitions: [
        {
          kind: "OperationDefinition",
          operation: "query",
          name: name(event ? "FFZExtraEvent" : history ? "FFZExtraHistory" : "GetChannelChattersCount"),
          variableDefinitions: [
            {
              kind: "VariableDefinition",
              variable,
              directives: [],
              type: { kind: "NonNullType", type: { kind: "NamedType", name: name("String") } }
            }
          ],
          directives: [],
          selectionSet: select(...fields)
        }
      ]
    };
  }
  var query = makeQuery(true);
  var eventQuery = makeQuery(true, true);
  var chatOnly = makeQuery(false);
  var FULL_QUERY_RETRY = 5 * 6e4;
  function pageNumberFormat() {
    const language = globalThis.document?.documentElement.lang;
    try {
      return language ? new Intl.NumberFormat(language) : format;
    } catch {
      return format;
    }
  }
  var viewerFormat = pageNumberFormat();
  function parseViewerCount(raw, numbers = viewerFormat) {
    const normalize = (value) => value.replace(/[\u00a0\u202f]/g, " ");
    const text = normalize(raw.trim());
    const count = Number(text.replace(/\D/g, ""));
    return valid(count) && (/^\d+$/.test(text) || text === normalize(numbers.format(count))) ? count : null;
  }
  async function timed(promise) {
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("Twitch request timed out")), 12e3);
        })
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
  async function broadcastStatus(client, login) {
    const { data, error, errors } = await timed(
      client.query({
        query,
        variables: { name: login },
        fetchPolicy: "no-cache",
        errorPolicy: "all"
      })
    );
    if (error || errors?.length || !data?.user?.id) return void 0;
    const stream = data.user.stream;
    if (stream === null) return null;
    return stream?.id ? login + "/" + stream.id : void 0;
  }
  function displayedViewers(ffz) {
    const node = document.querySelector(native);
    const alt = document.querySelector(alternative + " .ffz-stat-text");
    const value = node && ffz.resolve("site.fine")?.getReactInstance?.(node)?.memoizedProps?.children?.props?.value;
    if (valid(value)) return value;
    return parseViewerCount(alt?.textContent ?? node?.textContent ?? "");
  }
  async function sample(ffz, client, state, history, event) {
    const request = (doc) => timed(
      client.query({
        query: doc,
        variables: { name: state.login },
        fetchPolicy: "no-cache",
        errorPolicy: "all"
      })
    );
    let data;
    let offline = false;
    if (history && Date.now() >= (state.retryFullQueryAt ?? 0)) {
      try {
        const result = await request(event?.trusted ? eventQuery : query);
        data = result.data;
        offline = !!data?.user?.id && data.user.stream === null && !result.errors?.length && !result.error;
        state.retryFullQueryAt = !data?.channel && !data?.user && (result.errors?.length || result.error) ? Date.now() + FULL_QUERY_RETRY : void 0;
      } catch (error) {
        const err = error;
        const status = err.networkError?.statusCode ?? err.statusCode;
        if (status !== 400 && !err.graphQLErrors?.length) throw err;
        state.retryFullQueryAt = Date.now() + FULL_QUERY_RETRY;
      }
    }
    if (!history || state.retryFullQueryAt !== void 0) data = (await request(chatOnly)).data;
    const chat = data?.channel?.chatters?.count;
    if (data?.user?.id != null) state.channelId = String(data.user.id);
    const stream = data?.user?.stream;
    let id = stream?.id;
    if (history && !id && stream === void 0) {
      try {
        const meta = await timed(
          Promise.resolve(ffz.resolve("site.twitch_data")?.getStreamMeta?.(null, state.login))
        );
        id = meta?.id;
      } catch {
      }
    }
    if (!valid(chat) && !id && !offline) throw new Error("No Twitch data");
    return {
      stream: id ? state.login + "/" + id : offline ? null : void 0,
      t: event?.at ?? Date.now(),
      viewers: event?.trusted ? event.viewers : valid(stream?.viewersCount) ? stream.viewersCount : displayedViewers(ffz),
      chat: valid(chat) ? chat : null
    };
  }

  // src/core/storage.ts
  function slotFor(t, server) {
    if (!server) return Math.floor(t / PERIOD);
    const slot = server * 1e3 / PERIOD;
    return Number.isInteger(slot) ? slot + 1e-6 : slot;
  }
  var opening;
  async function historyDatabaseName() {
    const current = ID + "-history";
    if (preview) return current;
    const legacy = LEGACY_ID + "-history";
    if (!indexedDB.databases) return legacy;
    const databases = await indexedDB.databases().catch(() => null);
    if (!databases) return legacy;
    const names = new Set(databases.map((db) => db.name));
    return names.has(legacy) && !names.has(current) ? legacy : current;
  }
  function database() {
    return opening ??= historyDatabaseName().then(openDatabase);
  }
  function openDatabase(name2) {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(name2, 2);
      req.onupgradeneeded = (event) => {
        const current = req.result.createObjectStore("current");
        if (event.oldVersion === 0) {
          const store = req.result.createObjectStore("samples", { keyPath: ["stream", "slot"] });
          store.createIndex("time", "t");
          return;
        }
        const samples = req.transaction.objectStore("samples");
        const cursor = samples.index("time").openCursor(null, "prev");
        const latest = /* @__PURE__ */ new Map();
        cursor.onsuccess = () => {
          const row = cursor.result;
          if (!row) return;
          const { stream, t } = row.value;
          const login = stream.split("/")[0];
          if (!latest.has(login)) {
            latest.set(login, stream);
            current.put({ stream, observed: t }, login);
          } else if (latest.get(login) !== stream) row.delete();
          row.continue();
        };
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("Storage is busy"));
      req.onsuccess = () => {
        const db = req.result;
        try {
          localStorage.removeItem(ID + ".retentionDays");
        } catch {
        }
        db.onversionchange = () => {
          db.close();
          opening = null;
        };
        resolve(db);
      };
    });
  }
  var stores = ["samples", "current"];
  async function clearHistory() {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, "readwrite");
      for (const name2 of stores) tx.objectStore(name2).clear();
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  }
  async function hasCachedStream(login) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const read = db.transaction("current").objectStore("current").getKey(login);
      read.onsuccess = () => resolve(read.result !== void 0);
      read.onerror = () => reject(read.error);
    });
  }
  async function updateBroadcast(login, stream, observed, point, load = false) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, "readwrite");
      const current = tx.objectStore("current");
      const samples = tx.objectStore("samples");
      const read = current.get(login);
      let rows;
      read.onsuccess = () => {
        const old = read.result;
        if (old && old.observed > observed && old.stream !== stream) return;
        if (old && old.stream !== stream) {
          samples.delete(IDBKeyRange.bound([old.stream], [old.stream, []]));
        }
        if (!stream) {
          current.delete(login);
          return;
        }
        current.put({ stream, observed: Math.max(observed, old?.observed ?? 0) }, login);
        if (point) samples.put(point);
        if (load) rows = samples.getAll(IDBKeyRange.bound([stream], [stream, []]));
      };
      tx.oncomplete = () => resolve(rows?.result ?? null);
      tx.onabort = () => reject(tx.error || new Error("Storage is unavailable"));
    });
  }

  // src/modules/history-options.ts
  var CLEARED = ID + ".clearedAt";
  function resetPoints(state) {
    state.points = [];
    state.cleared = true;
    state.loaded = false;
    state.generation = (state.generation ?? 0) + 1;
    state.pending = null;
  }
  function csv(points) {
    const lines = points.map((p) => [new Date(p.t).toISOString(), p.viewers, p.chat].join(","));
    return ["time_utc,viewers,chat", ...lines, ""].join("\r\n");
  }
  function historyOptions(section, close, getState, refresh) {
    const toggle = document.createElement("button");
    toggle.className = "options";
    toggle.textContent = "⋯";
    toggle.setAttribute("aria-label", labels.actions);
    toggle.title = labels.actions;
    close.before(toggle);
    const tools = document.createElement("div");
    tools.className = "tools";
    const download = document.createElement("button");
    download.textContent = labels.export;
    const clear = document.createElement("button");
    clear.textContent = labels.clear;
    const error = document.createElement("span");
    error.setAttribute("role", "alert");
    tools.append(download, clear, error);
    section.append(tools);
    function sync() {
      if (tools.hidden) return;
      download.disabled = !getState()?.points.length;
    }
    function show(open) {
      tools.hidden = !open;
      sync();
      toggle.setAttribute("aria-expanded", String(open));
      error.textContent = "";
    }
    show(false);
    toggle.onclick = () => {
      show(tools.hasAttribute("hidden"));
      refresh();
    };
    download.onclick = () => {
      const state = getState();
      if (!state?.points.length) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([csv(state.points)], { type: "text/csv;charset=utf-8" }));
      link.download = "ffz-extra-" + state.login + "-" + state.points[0].t + ".csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 3e4);
    };
    clear.onclick = async () => {
      if (!window.confirm(labels.confirm)) return;
      clear.disabled = true;
      try {
        await clearHistory();
        const active = getState();
        if (active) resetPoints(active);
        show(false);
        try {
          localStorage.setItem(CLEARED, String(Date.now()));
        } catch {
        }
      } catch {
        error.textContent = labels.saveError;
      } finally {
        clear.disabled = false;
        refresh();
      }
    };
    return {
      hide: () => show(false),
      sync
    };
  }

  // src/modules/timeline.ts
  function timeline(points, left, right) {
    const width = Math.max(0, right - left);
    let duration = 0, count = 0;
    for (let i = 1; i < points.length; i++) {
      const delta = points[i].t - points[i - 1].t;
      if (delta > GAP) count++;
      else duration += delta;
    }
    const gapWidth = count ? duration ? Math.min(18, width * 0.32 / count) : width / count : 0;
    const scale = duration ? (width - gapWidth * count) / duration : 0;
    const positions = /* @__PURE__ */ new Map();
    const breaks = [];
    let pos = points.length === 1 ? left + width / 2 : left;
    for (const [i, p] of points.entries()) {
      if (i) {
        const delta = p.t - points[i - 1].t;
        if (delta > GAP) {
          breaks.push({ center: pos + gapWidth / 2, duration: delta });
          pos += gapWidth;
        } else pos += delta * scale;
      }
      positions.set(p, pos);
    }
    function x(p) {
      return positions.get(p);
    }
    function nearest(px) {
      let low = 0, high = points.length - 1;
      while (low < high) {
        const mid = low + high >>> 1;
        if (x(points[mid]) < px) low = mid + 1;
        else high = mid;
      }
      const before = points[low - 1], after = points[low];
      return before && px - x(before) < x(after) - px ? before : after;
    }
    function hit(px) {
      const gap = breaks.find((b) => Math.abs(px - b.center) < gapWidth * 0.34);
      return gap ? { gap } : { point: nearest(px) };
    }
    return { x, breaks, gapWidth, nearest, hit };
  }

  // src/modules/history.css
  var history_default = "* {\n  box-sizing: border-box;\n}\nsection {\n  background: #18181b;\n  color: #efeff1;\n  color-scheme: dark;\n  border-radius: 4px;\n  border: 1px solid #ffffff24;\n  padding: 10px 12px 12px;\n  box-shadow: 0 3px 10px #0006;\n  font:\n    14px/1.4 Inter,\n    Arial,\n    sans-serif;\n  font-variant-numeric: tabular-nums;\n  user-select: none;\n}\nheader,\nnav,\nbutton {\n  display: flex;\n  align-items: center;\n}\nheader {\n  padding-bottom: 6px;\n  border-bottom: 1px solid #ffffff24;\n  font-size: 14px;\n  font-weight: 600;\n  gap: 9px;\n}\ntime,\nsmall {\n  color: #adadb8;\n  font-size: 12px;\n  font-weight: 400;\n}\ntime {\n  margin-left: auto;\n}\nbutton {\n  background: none;\n  color: inherit;\n  border: none;\n  font: inherit;\n  padding: 0;\n  cursor: pointer;\n  gap: 6px;\n}\n.close {\n  justify-content: center;\n  width: 26px;\n  height: 26px;\n  border-radius: 4px;\n  font: 21px Arial;\n}\n.close:hover {\n  background: #8080803d;\n}\nnav {\n  flex-wrap: wrap;\n  gap: 4px 18px;\n  margin: 7px 0 10px;\n  font-size: 13px;\n}\nnav button {\n  padding: 3px 0;\n}\nnav i {\n  width: 9px;\n  height: 9px;\n  border-radius: 50%;\n}\nnav button[aria-pressed='false'] {\n  opacity: 0.55;\n  text-decoration: line-through;\n}\ncanvas {\n  display: block;\n  width: 100%;\n  height: 166px;\n  cursor: crosshair;\n  touch-action: pan-y;\n}\nsmall {\n  display: block;\n  text-align: center;\n  margin-top: 5px;\n}\nsmall:empty,\ncanvas[hidden] {\n  display: none;\n}\n@media (max-width: 380px) {\n  section {\n    padding: 10px;\n  }\n  nav {\n    gap: 4px 9px;\n    font-size: 12px;\n  }\n}\n\n.options {\n  font-size: 20px;\n  border-radius: 4px;\n  width: 26px;\n  height: 26px;\n  justify-content: center;\n}\n.options:hover,\n.options[aria-expanded='true'] {\n  background: #8080803d;\n}\n.tools:not([hidden]) {\n  margin-top: 10px;\n  padding-top: 9px;\n  border-top: 1px solid #80808044;\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px 16px;\n  font-size: 12px;\n}\n.tools [role='alert'] {\n  width: 100%;\n}\n.tools [role='alert']:empty {\n  display: none;\n}\n.tools button {\n  color: #bf94ff;\n}\n.tools button:last-of-type {\n  color: #ff8280;\n}\n.tools button:hover {\n  text-decoration: underline;\n}\n.tools button:disabled {\n  opacity: 0.5;\n  cursor: default;\n}\n";

  // src/modules/history.ts
  function popup(badge, getState) {
    const host = document.createElement("div");
    host.id = ID + "-history";
    host.style.cssText = "position:fixed;z-index:2147483646;width:min(420px,calc(100vw - 20px));";
    const root = host.attachShadow({ mode: "open" });
    const create = (parent, tag, cls = "", text) => {
      const node = document.createElement(tag);
      node.className = cls;
      if (text != null) node.textContent = text;
      parent.append(node);
      return node;
    };
    create(root, "style", "", history_default);
    const section = create(root, "section");
    section.setAttribute("role", "dialog");
    section.setAttribute("aria-label", labels.history);
    const header = create(section, "header", "", labels.history);
    const stamp = create(header, "time");
    const close = create(header, "button", "close", "×");
    close.setAttribute("aria-label", labels.close);
    const legend = create(section, "nav");
    const series = ["viewers", "chat"].map((key, i) => {
      const btn = create(legend, "button");
      const dot = create(btn, "i");
      btn.append(i ? labels.chat : labels.viewers);
      const value = create(btn, "b");
      btn.setAttribute("aria-pressed", "true");
      btn.onclick = () => {
        const other = series[1 - i].btn;
        const on = btn.getAttribute("aria-pressed") === "true";
        if (on) other.setAttribute("aria-pressed", "true");
        btn.setAttribute("aria-pressed", String(!on));
        draw();
      };
      return { key, btn, dot, value };
    });
    const canvas = create(section, "canvas");
    canvas.setAttribute("role", "img");
    const note = create(section, "small");
    const options = historyOptions(section, close, getState, () => resize());
    const context = canvas.getContext("2d");
    let pointer = null, pending = 0;
    const clock = (t, seconds) => new Date(t).toLocaleTimeString(locale, {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      second: seconds ? "2-digit" : void 0
    });
    function draw() {
      if (!host.isConnected) return;
      const state = getState();
      if (!state) return hide();
      options.sync();
      const points = state.points;
      const colors = ["#bf94ff", "#13d9bc"];
      const last = points.at(-1);
      note.textContent = state.missing && state.missing >= 3 ? labels.unavailable : state.cleared && !last ? labels.cleared : state.error ? labels.retry : state.memory ? labels.memory : !last ? state.busy ? labels.loading : labels.unknown : "";
      canvas.hidden = !last;
      const width = canvas.clientWidth, height = canvas.clientHeight;
      const ctx = context, ratio = Math.min(devicePixelRatio || 1, 3);
      const from = points[0]?.t, span = last ? last.t - from : 0;
      const left = 48, right = width - 6, bottom = height - 26;
      const { x, breaks, gapWidth, nearest, hit } = timeline(points, left, right);
      let selected = last;
      let guide = null;
      let pause = 0;
      if (pointer !== null && span && width && last) {
        const { point, gap } = hit(pointer);
        selected = point;
        if (gap) {
          pause = gap.duration;
          guide = gap.center;
        } else if (point) guide = x(point);
      }
      if (pause) {
        const seconds = Math.round(pause / 1e3);
        const duration = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
        stamp.textContent = labels.gap + " " + duration;
      } else stamp.textContent = selected ? clock(selected.t, true) : "";
      series.forEach(({ dot, value, key }, i) => {
        dot.style.background = colors[i];
        value.textContent = pause ? "—" : fmt((selected || state)[key]);
      });
      if (!width || !last) return;
      canvas.setAttribute(
        "aria-label",
        labels.from + clock(from, true) + labels.to + clock(last.t, true) + labels.viewersValue + fmt(last.viewers) + labels.chatValue + fmt(last.chat)
      );
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.scale(ratio, ratio);
      ctx.font = "12px Inter, Arial, sans-serif";
      ctx.textBaseline = "middle";
      const muted = getComputedStyle(stamp).color;
      const visible = series.map((s) => s.btn.getAttribute("aria-pressed") === "true");
      let max = 1;
      for (const p of points)
        series.forEach(({ key }, i) => {
          if (visible[i]) max = Math.max(max, p[key] || 0);
        });
      const unit = 10 ** Math.floor(Math.log10(max / 3));
      const step = Math.max(1, Math.ceil(max / 3 / unit) * unit);
      const y = (v) => bottom - v / (3 * step) * (bottom - 10);
      ctx.textAlign = "right";
      for (let i = 0; i <= 3; i++) {
        const n = step * i, row = y(n);
        ctx.fillStyle = muted;
        ctx.fillText(
          n >= 1e6 ? n / 1e6 + "M" : n >= 1e4 ? n / 1e3 + labels.k : fmt(n),
          left - 8,
          row
        );
        ctx.fillStyle = "#88888f40";
        ctx.fillRect(left, row, right - left, 1);
      }
      ctx.fillStyle = muted;
      const intervals = span ? span < 18e4 || width < 265 ? 1 : width < 340 ? 2 : 3 : 0;
      let previousEnd = left - 10;
      for (let i = 0; i <= intervals; i++) {
        const p = nearest(left + (right - left) * i / (intervals || 1));
        const text = clock(p.t, span < 18e4);
        const size = ctx.measureText(text).width;
        const offset = !intervals ? x(p) - size / 2 : !i ? left : i === intervals ? right - size : x(p) - size / 2;
        if (i && i !== intervals && (offset < previousEnd + 8 || offset + size > right - size - 8))
          continue;
        ctx.textAlign = "left";
        ctx.fillText(text, offset, height - 8);
        previousEnd = offset + size;
      }
      if (breaks.length) {
        ctx.strokeStyle = muted;
        ctx.lineWidth = 1.4;
        for (const { center } of breaks) {
          if (gapWidth < 8) {
            ctx.fillRect(center - 0.5, bottom - 2, 1, 5);
            continue;
          }
          const d = gapWidth < 13 ? 1.35 : 2.3;
          ctx.beginPath();
          for (const row of [bottom, (bottom + 10) / 2]) {
            for (const dx of [-d, d]) {
              ctx.moveTo(center + dx - d * 0.7, row + 4);
              ctx.lineTo(center + dx + d * 0.7, row - 4);
            }
          }
          ctx.stroke();
        }
      }
      if (guide !== null) {
        ctx.fillStyle = "#8c8c9790";
        ctx.fillRect(guide, 6, 1, bottom - 6);
      }
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const circle = (a, b, r, c) => {
        ctx.beginPath();
        ctx.arc(a, b, r, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
      };
      series.forEach(({ key }, i) => {
        if (!visible[i]) return;
        const color = colors[i];
        let segment = [];
        function finish() {
          if (!segment.length) return;
          const first = segment[0], end = segment.at(-1);
          if (segment.length === 1) circle(x(first), y(first[key]), 2.7, color);
          else {
            ctx.beginPath();
            segment.forEach((p) => ctx.lineTo(x(p), y(p[key])));
            ctx.lineWidth = 2.1;
            ctx.strokeStyle = color;
            ctx.stroke();
            if (i === 0) {
              ctx.lineTo(x(end), bottom);
              ctx.lineTo(x(first), bottom);
              ctx.closePath();
              ctx.fillStyle = color + "29";
              ctx.fill();
            }
          }
          segment = [];
        }
        for (const p of points) {
          if (!valid(p[key]) || segment.length && p.t - segment.at(-1).t > GAP) finish();
          if (valid(p[key])) segment.push(p);
        }
        finish();
        if (selected && valid(selected[key])) circle(x(selected), y(selected[key]), 3.3, color);
      });
    }
    function position() {
      if (!host.isConnected) return;
      const box = badge.getBoundingClientRect(), w = host.offsetWidth, h = host.offsetHeight;
      if (!box.width || box.bottom < 0 || box.top > innerHeight) return hide();
      const top = box.bottom + h + 16 <= innerHeight ? box.bottom + 8 : box.top - h - 8;
      host.style.left = Math.max(8, Math.min(innerWidth - w - 8, box.right - w + 70)) + "px";
      host.style.top = Math.max(6, Math.min(innerHeight - h - 6, top)) + "px";
    }
    const outside = (e) => {
      if (!e.composedPath().includes(host) && !badge.contains(e.target)) hide();
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        hide();
        badge.focus({ preventScroll: true });
      }
    };
    const resize = () => {
      draw();
      position();
    };
    const observer = new ResizeObserver(resize);
    function hide() {
      if (!host.isConnected) return;
      options.hide();
      observer.disconnect();
      host.remove();
      badge.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(pending);
      pointer = null;
    }
    function toggle(e) {
      e.stopPropagation();
      e.preventDefault();
      if (host.isConnected) return hide();
      if (!getState()?.history) return;
      document.body.append(host);
      badge.setAttribute("aria-expanded", "true");
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("keydown", escape, true);
      window.addEventListener("scroll", position, true);
      window.addEventListener("resize", resize);
      observer.observe(section);
      resize();
    }
    function move(e) {
      pointer = e.clientX - canvas.getBoundingClientRect().left;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(draw);
    }
    canvas.onpointermove = canvas.onpointerdown = move;
    canvas.onpointerleave = (e) => {
      if (e.pointerType === "mouse") {
        pointer = null;
        draw();
      }
    };
    close.onclick = hide;
    badge.onclick = toggle;
    return { hide, refresh: resize, position };
  }

  // src/modules/viewers.ts
  function startCounter(ffz, settings) {
    const badge = document.createElement("button");
    badge.type = "button";
    badge.id = ID + "-chatters";
    badge.style.cssText = "display:inline-flex;align-items:center;margin-inline-start:.35em;color:var(--color-text-live,#ff8280);font:inherit;font-weight:600;padding:0;border:none;white-space:nowrap;font-variant-numeric:tabular-nums;background:none";
    let current = null;
    const panel = popup(badge, () => current);
    function reset() {
      if (current) {
        clearTimeout(current.flush ?? void 0);
        current.listener?.close();
      }
      current = null;
      panel.hide();
      badge.remove();
      watch();
    }
    function render(s) {
      const alt = document.querySelector(alternative);
      const node = document.querySelector(native);
      const target = [alt, node].find((el) => el?.getClientRects().length);
      if (!target || !settings.get(ENABLED)) {
        badge.remove();
        watch();
        panel.hide();
        return;
      }
      if (target === alt) {
        if (badge.parentNode !== alt) alt.append(badge);
      } else if (target.nextSibling !== badge) target.after(badge);
      watch();
      const label = "(" + (s.chat == null && !s.answered ? "…" : fmt(s.chat)) + ")";
      if (badge.textContent !== label) badge.textContent = label;
      let tip = valid(s.chat) ? labels.chatCount + fmt(s.chat) : s.answered ? labels.noChat : labels.query;
      if (valid(s.chat) && valid(s.viewers) && s.viewers > 0)
        tip += labels.ratio + (100 * s.chat / s.viewers).toLocaleString(locale, { maximumFractionDigits: 1 }) + " %";
      if ((s.missing ?? 0) >= 3) tip = labels.unavailable;
      if (s.history) tip += labels.open;
      if (s.mode === "poll") tip += labels.poll;
      if (s.mode === "event") tip += labels.events;
      if (badge.title !== tip) badge.title = tip;
      panel.position();
    }
    function active(s) {
      return current === s && s.login === channel() && (settings.get(ENABLED) || s.history) && s.history === (settings.get(HISTORY) !== false);
    }
    function allowed(s) {
      return active(s) && (!document.hidden || s.history && settings.get(BACKGROUND) !== false);
    }
    function queueEvent(s, event) {
      if (!allowed(s) || !navigator.onLine) return;
      s.pending = event;
      if (!s.flush)
        s.flush = window.setTimeout(
          () => {
            s.flush = null;
            if (allowed(s)) tick();
          },
          event.trusted ? 0 : 450
        );
    }
    let checked = null;
    async function checkWithoutBadge(login, client) {
      try {
        if (!await hasCachedStream(login) || channel() !== login || checked !== login) return;
        const start = Date.now();
        const stream = await broadcastStatus(client, login);
        if (stream !== void 0 && checked === login && channel() === login)
          await updateBroadcast(login, stream, start);
      } catch {
      }
    }
    function activeChannel() {
      const login = channel(), history = settings.get(HISTORY) !== false;
      if (checked !== login) checked = null;
      if (!login || !settings.get(ENABLED) && !history) return current ? reset() : void 0;
      if (current && (current.login !== login || current.history !== history)) reset();
      if (document.hidden && (!history || settings.get(BACKGROUND) === false)) {
        if (current) {
          current.listener?.close();
          current.listener = null;
          current.pending = null;
          current.paused = true;
        }
        return;
      }
      const onPage = document.querySelector(native + ", " + alternative);
      if (!onPage && !(current?.stream && history && document.hidden)) {
        if (history && !document.hidden && navigator.onLine && checked !== login) {
          const client = ffz.resolve("site.apollo")?.client;
          if (client?.query) {
            checked = login;
            void checkWithoutBadge(login, client);
          }
        }
        return reset();
      }
      checked = null;
      if (!current && !document.hidden && ![document.querySelector(native), document.querySelector(alternative)].some(
        (el) => el?.getClientRects().length
      ))
        return;
      if (!current) {
        current = {
          login,
          history,
          next: 0,
          points: [],
          busy: false,
          answered: false,
          lastServer: 0,
          lastDelivery: 0,
          errors: 0,
          started: Date.now()
        };
        badge.setAttribute("aria-expanded", "false");
        badge.style.cursor = history ? "pointer" : "help";
        if (history) badge.setAttribute("aria-haspopup", "dialog");
        else badge.removeAttribute("aria-haspopup");
      }
      return current;
    }
    function prepare(s, now) {
      if (s.paused || s.next && now - s.next > PERIOD && !s.busy) {
        s.chat = null;
        s.answered = false;
      }
      s.listener ??= listenPlayback(s, (event) => queueEvent(s, event));
      s.listener.maintain();
      if (s.paused) {
        s.paused = false;
        s.next = 0;
        s.started = now;
      }
      if (!document.hidden) render(s);
    }
    function tick() {
      const s = activeChannel();
      if (!s || !navigator.onLine) return;
      const now = Date.now();
      prepare(s, now);
      if (s.busy || s.flush || !s.pending && now < s.next) return;
      const client = ffz.resolve("site.apollo")?.client;
      if (!client?.query) {
        s.waitingSince ??= now;
        if (now - s.waitingSince > 12e3) {
          s.answered = true;
          s.chat = null;
          s.error = true;
          if (now - s.waitingSince >= GAP) s.missing = 3;
          if (!document.hidden) {
            render(s);
            panel.refresh();
          }
        }
        return;
      }
      s.waitingSince = null;
      void fetchSample(s, client, now);
    }
    async function fetchSample(s, client, now) {
      const history = s.history;
      let event = s.pending;
      s.pending = null;
      if (event && now - event.at > PERIOD) event = null;
      if (event && !event.trusted) event.trusted = displayedViewers(ffz) === event.viewers;
      const generation = s.generation;
      s.busy = true;
      try {
        const result = await sample(ffz, client, s, history, event);
        if (!allowed(s) || generation !== s.generation) return;
        s.chat = result.chat;
        s.viewers = result.viewers;
        s.answered = true;
        s.error = !valid(result.chat);
        s.errors = 0;
        s.missing = s.error ? (s.missing ?? 0) + 1 : 0;
        s.mode = event ? "event" : now - s.started >= GAP ? "poll" : "start";
        s.next = s.error || s.mode === "poll" || history && !result.stream ? now + PERIOD : now + GAP;
        if (history) await record(s, result, event, generation, now);
      } catch (err) {
        if (!allowed(s) || generation !== s.generation) return;
        if (!s.error) console.warn("[FFZ Extra]", String(err));
        s.answered = true;
        s.chat = null;
        s.error = true;
        s.missing = (s.missing ?? 0) + 1;
        s.next = Date.now() + Math.min(PERIOD, 5e3 * 2 ** Math.min(s.errors++, 3));
      } finally {
        s.busy = false;
        if (allowed(s)) {
          if (!document.hidden) {
            render(s);
            panel.refresh();
          }
          if ((s.pending || generation !== s.generation) && !s.flush) tick();
        }
      }
    }
    async function record(s, result, event, generation, observed) {
      if (result.stream === void 0) return;
      if (result.stream === null) {
        s.stream = null;
        s.points = [];
        s.loaded = false;
        if (!s.memory) {
          try {
            await updateBroadcast(s.login, null, observed);
          } catch {
            s.memory = true;
          }
        }
        return;
      }
      const p = { ...result, stream: result.stream, slot: slotFor(result.t, event?.server) };
      if (s.stream !== p.stream) {
        s.points = [];
        s.stream = p.stream;
        s.loaded = false;
      }
      if (!valid(p.chat) && !valid(p.viewers)) return;
      s.cleared = false;
      s.points = s.points.filter((q) => q.slot !== p.slot);
      s.points.push(p);
      s.points.sort((a, b) => a.t - b.t);
      if (!document.hidden) {
        render(s);
        panel.refresh();
      }
      if (!s.memory) {
        try {
          const saved = await updateBroadcast(s.login, p.stream, observed, p, !s.loaded);
          if (generation !== s.generation) return;
          if (saved) s.points = saved.sort((a, b) => a.t - b.t);
          s.loaded = true;
        } catch (err) {
          s.memory = true;
          console.warn("[FFZ Extra] Keeping history in memory", String(err));
        }
      }
    }
    function visibilityChanged() {
      tick();
      if (!document.hidden) panel.refresh();
    }
    function reconnect(e) {
      if (e?.type === "pageshow" && !e.persisted) return;
      checked = null;
      if (current) {
        current.generation = (current.generation || 0) + 1;
        current.pending = null;
        current.next = 0;
        current.listener?.maintain(true);
      }
      tick();
    }
    function offline() {
      if (!current) return;
      current.generation = (current.generation || 0) + 1;
      current.pending = null;
      current.listener?.close();
      current.listener = null;
      current.answered = true;
      current.chat = null;
      current.error = true;
      if (!document.hidden) {
        render(current);
        panel.refresh();
      }
    }
    function storage(event) {
      if (!current || event.key !== CLEARED) return;
      resetPoints(current);
      panel.refresh();
    }
    const observer = new MutationObserver(() => {
      if (!badge.isConnected) tick();
    });
    let watched = null;
    function watch() {
      if (watched === badge.parentNode) return;
      observer.disconnect();
      watched = badge.parentNode;
      if (watched) observer.observe(watched, { childList: true });
    }
    let timer;
    const navigation = window.navigation;
    function check() {
      const dueNow = current && current.next > 0 && current.next <= Date.now();
      tick();
      const recovering = dueNow || current?.waitingSince != null && Date.now() - current.waitingSince < 15e3;
      const delay = document.hidden ? 15e3 : recovering ? 1e3 : 5e3;
      const due = current && current.next > Date.now() ? current.next - Date.now() : delay;
      timer = window.setTimeout(check, Math.min(delay, Math.max(100, due)));
    }
    window.addEventListener("storage", storage);
    navigation?.addEventListener("currententrychange", tick);
    document.addEventListener("visibilitychange", visibilityChanged);
    window.addEventListener("popstate", tick);
    window.addEventListener("offline", offline);
    window.addEventListener("online", reconnect);
    window.addEventListener("pageshow", reconnect);
    check();
    return {
      tick,
      stop() {
        checked = null;
        clearTimeout(timer);
        observer.disconnect();
        window.removeEventListener("storage", storage);
        navigation?.removeEventListener("currententrychange", tick);
        document.removeEventListener("visibilitychange", visibilityChanged);
        window.removeEventListener("popstate", tick);
        window.removeEventListener("offline", offline);
        window.removeEventListener("online", reconnect);
        window.removeEventListener("pageshow", reconnect);
        reset();
      }
    };
  }

  // src/index.ts
  var page = { key: ID.replaceAll("-", "_"), title: NAME };
  function removeCatalogLink(ffz) {
    const links = page.header_links;
    if (Array.isArray(links)) {
      const remaining = links.filter((link) => !link.navigate?.includes("add_ons.changelog." + ID));
      if (remaining.length) page.header_links = remaining;
      else delete page.header_links;
    }
    const entries = ffz.settings.ui_structures;
    const key = "addon-changelog." + ID;
    const ui = entries?.get?.(key)?.ui;
    if (ui?.component === "changelog" && ui.addon?.id === ID) entries?.delete?.(key);
    const menu = ffz.resolve("main_menu");
    if (menu?._settings_tree) {
      menu.rebuildSettingsTree?.();
      menu.scheduleUpdate?.();
    }
  }
  function migratePreferences(settings) {
    const marker = ID + ".preferencesMigrated";
    for (const profile of settings.__profiles ?? []) {
      if (profile.has(marker)) continue;
      let found = false;
      for (const key of [ENABLED, HISTORY, BACKGROUND]) {
        const value = profile.get(key.replace(ID, LEGACY_ID));
        if (typeof value !== "boolean") continue;
        found = true;
        if (!profile.has(key)) profile.set(key, value);
      }
      if (found) profile.set(marker, true);
    }
  }
  var categories = {
    ambient: { title: labels.ambientGroup, sort: 0 },
    statistics: { title: labels.countsGroup, sort: 1 }
  };
  function category(key) {
    return ["Add-Ons", page, { key, ...categories[key], page: true }];
  }
  var PANEL = AMBIENT + ".panel";
  var dimValues = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  var saturationValues = [0, 25, 50, 75, 90, 100, 110, 125, 150, 175, 200];
  var haloOptions = [
    ["dim", labels.dim, labels.dimInfo, 60, dimValues, "%"],
    ["saturation", labels.saturation, labels.saturationInfo, 90, saturationValues, "%"]
  ];
  var sharedOptions = [
    ["smooth", labels.smooth, labels.smoothInfo, 70, dimValues, "%"],
    ["fps", labels.frameRate, labels.rateInfo, 15, [0, 10, 15, 24, 30, 60], " FPS", { 0: labels.original }]
  ];
  function readOptions(settings, prefix, options) {
    return Object.fromEntries(options.map(([name2, , , fallback, values]) => {
      const value = settings.get(prefix + "." + name2);
      return [name2, typeof value === "number" && values.includes(value) ? value : fallback];
    }));
  }
  function register(FFZ, ffz) {
    class Extra extends FFZ.utilities.addon.Addon {
      counter;
      lighting;
      running = false;
      ambient() {
        const playerEnabled = this.settings.get(AMBIENT) === true;
        const panelEnabled = this.settings.get(PANEL) === true;
        if (!this.running || !playerEnabled && !panelEnabled) {
          this.lighting?.stop();
          this.lighting = void 0;
          return;
        }
        const halo = readOptions(this.settings, AMBIENT, haloOptions);
        const optionsNow = {
          player: playerEnabled,
          panel: panelEnabled,
          halo,
          ...readOptions(this.settings, AMBIENT, sharedOptions)
        };
        if (this.lighting) this.lighting.setOptions(optionsNow);
        else this.lighting = startAmbient(optionsNow, ffz.settings);
      }
      constructor(...args) {
        super(...args);
        const switches = {
          statistics: [
            [ENABLED, labels.enable, labels.enableInfo],
            [HISTORY, labels.record, labels.recordInfo],
            [BACKGROUND, labels.background, labels.backgroundInfo]
          ],
          ambient: [
            [AMBIENT, labels.ambient, labels.ambientInfo],
            [PANEL, labels.panelGlow, labels.panelGlowInfo]
          ]
        };
        for (const group of ["statistics", "ambient"])
          for (const [sort, [key, title, description]] of switches[group].entries()) {
            this.settings.add(key, {
              default: true,
              changed: () => {
                if (group === "statistics") this.counter?.tick();
                else this.ambient();
              },
              ui: {
                path_tokens: category(group),
                title,
                description,
                sort,
                component: "setting-check-box"
              }
            });
          }
        const selects = [...haloOptions, ...sharedOptions];
        for (const [i, [name2, title, description, initial, values, unit, titles]] of selects.entries()) {
          this.settings.add(AMBIENT + "." + name2, {
            default: initial,
            changed: () => this.ambient(),
            ui: {
              path_tokens: category("ambient"),
              title,
              description,
              sort: i + switches.ambient.length,
              component: "setting-select-box",
              data: values.map((value) => ({ value, title: titles?.[value] ?? value + unit }))
            }
          });
        }
        removeCatalogLink(ffz);
        this.enable();
      }
      onEnable() {
        if (!preview) migratePreferences(ffz.settings);
        this.running = true;
        this.counter = startCounter(ffz, this.settings);
        this.ambient();
      }
      onDisable() {
        this.running = false;
        this.ambient();
        this.counter?.stop();
        this.counter = void 0;
      }
    }
    Extra.register(
      ID,
      {
        name: NAME,
        description: labels.description,
        version: "0.5.4",
        website: "https://github.com/sweatheartzx/ffz-extra"
      },
      "0.5.4"
    );
  }
  var attempts = 0;
  function init() {
    const FFZ = window.FrankerFaceZ;
    const ffz = FFZ?.get?.();
    if (!FFZ?.utilities?.addon?.Addon || !ffz?.settings || !ffz?.addons) {
      if (++attempts < 120) return setTimeout(init, 500);
      return console.warn("[FFZ Extra] FrankerFaceZ did not load.");
    }
    if (!ffz.resolve("addon." + ID)) register(FFZ, ffz);
  }
  init();
})();
