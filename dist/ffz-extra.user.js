// ==UserScript==
// @name         FFZ Extra
// @namespace    https://github.com/sweatheartzx/ffz-extra
// @version      0.3.3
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
    retry: "Waiting for fresh data. Retrying automatically.",
    memory: "Storage unavailable. History will be lost on reload.",
    loading: "Loading…",
    unknown: "Could not identify this stream. Retrying.",
    first: "First sample saved. Waiting for the next one.",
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
    enableInfo: "Updates with Twitch events. Polling starts after 90 seconds of silence.",
    record: "Save viewer history",
    recordInfo: "Click the count in parentheses to open the chart. Samples stay in this browser for seven days.",
    background: "Record in background tabs",
    backgroundInfo: "Your browser may suspend the tab. Gaps over 90 seconds stay blank."
  };
  var russian = {
    description: "Дополнительные функции и настройки для Twitch.",
    history: "История онлайна",
    close: "Закрыть",
    chat: "В чате",
    viewers: "Зрители",
    retry: "Нет свежих данных. Повторим запрос автоматически.",
    memory: "Хранилище недоступно. История только до перезагрузки.",
    loading: "Получаем данные…",
    unknown: "Не удалось определить эфир. Повторим запрос.",
    first: "Первая точка сохранена. Ждём следующий замер.",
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
    enableInfo: "Обновляется по событию Twitch. Если события пропадут, через 90 секунд включится резервный опрос.",
    record: "Сохранять историю онлайна",
    recordInfo: "Нажми на число в скобках, чтобы открыть график. Замеры хранятся в браузере 7 дней.",
    background: "Записывать историю в фоновой вкладке",
    backgroundInfo: "Браузер может приостановить вкладку. Пропуски больше 90 секунд останутся пустыми."
  };
  var labels = locale === "ru-RU" ? russian : english;

  // src/core/shared.ts
  var ID = "ffz-extra";
  var LEGACY_ID = "ffz-personal";
  var ENABLED = ID + ".chatters";
  var PERIOD = 3e4;
  var format = new Intl.NumberFormat(locale);
  var native = 'main [data-a-target="animated-channel-viewers-count"]';
  var alternative = 'main .ffz--meta-tray [data-key="viewers"]';
  var HISTORY = ID + ".history";
  var BACKGROUND = ID + ".background";
  var KEEP = 7 * 864e5;
  var GAP = 9e4;
  function channel(path = location.pathname) {
    const login = /^\/([a-z0-9_]+)\/?$/i.exec(path)?.[1].toLowerCase();
    return !login || ["directory", "downloads", "jobs", "settings", "subscriptions", "videos", "wallet"].includes(login) ? null : login;
  }
  var valid = (n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  var fmt = (n) => valid(n) ? format.format(n) : "—";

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
    if (history && !state.legacy) {
      try {
        const result = await request(event?.trusted ? eventQuery : query);
        data = result.data;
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
    if (!valid(chat) && !id) throw new Error("No Twitch data");
    return {
      stream: id ? state.login + "/" + id : null,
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
  var nextCleanup = 0;
  async function historyDatabaseName() {
    const current = ID + "-history";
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
      const req = indexedDB.open(name2, 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore("samples", { keyPath: ["stream", "slot"] });
        store.createIndex("time", "t");
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("Storage is busy"));
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          opening = null;
        };
        resolve(db);
      };
    });
  }
  async function persist(point, load) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("samples", "readwrite");
      const store = tx.objectStore("samples");
      const cleanup = point.t >= nextCleanup;
      if (cleanup) {
        const cursor = store.index("time").openKeyCursor(IDBKeyRange.upperBound(point.t - KEEP, true));
        cursor.onsuccess = () => {
          const entry = cursor.result;
          if (entry) {
            store.delete(entry.primaryKey);
            entry.continue();
          }
        };
      }
      store.put(point);
      const rows = load && store.getAll(
        IDBKeyRange.bound(
          [point.stream, Math.floor((point.t - KEEP) / PERIOD)],
          [point.stream, Number.MAX_SAFE_INTEGER]
        )
      );
      tx.oncomplete = () => {
        if (cleanup) nextCleanup = point.t + 36e5;
        resolve(rows ? rows.result : null);
      };
      tx.onabort = () => reject(tx.error || new Error("Storage is unavailable"));
    });
  }

  // src/modules/history.css
  var history_default = "* {\n  box-sizing: border-box;\n}\nsection {\n  background: var(--color-background-elevated-base, #1f1f23);\n  color: var(--color-text-base, #efeff1);\n  border-radius: 9px;\n  padding: 11px 16px 12px;\n  box-shadow:\n    0 5px 22px #0004,\n    0 0 0 1px #80808038;\n  font:\n    14px/1.4 Inter,\n    Arial,\n    sans-serif;\n  font-variant-numeric: tabular-nums;\n  user-select: none;\n}\nheader,\nnav,\nbutton {\n  display: flex;\n  align-items: center;\n}\nheader {\n  font-size: 15px;\n  font-weight: 600;\n  gap: 9px;\n}\ntime,\nsmall {\n  color: var(--color-text-alt-2, #adadb8);\n  font-size: 12px;\n  font-weight: 400;\n}\ntime {\n  margin-left: auto;\n}\nbutton {\n  background: none;\n  color: inherit;\n  border: none;\n  font: inherit;\n  padding: 0;\n  cursor: pointer;\n  gap: 6px;\n}\n.close {\n  justify-content: center;\n  width: 26px;\n  height: 26px;\n  border-radius: 4px;\n  font: 21px Arial;\n}\n.close:hover {\n  background: #8080803d;\n}\nnav {\n  flex-wrap: wrap;\n  gap: 4px 18px;\n  margin: 6px 0 10px;\n  font-size: 13px;\n}\nnav button {\n  padding: 3px 0;\n}\nnav i {\n  width: 9px;\n  height: 9px;\n  border-radius: 50%;\n}\nnav button[aria-pressed='false'] {\n  opacity: 0.55;\n  text-decoration: line-through;\n}\ncanvas {\n  display: block;\n  width: 100%;\n  height: 166px;\n  cursor: crosshair;\n  touch-action: pan-y;\n}\nsmall {\n  display: block;\n  text-align: center;\n  margin-top: 5px;\n}\nsmall:empty,\ncanvas[hidden] {\n  display: none;\n}\n@media (max-width: 380px) {\n  section {\n    padding: 10px;\n  }\n  nav {\n    gap: 4px 9px;\n    font-size: 12px;\n  }\n}\n";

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
      const points = state.points;
      const rgb = getComputedStyle(section).backgroundColor.match(/[0-9.]+/g)?.map(Number);
      const light = rgb && rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 146;
      const colors = light ? ["#772ce8", "#00786c"] : ["#bf94ff", "#13d9bc"];
      const last = points.at(-1);
      note.textContent = state.error ? labels.retry : state.memory ? labels.memory : !last ? state.busy ? labels.loading : labels.unknown : points.length === 1 ? labels.first : "";
      canvas.hidden = !last;
      const width = canvas.clientWidth, height = canvas.clientHeight;
      const ctx = context, ratio = Math.min(devicePixelRatio || 1, 3);
      const from = points[0]?.t, span = last ? last.t - from : 0;
      const left = 48, right = width - 6, bottom = height - 26;
      const x = (p) => span ? left + (p.t - from) / span * (right - left) : (left + right) / 2;
      let selected = last;
      let guide = null;
      if (pointer !== null && span && width && last) {
        guide = Math.max(left, Math.min(right, pointer));
        const at = from + (guide - left) / (right - left) * span;
        const rightIndex = points.findIndex((p) => p.t >= at);
        const after = points[rightIndex] || last, before = points[rightIndex - 1] || after;
        selected = at - before.t < after.t - at ? before : after;
        if (after.t - before.t > GAP && Math.abs(selected.t - at) > PERIOD / 2)
          selected = { t: at, chat: null, viewers: null };
        guide = x(selected);
      }
      stamp.textContent = selected ? clock(selected.t, true) : "";
      series.forEach(({ dot, value, key }, i) => {
        dot.style.background = colors[i];
        value.textContent = fmt((selected || state)[key]);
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
      const intervals = span ? span < 18e4 ? 1 : width < 340 ? 2 : 3 : 0;
      for (let i = 0; i <= intervals; i++) {
        const t = from + span * i / (intervals || 1);
        ctx.textAlign = !intervals ? "center" : i === 0 ? "left" : i === intervals ? "right" : "center";
        ctx.fillText(clock(t, span < 18e4), x({ t }), height - 8);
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
    }
    function render(s) {
      const alt = document.querySelector(alternative);
      const node = document.querySelector(native);
      const target = [alt, node].find((el) => el?.getClientRects().length);
      if (!target) {
        badge.remove();
        panel.hide();
        return;
      }
      if (target === alt) {
        if (badge.parentNode !== alt) alt.append(badge);
      } else if (target.nextSibling !== badge) target.after(badge);
      const label = "(" + (s.chat == null && !s.answered ? "…" : fmt(s.chat)) + ")";
      if (badge.textContent !== label) badge.textContent = label;
      let tip = valid(s.chat) ? labels.chatCount + fmt(s.chat) : s.answered ? labels.noChat : labels.query;
      if (valid(s.chat) && valid(s.viewers) && s.viewers > 0)
        tip += labels.ratio + (100 * s.chat / s.viewers).toLocaleString(locale, { maximumFractionDigits: 1 }) + " %";
      if (s.history) tip += labels.open;
      if (s.mode === "poll") tip += labels.poll;
      if (s.mode === "event") tip += labels.events;
      if (badge.title !== tip) badge.title = tip;
      panel.position();
    }
    function active(s) {
      return current === s && s.login === channel() && settings.get(ENABLED) && s.history === (settings.get(HISTORY) !== false);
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
    async function tick() {
      const login = channel(), history = settings.get(HISTORY) !== false;
      if (!login || !settings.get(ENABLED)) return reset();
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
      if (!onPage && !(current?.stream && history && document.hidden)) return reset();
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
      const s = current;
      const now = Date.now();
      if (!navigator.onLine) return;
      if (s.paused || s.next && now - s.next > PERIOD && !s.busy) {
        s.chat = null;
        s.answered = false;
      }
      s.listener ??= listenPlayback(s, (event2) => queueEvent(s, event2));
      s.listener.maintain();
      if (s.paused) {
        s.paused = false;
        s.next = 0;
        s.started = now;
      }
      if (!document.hidden) render(s);
      if (s.busy || s.flush || !s.pending && now < s.next) return;
      const client = ffz.resolve("site.apollo")?.client;
      if (!client?.query) {
        s.waitingSince ??= now;
        if (now - s.waitingSince > 12e3) {
          s.answered = true;
          s.chat = null;
        }
        return;
      }
      s.waitingSince = null;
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
        s.mode = event ? "event" : now - s.started >= GAP ? "poll" : "start";
        s.next = s.error || s.mode === "poll" || history && !result.stream ? now + PERIOD : now + GAP;
        if (!history) return;
        if (!result.stream) {
          s.stream = null;
          s.points = [];
          s.loaded = false;
          return;
        }
        const p = { ...result, stream: result.stream, slot: slotFor(result.t, event?.server) };
        if (s.stream !== p.stream) {
          s.points = [];
          s.stream = p.stream;
          s.loaded = false;
        }
        if (!valid(p.chat) && !valid(p.viewers)) return;
        s.points = s.points.filter((q) => q.slot !== p.slot && q.t >= p.t - KEEP);
        s.points.push(p);
        s.points.sort((a, b) => a.t - b.t);
        if (!document.hidden) {
          render(s);
          panel.refresh();
        }
        if (!s.memory) {
          try {
            const saved = await persist(p, !s.loaded);
            if (saved) s.points = saved.sort((a, b) => a.t - b.t);
            s.loaded = true;
          } catch (err) {
            s.memory = true;
            console.warn("[FFZ Extra] Keeping history in memory", String(err));
          }
        }
      } catch (err) {
        if (!allowed(s) || generation !== s.generation) return;
        if (!s.error) console.warn("[FFZ Extra]", String(err));
        s.answered = true;
        s.chat = null;
        s.error = true;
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
    function reconnect(e) {
      if (e?.type === "pageshow" && !e.persisted) return;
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
    const interval = setInterval(tick, 1e3);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("popstate", tick);
    window.addEventListener("offline", offline);
    window.addEventListener("online", reconnect);
    window.addEventListener("pageshow", reconnect);
    tick();
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("popstate", tick);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("pageshow", reconnect);
      reset();
    };
  }

  // src/index.ts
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
  function register(FFZ, ffz) {
    class Extra extends FFZ.utilities.addon.Addon {
      stopCounter;
      constructor(...args) {
        super(...args);
        this.settings.add(ENABLED, {
          default: true,
          ui: {
            path: "Add-Ons > FFZ Extra >> Twitch",
            title: labels.enable,
            description: labels.enableInfo,
            component: "setting-check-box"
          }
        });
        for (const [key, title, description] of [
          [HISTORY, labels.record, labels.recordInfo],
          [BACKGROUND, labels.background, labels.backgroundInfo]
        ])
          this.settings.add(key, {
            default: true,
            ui: {
              path: "Add-Ons > FFZ Extra >> Twitch",
              title,
              description,
              component: "setting-check-box"
            }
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
    Extra.register(ID, { name: "FFZ Extra", description: labels.description });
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
