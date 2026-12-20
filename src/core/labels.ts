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
  retry: 'Waiting for fresh data. Retrying automatically.',
  memory: 'Storage unavailable. History will be lost on reload.',
  loading: 'Loading…',
  unknown: 'Could not identify this stream. Retrying.',
  first: 'First sample saved. Waiting for the next one.',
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
  enableInfo: 'Updates with Twitch events. Polling starts after 90 seconds of silence.',
  record: 'Save viewer history',
  recordInfo:
    'Click the count in parentheses to open the chart. Samples stay in this browser for seven days.',
  background: 'Record in background tabs',
  backgroundInfo: 'Your browser may suspend the tab. Gaps over 90 seconds stay blank.',
};
const russian: typeof english = {
  description: 'Дополнительные функции и настройки для Twitch.',
  history: 'История онлайна',
  close: 'Закрыть',
  chat: 'В чате',
  viewers: 'Зрители',
  retry: 'Нет свежих данных. Повторим запрос автоматически.',
  memory: 'Хранилище недоступно. История только до перезагрузки.',
  loading: 'Получаем данные…',
  unknown: 'Не удалось определить эфир. Повторим запрос.',
  first: 'Первая точка сохранена. Ждём следующий замер.',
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
    'Обновляется по событию Twitch. Если события пропадут, через 90 секунд включится резервный опрос.',
  record: 'Сохранять историю онлайна',
  recordInfo: 'Нажми на число в скобках, чтобы открыть график. Замеры хранятся в браузере 7 дней.',
  background: 'Записывать историю в фоновой вкладке',
  backgroundInfo: 'Браузер может приостановить вкладку. Пропуски больше 90 секунд останутся пустыми.',
};
export const labels = locale === 'ru-RU' ? russian : english;
