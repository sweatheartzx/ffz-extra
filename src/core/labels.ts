export const locale = (
  globalThis.document?.documentElement?.lang ||
  globalThis.navigator?.language ||
  'en'
)
  .toLowerCase()
  .startsWith('ru')
  ? 'ru-RU'
  : 'en-US';
const english = {
  description: 'Extra features and tweaks for Twitch.',
  history: 'Viewer history',
  close: 'Close',
  chat: 'In chat',
  viewers: 'Viewers',
  actions: 'History options',
  export: 'Export stream CSV',
  clear: 'Clear all history',
  confirm: 'Delete recorded history for all channels in this browser? Recording will continue.',
  cleared: 'History cleared. Waiting for the next sample.',
  saveError: 'Could not change local history. Check browser storage.',
  unavailable: 'Twitch data is still unavailable. Check for updates. Retrying automatically.',
  retry: 'Waiting for fresh data. Retrying automatically.',
  memory: 'Storage unavailable. History will be lost on reload.',
  loading: 'Loading…',
  unknown: 'Could not identify this stream. Retrying.',
  ambient: 'Enable ambient lighting',
  ambientInfo:
    'Fills the empty space around the video with colors from the stream. Turns off when the picture fills the player.',
  countsGroup: 'Viewer statistics',
  ambientGroup: 'Ambient lighting',
  method: 'Lighting method',
  methodInfo:
    'Fill the bars with a zoomed frame, stretched edges, or a soft glow that fades away from the video.',
  methods: { 0: 'Scale to fill', 1: 'Stretch edges', 3: 'Diffused glow' },
  falloff: 'Glow falloff',
  falloffInfo:
    'Controls how much Diffused glow dims toward the edge of the player. At 0% the gradient is off, and at 100% the glow fades to black.',
  smooth: 'Transition smoothing',
  smoothInfo: 'Higher values make color changes more gradual, especially when the scene cuts.',
  gap: 'Gap',
  blur: 'Blur',
  blurInfo:
    'Higher values blend details into soft patches of color. Lower values keep shapes visible.',
  dim: 'Darkening',
  dimInfo:
    'Darken the bars to make them less distracting in dim scenes. Video brightness stays the same.',
  saturation: 'Saturation',
  saturationInfo:
    'Below 100%, colors look more muted. Above 100%, they look more vivid than in the video.',
  frameRate: 'Refresh rate',
  rateInfo: 'Higher rates help the lighting follow fast motion. Lower rates reduce browser load.',
  original: 'Match video',

  from: 'From ',
  to: ' to ',
  viewersValue: '. Viewers ',
  chatValue: ', in chat ',
  k: 'k',
  chatCount: 'Chat accounts: ',
  noChat: 'No chat data',
  query: 'Contacting Twitch…',
  ratio: '\nChat to viewer ratio: ',
  open: '\nClick to open viewer history',
  poll: '\nPolling every 30 seconds',
  events: '\nUpdated by Twitch events',
  enable: 'Show chat count next to live viewers',
  enableInfo:
    'The number in parentheses shows how many accounts are connected to chat. Click it to open the chart when history is on.',
  record: 'Record viewer history',
  recordInfo:
    'Keeps a chart for the current stream on each channel, even if you hide the counter. Return to the same stream to continue the chart.',
  background: 'Record in background tabs',
  backgroundInfo:
    'When history is enabled, keep recording while you use another tab. Turn this off to pause recording when you switch tabs.',
};
const russian: typeof english = {
  description: 'Дополнительные функции и настройки для Twitch.',
  history: 'История онлайна',
  close: 'Закрыть',
  chat: 'В чате',
  viewers: 'Зрители',
  actions: 'Управление историей',
  export: 'CSV этого стрима',
  clear: 'Очистить всю историю',
  confirm: 'Удалить историю всех каналов в этом браузере? Новые замеры продолжат записываться.',
  cleared: 'История очищена. Ждём следующий замер.',
  saveError: 'Не удалось изменить историю. Проверь доступ к хранилищу браузера.',
  unavailable: 'Данные Twitch долго недоступны. Проверь обновления аддона. Продолжаем попытки.',
  retry: 'Нет свежих данных. Повторим запрос автоматически.',
  memory: 'Хранилище недоступно. История только до перезагрузки.',
  loading: 'Получаем данные…',
  unknown: 'Не удалось определить эфир. Повторим запрос.',
  ambient: 'Включить фоновую подсветку',
  ambientInfo:
    'Заполняет свободное место вокруг видео цветами кадра. Работает только там, где видны чёрные полосы.',
  countsGroup: 'Статистика онлайна',
  ambientGroup: 'Фоновая подсветка',
  method: 'Метод подсветки',
  methodInfo:
    'Масштабирование увеличивает кадр, растягивание продолжает цвета по краям, а рассеянное свечение мягко затухает по мере удаления от видео.',
  methods: { 0: 'Масштабирование', 1: 'Растягивание краёв', 3: 'Рассеянное свечение' },
  falloff: 'Затухание свечения',
  falloffInfo:
    'Действует в режиме «Рассеянное свечение». При 0% яркость не ослабевает к краю плеера, при 100% свечение затухает до чёрного.',
  smooth: 'Плавность переходов',
  smoothInfo: 'Чем выше значение, тем плавнее подсветка меняет цвет при резкой смене сцен.',
  gap: 'Пауза',
  blur: 'Размытие',
  blurInfo:
    'При слабом размытии видны контуры объектов. При сильном остаются мягкие переходы между цветами.',
  dim: 'Затемнение',
  dimInfo:
    'Снижает яркость подсветки, чтобы фон меньше отвлекал от видео. На яркость самого видео не влияет.',
  saturation: 'Насыщенность',
  saturationInfo:
    'При значениях ниже 100% цвета становятся более приглушёнными, выше 100% — более насыщенными.',
  frameRate: 'Частота обновления',
  rateInfo:
    'Высокая частота помогает подсветке успевать за движением в кадре. Низкая снижает нагрузку на браузер.',
  original: 'Как у видео',

  from: 'С ',
  to: ' по ',
  viewersValue: '. Зрители ',
  chatValue: ', в чате ',
  k: 'к',
  chatCount: 'Аккаунтов в чате: ',
  noChat: 'Нет данных чата',
  query: 'Запрос к Twitch…',
  ratio: '\nОтношение к онлайну: ',
  open: '\nНажми, чтобы открыть историю онлайна',
  poll: '\nРезервное обновление каждые 30 секунд',
  events: '\nОбновляется по событиям Twitch',
  enable: 'Показывать число аккаунтов в чате рядом с онлайном',
  enableInfo:
    'Число в скобках показывает, сколько аккаунтов подключено к чату. Если запись истории включена, нажми на число, чтобы открыть график.',
  record: 'Записывать историю онлайна',
  recordInfo:
    'Записывает число зрителей и участников чата, даже если счётчик скрыт. При возврате на тот же эфир график восстановится.',
  background: 'Записывать историю в фоновой вкладке',
  backgroundInfo:
    'Продолжает обновлять график, пока ты в другой вкладке. Работает только при включённой записи истории.',
};
export const labels = locale === 'ru-RU' ? russian : english;
