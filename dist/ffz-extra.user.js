// ==UserScript==
// @name         FFZ Extra
// @namespace    https://github.com/sweatheartzx/ffz-extra
// @version      0.4.3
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
    ambient: "Enable ambient lighting",
    ambientInfo: "Fills the empty space around the video with colors from the stream. Turns off when the picture fills the player.",
    countsGroup: "Viewer statistics",
    ambientGroup: "Ambient lighting",
    method: "Lighting method",
    methodInfo: "Fill the bars with a zoomed frame, stretched edges, or a soft glow that fades away from the video.",
    methods: { 0: "Scale to fill", 1: "Stretch edges", 3: "Diffused glow" },
    falloff: "Glow falloff",
    falloffInfo: "Controls how much Diffused glow dims toward the edge of the player. At 0% the gradient is off, and at 100% the glow fades to black.",
    smooth: "Transition smoothing",
    smoothInfo: "Higher values make color changes more gradual, especially when the scene cuts.",
    gap: "Gap",
    blur: "Blur",
    blurInfo: "Higher values blend details into soft patches of color. Lower values keep shapes visible.",
    dim: "Darkening",
    dimInfo: "Darken the bars to make them less distracting in dim scenes. Video brightness stays the same.",
    saturation: "Saturation",
    saturationInfo: "Below 100%, colors look more muted. Above 100%, they look more vivid than in the video.",
    frameRate: "Refresh rate",
    rateInfo: "Higher rates help the lighting follow fast motion. Lower rates reduce browser load.",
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
    ambient: "Включить фоновую подсветку",
    ambientInfo: "Заполняет свободное место вокруг видео цветами кадра. Работает только там, где видны чёрные полосы.",
    countsGroup: "Статистика онлайна",
    ambientGroup: "Фоновая подсветка",
    method: "Метод подсветки",
    methodInfo: "Масштабирование увеличивает кадр, растягивание продолжает цвета по краям, а рассеянное свечение мягко затухает по мере удаления от видео.",
    methods: { 0: "Масштабирование", 1: "Растягивание краёв", 3: "Рассеянное свечение" },
    falloff: "Затухание свечения",
    falloffInfo: "Действует в режиме «Рассеянное свечение». При 0% яркость не ослабевает к краю плеера, при 100% свечение затухает до чёрного.",
    smooth: "Плавность переходов",
    smoothInfo: "Чем выше значение, тем плавнее подсветка меняет цвет при резкой смене сцен.",
    gap: "Пауза",
    blur: "Размытие",
    blurInfo: "При слабом размытии видны контуры объектов. При сильном остаются мягкие переходы между цветами.",
    dim: "Затемнение",
    dimInfo: "Снижает яркость подсветки, чтобы фон меньше отвлекал от видео. На яркость самого видео не влияет.",
    saturation: "Насыщенность",
    saturationInfo: "При значениях ниже 100% цвета становятся более приглушёнными, выше 100% — более насыщенными.",
    frameRate: "Частота обновления",
    rateInfo: "Высокая частота помогает подсветке успевать за движением в кадре. Низкая снижает нагрузку на браузер.",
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
  var GLOW_DEPTH = 24;
  var FADE_SETTING = "player.fade-pause-buffer";
  var DIFFUSED_GLOW = 3;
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
      return bars(width, height, video.videoWidth, video.videoHeight);
    }
    if (fit === "fill" || fit === "cover") {
      if (box.width < area.width - 1 && box.height < area.height - 1) return null;
      return bars(width, height, box.width, box.height);
    }
    return null;
  }
  function edgeSlices(origin, length, span, source, pixels) {
    const start = Math.min(pixels, Math.max(0, Math.round(-origin * pixels / length)));
    const end = Math.min(pixels, Math.max(0, Math.round((span - origin) * pixels / length)));
    const result = [];
    if (start > 0) result.push({ source: 0, extent: 1, offset: 0, pixels: start });
    if (end > start) {
      const a = Math.max(origin, 0);
      const b = Math.min(span, origin + length);
      result.push({
        source: a * source / span,
        extent: (b - a) * source / span,
        offset: start,
        pixels: end - start
      });
    }
    if (end < pixels)
      result.push({ source: source - 1, extent: 1, offset: end, pixels: pixels - end });
    return result;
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
  function glowMask(sides, far) {
    const direction = sides ? far ? "right" : "left" : far ? "bottom" : "top";
    return `linear-gradient(to ${direction}, black, rgba(0,0,0,var(--ffz-extra-glow-edge-opacity)))`;
  }
  function paintGlow(ctx, frame, sides, far, padding) {
    const { width, height } = frame;
    const x = sides ? 0 : padding;
    const y = sides ? padding : 0;
    const stripWidth = sides ? 1 : GLOW_SAMPLES;
    const stripHeight = sides ? GLOW_SAMPLES : 1;
    const quarterWidth = width / 4;
    const quarterHeight = height / 4;
    const edgeX = sides && far ? width - quarterWidth : 0;
    const edgeY = !sides && far ? height - quarterHeight : 0;
    ctx.drawImage(
      frame,
      edgeX,
      edgeY,
      sides ? quarterWidth : width,
      sides ? height : quarterHeight,
      x,
      y,
      stripWidth,
      stripHeight
    );
    ctx.globalAlpha = 0.2;
    ctx.drawImage(
      frame,
      sides ? quarterWidth : 0,
      sides ? 0 : quarterHeight,
      sides ? width / 2 : width,
      sides ? height : height / 2,
      x,
      y,
      stripWidth,
      stripHeight
    );
    ctx.globalAlpha = 1;
    if (padding && sides) {
      ctx.drawImage(ctx.canvas, 0, y, 1, 1, 0, 0, 1, padding);
      ctx.drawImage(ctx.canvas, 0, y + stripHeight - 1, 1, 1, 0, y + stripHeight, 1, padding);
    } else if (padding) {
      ctx.drawImage(ctx.canvas, x, 0, 1, 1, 0, 0, padding, 1);
      ctx.drawImage(ctx.canvas, x + stripWidth - 1, 0, 1, 1, x + stripWidth, 0, padding, 1);
    }
  }
  function lighting(video, parent, geometry, options2) {
    const { sides, size } = geometry;
    const { method, smooth, blur, dim, saturation, fps } = options2;
    const width = parent.clientWidth, height = parent.clientHeight;
    const vw = video.videoWidth, vh = video.videoHeight;
    let sample2;
    if (method === DIFFUSED_GLOW) {
      const frame = document.createElement("canvas");
      frame.width = sides ? GLOW_DEPTH : GLOW_SAMPLES;
      frame.height = sides ? GLOW_SAMPLES : GLOW_DEPTH;
      const ctx = frame.getContext("2d", { alpha: false });
      if (!ctx) return;
      ctx.imageSmoothingQuality = "high";
      sample2 = ctx;
    }
    const scale = method === 0 ? Math.max(width / vw, height / vh) : Math.min(width / vw, height / vh);
    const ratio = window.devicePixelRatio || 1;
    const pad = Math.ceil(blur * 3);
    const w = sides ? size : width, h = sides ? height : size;
    const glowPadding = sample2 ? Math.ceil(pad * GLOW_SAMPLES / (sides ? h : w)) : 0;
    const filters = [
      blur && "blur(" + blur + "px)",
      dim && "brightness(" + (100 - dim) + "%)",
      saturation !== 100 && "saturate(" + saturation + "%)"
    ].filter(Boolean).join(" ") || "none";
    function resizeCanvas(canvas, width2, height2) {
      const padX = sample2 && !sides ? glowPadding * width2 / GLOW_SAMPLES : pad;
      const padY = sample2 && sides ? glowPadding * height2 / GLOW_SAMPLES : pad;
      canvas.style.left = -padX + "px";
      canvas.style.top = -padY + "px";
      canvas.style.width = width2 + 2 * padX + "px";
      canvas.style.height = height2 + 2 * padY + "px";
    }
    const strips = [false, true].map((far) => {
      const clip = document.createElement("div");
      clip.setAttribute("aria-hidden", "true");
      clip.dataset.ffzAmbientClip = ID;
      const edge = sides ? far ? "right" : "left" : far ? "bottom" : "top";
      clip.style.cssText = `position:absolute;overflow:hidden;pointer-events:none;width:${w}px;height:${h}px;${sides ? "top" : "left"}:0;${edge}:0;`;
      if (sample2) clip.style.maskImage = glowMask(sides, far);
      const canvas = document.createElement("canvas");
      canvas.dataset.ffzAmbient = ID;
      const cw = w + 2 * pad, ch = h + 2 * pad;
      const profileLength = GLOW_SAMPLES + 2 * glowPadding;
      canvas.width = sample2 ? sides ? 1 : profileLength : Math.round(cw * ratio);
      canvas.height = sample2 ? sides ? profileLength : 1 : Math.round(ch * ratio);
      canvas.style.cssText = `position:absolute;display:block;pointer-events:none;max-width:none;max-height:none;filter:${filters}`;
      resizeCanvas(canvas, w, h);
      clip.append(canvas);
      const target = smooth ? document.createElement("canvas") : canvas;
      if (smooth) {
        target.width = canvas.width;
        target.height = canvas.height;
      }
      const ctx = target.getContext("2d", { alpha: false });
      const output = canvas.getContext("2d", { alpha: false });
      if (!ctx || !output) return;
      ctx.imageSmoothingQuality = "high";
      const x0 = (far && sides ? width - w : 0) + (vw * scale - width) / 2 - pad;
      const y0 = (far && !sides ? height - h : 0) + (vh * scale - height) / 2 - pad;
      const xs = sample2 ? [] : edgeSlices(x0, cw, vw * scale, vw, canvas.width);
      const ys = sample2 ? [] : edgeSlices(y0, ch, vh * scale, vh, canvas.height);
      return {
        clip,
        canvas,
        paint() {
          if (sample2) return paintGlow(ctx, sample2.canvas, sides, far, glowPadding);
          for (const x of xs)
            for (const y of ys) {
              ctx.drawImage(
                video,
                x.source,
                y.source,
                x.extent,
                y.extent,
                x.offset,
                y.offset,
                x.pixels,
                y.pixels
              );
            }
        },
        mix(alpha) {
          output.globalAlpha = alpha;
          output.drawImage(target, 0, 0);
        }
      };
    });
    const [a, b] = strips;
    if (!a || !b) return;
    const host = pauseHost(parent);
    const path = location.pathname;
    const oldHostPosition = host.style.position;
    const positionHost = host !== parent && getComputedStyle(host).position === "static";
    const oldPosition = parent.style.position;
    const relative = getComputedStyle(parent).position === "static";
    if (relative) parent.style.position = "relative";
    video.after(a.clip, b.clip);
    const useFrames = typeof video.requestVideoFrameCallback === "function";
    let callback = 0, stopped = false, held = false, painted = false, due = 0, previous = -1;
    let animation = 0, lastMix, lastSample = 0;
    function blend(time) {
      animation = 0;
      if (stopped || held || video.paused) return;
      if (document.hidden || !video.isConnected || video.ended || video.parentElement !== parent)
        return stop();
      const done = time - lastSample >= 2.8 * smooth * 5;
      const alpha = done ? 1 : blendWeight(time - (lastMix ?? time), smooth);
      if (alpha > 0) {
        a.mix(alpha);
        b.mix(alpha);
        lastMix = time;
      }
      if (!done) animation = requestAnimationFrame(blend);
    }
    function cancel() {
      cancelAnimationFrame(animation);
      if (useFrames) video.cancelVideoFrameCallback(callback);
      else cancelAnimationFrame(callback);
      callback = animation = 0;
    }
    let nestedControls = false;
    function placePaused() {
      const first = a.clip, second = b.clip;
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
      if (held && !stopped) placePaused();
    });
    function freeze() {
      if (!painted || stopped || !host.isConnected || location.pathname !== path || video.ended || document.pictureInPictureElement === video)
        return false;
      if (!held) {
        held = true;
        cancel();
        if (positionHost) host.style.position = "relative";
        pausedChildren.observe(host, { childList: true });
        if (host !== parent) pausedChildren.observe(parent, { childList: true });
      }
      placePaused();
      const mount = a.clip.parentElement ?? host;
      const widthNow = mount.clientWidth, heightNow = mount.clientHeight;
      const now = bars(widthNow, heightNow, vw, vh);
      const across = now?.sides ?? sides;
      const clipW = across ? now?.size ?? 0 : widthNow;
      const clipH = across ? heightNow : now?.size ?? 0;
      for (const [i, { clip, canvas }] of [a, b].entries()) {
        clip.style.display = now ? "block" : "none";
        clip.style.inset = "auto";
        clip.style[across ? "top" : "left"] = "0";
        clip.style[across ? i ? "right" : "left" : i ? "bottom" : "top"] = "0";
        clip.style.width = clipW + "px";
        clip.style.height = clipH + "px";
        if (sample2) clip.style.maskImage = glowMask(across, i === 1);
        resizeCanvas(canvas, clipW, clipH);
      }
      return true;
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      pausedChildren.disconnect();
      cancel();
      if (held && positionHost && host.style.position === "relative")
        host.style.position = oldHostPosition;
      a.clip.remove();
      b.clip.remove();
      if (relative && parent.style.position === "relative") parent.style.position = oldPosition;
    }
    function draw(time) {
      if (stopped || held || painted && video.paused) return;
      if (!video.isConnected || video.parentElement !== parent || document.hidden || video.ended)
        return stop();
      if (video.readyState >= 2 && !video.seeking && (useFrames || previous !== video.currentTime) && time + 1 >= due) {
        try {
          if (sample2) sample2.drawImage(video, 0, 0, sample2.canvas.width, sample2.canvas.height);
          a.paint();
          b.paint();
          if (smooth) {
            lastSample = time;
            if (lastMix === void 0) {
              a.mix(1);
              b.mix(1);
              lastMix = time;
            } else if (!animation) {
              lastMix = time;
              animation = requestAnimationFrame(blend);
            }
          }
          painted = true;
          previous = video.currentTime;
          if (fps) {
            const interval = 1e3 / fps;
            due = (due && time - due < interval ? due : time) + interval;
          }
        } catch {
          return stop();
        }
      }
      if (!video.paused)
        callback = useFrames ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
    }
    draw(performance.now());
    return { stop, freeze, host, video, path, width, height };
  }
  function startAmbient(options2, settings) {
    const appearance = document.createElement("style");
    const clipSelector = `[data-ffz-ambient-clip="${ID}"]`;
    const fadeEvent = `:changed:${FADE_SETTING}`;
    let falloff = options2.falloff;
    function syncAppearance() {
      const edgeOpacity = (100 - falloff) / 100;
      const fade = settings.get(FADE_SETTING) === true ? `.video-player__container:is([data-paused="true"], [data-buffering="true"])
          ${clipSelector} { filter: grayscale(0.25) brightness(0.5); }` : "";
      appearance.textContent = `${clipSelector} { --ffz-extra-glow-edge-opacity: ${edgeOpacity}; }
${fade}`;
    }
    settings.on?.(fadeEvent, syncAppearance);
    syncAppearance();
    document.head.append(appearance);
    let video = null;
    let parent = null;
    let visible = true;
    let layer;
    let redraw = false;
    let pending = 0, disposed = false;
    const resize = new ResizeObserver(schedule);
    const visibility = new IntersectionObserver((entries) => {
      for (const entry of entries)
        if (entry.target === parent) {
          visible = entry.isIntersecting;
          if (!visible && !video?.paused) clear();
          else schedule();
        }
    });
    const changes = new MutationObserver(schedule);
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
    function update() {
      pending = 0;
      const next = find();
      const seek = redraw;
      redraw = false;
      if (layer && layer.video.paused && !layer.video.ended && (!next || next === layer.video || next.paused) && layer.host.isConnected && location.pathname === layer.path && document.pictureInPictureElement !== layer.video) {
        const resized = layer.width !== layer.host.clientWidth || layer.height !== layer.host.clientHeight;
        const canRedraw = next === layer.video && parent && visible && !document.hidden && !next.seeking && next.readyState >= 2 && next.videoWidth && getComputedStyle(next).opacity !== "0" && getComputedStyle(next).visibility === "visible";
        const fit = canRedraw && getComputedStyle(next).objectFit;
        const filled = (fit === "cover" || fit === "fill") && next.clientWidth >= parent.clientWidth - 1 && next.clientHeight >= parent.clientHeight - 1;
        if (!filled && (!canRedraw || !seek && !resized) && layer.freeze()) return;
      }
      clear();
      if (video !== next || parent !== next?.parentElement) {
        resize.disconnect();
        changes.disconnect();
        visibility.disconnect();
        video = next;
        parent = video?.parentElement ?? null;
        visible = true;
        if (video && parent) {
          resize.observe(video);
          resize.observe(parent);
          changes.observe(video, { attributes: true, attributeFilter: ["style", "class"] });
          visibility.observe(parent);
        }
      }
      if (!video || !parent || document.hidden || !visible || video.ended || video === document.pictureInPictureElement || video.seeking || video.readyState < 2)
        return;
      const geometry = layout(video, parent);
      if (geometry) {
        layer = lighting(video, parent, geometry, options2);
        if (layer && video.paused) layer.freeze();
        if (layer && layer.host !== parent) resize.observe(layer.host);
      }
    }
    function schedule() {
      if (!disposed && !pending && !document.hidden) pending = requestAnimationFrame(update);
    }
    function changed(event) {
      if (event.target instanceof HTMLVideoElement && event.target !== video && !event.target.closest(PLAYER))
        return;
      if (event.type === "resize" && !(event.target instanceof HTMLVideoElement)) return;
      if (event.target === video) {
        if (event.type === "pause" && video?.paused) layer?.freeze();
        if (event.type === "seeked") redraw = true;
        if (event.type === "ended" || event.type === "enterpictureinpicture" || event.type === "emptied" && !video?.paused)
          clear();
      }
      if (document.hidden && !video?.paused) clear();
      schedule();
    }
    const events = [
      "playing",
      "loadeddata",
      "resize",
      "pause",
      "seeked",
      "emptied",
      "ended",
      "enterpictureinpicture",
      "leavepictureinpicture",
      "visibilitychange",
      "fullscreenchange"
    ];
    for (const event of events) document.addEventListener(event, changed, true);
    const navigation = window.navigation;
    navigation?.addEventListener("currententrychange", schedule);
    window.addEventListener("popstate", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    window.addEventListener("pagehide", clear);
    schedule();
    function stop() {
      disposed = true;
      settings.off?.(fadeEvent, syncAppearance);
      appearance.remove();
      cancelAnimationFrame(pending);
      for (const event of events) document.removeEventListener(event, changed, true);
      navigation?.removeEventListener("currententrychange", schedule);
      window.removeEventListener("popstate", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      window.removeEventListener("pagehide", clear);
      resize.disconnect();
      visibility.disconnect();
      changes.disconnect();
      clear();
    }
    return {
      stop,
      setFalloff(value) {
        falloff = value;
        syncAppearance();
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
    const raw = alt?.textContent ?? node?.textContent ?? "";
    return /^[\d.,\s]+$/.test(raw) && /\d/.test(raw) ? Number(raw.replace(/\D/g, "")) : null;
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
    if (history && !state.legacy) {
      try {
        const result = await request(event?.trusted ? eventQuery : query);
        data = result.data;
        offline = !!data?.user?.id && data.user.stream === null && !result.errors?.length && !result.error;
        if (!data?.channel && !data?.user && (result.errors?.length || result.error)) state.legacy = true;
      } catch (error) {
        const err = error;
        const status = err.networkError?.statusCode ?? err.statusCode;
        if (status !== 400 && !err.graphQLErrors?.length) throw err;
        state.legacy = true;
      }
    }
    if (!history || state.legacy) data = (await request(chatOnly)).data;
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
    const options2 = historyOptions(section, close, getState, () => resize());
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
      options2.sync();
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
      options2.hide();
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
  function category(light) {
    return [
      "Add-Ons",
      page,
      {
        key: light ? "ambient" : "statistics",
        title: light ? labels.ambientGroup : labels.countsGroup,
        page: true
      }
    ];
  }
  var falloffValues = [0, 15, 30, 45, 60, 75, 90, 100];
  function updateAmbientPreferences(settings) {
    const methodKey = AMBIENT + ".method";
    const falloffKey = AMBIENT + ".falloff";
    for (const profile of settings.__profiles ?? []) {
      if (profile.get(methodKey) === 2) profile.set(methodKey, DIFFUSED_GLOW);
      const falloff = profile.get(falloffKey);
      if (typeof falloff === "number" && falloff >= 0 && falloff <= 100 && !falloffValues.includes(falloff)) {
        const nearest = falloffValues.reduce(
          (best, value) => Math.abs(value - falloff) < Math.abs(best - falloff) ? value : best
        );
        profile.set(falloffKey, nearest);
      }
    }
  }
  var options = [
    ["method", labels.method, labels.methodInfo, DIFFUSED_GLOW, [0, 1, DIFFUSED_GLOW], ""],
    [
      "smooth",
      labels.smooth,
      labels.smoothInfo,
      70,
      [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
      "%"
    ],
    ["blur", labels.blur, labels.blurInfo, 24, [0, 1, 2, 4, 6, 8, 12, 16, 24, 32, 48, 64], " px"],
    ["dim", labels.dim, labels.dimInfo, 40, [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], "%"],
    [
      "saturation",
      labels.saturation,
      labels.saturationInfo,
      90,
      [0, 25, 50, 75, 90, 100, 110, 125, 150, 175, 200],
      "%"
    ],
    ["fps", labels.frameRate, labels.rateInfo, 15, [0, 10, 15, 24, 30, 60], " FPS"],
    ["falloff", labels.falloff, labels.falloffInfo, 60, falloffValues, "%"]
  ];
  function selectOption(value, fallback, values) {
    return typeof value === "number" && values.includes(value) ? value : fallback;
  }
  function register(FFZ, ffz) {
    class Extra extends FFZ.utilities.addon.Addon {
      counter;
      lighting;
      running = false;
      ambient(enabled) {
        this.lighting?.stop();
        this.lighting = void 0;
        if (!enabled || !this.running) return;
        const [method, smooth, blur, dim, saturation, fps, falloff] = options.map(
          ([name2, , , fallback, values]) => selectOption(this.settings.get(AMBIENT + "." + name2), fallback, values)
        );
        this.lighting = startAmbient(
          { method, smooth, blur, dim, saturation, fps, falloff },
          ffz.settings
        );
      }
      constructor(...args) {
        super(...args);
        const switches = [
          [ENABLED, labels.enable, labels.enableInfo],
          [HISTORY, labels.record, labels.recordInfo],
          [BACKGROUND, labels.background, labels.backgroundInfo],
          [AMBIENT, labels.ambient, labels.ambientInfo]
        ];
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
              component: "setting-check-box"
            }
          });
        }
        for (const [i, [name2, title, description, initial, values, unit]] of options.entries()) {
          this.settings.add(AMBIENT + "." + name2, {
            default: initial,
            changed: (value) => {
              if (name2 === "falloff") this.lighting?.setFalloff(selectOption(value, initial, values));
              else this.ambient(!!this.settings.get(AMBIENT));
            },
            ui: {
              path_tokens: category(true),
              title,
              description,
              sort: i + 1,
              component: "setting-select-box",
              data: values.map((value) => ({
                value,
                title: name2 === "method" ? labels.methods[value] : name2 === "fps" && !value ? labels.original : value + unit
              }))
            }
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
        this.counter = void 0;
      }
    }
    Extra.register(
      ID,
      {
        name: NAME,
        description: labels.description,
        version: "0.4.3",
        website: "https://github.com/sweatheartzx/ffz-extra"
      },
      "0.4.3"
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
