interface Profile {
  ephemeral?: boolean;
  get(key: string): unknown;
  has(key: string): boolean;
  set(key: string, value: boolean | number): void;
}

export interface Settings {
  ui_structures?: Map<
    string,
    {
      ui?: { component: string; addon?: { id: string } };
    }
  >;
  __profiles?: Profile[];
  main_context?: { profiles(): IterableIterator<Profile> };
  add(
    key: string,
    definition: {
      default: boolean | number;
      changed?: (value: boolean | number) => void;
      ui: {
        path_tokens: (string | { key: string; title: string; page?: boolean })[];
        title: string;
        description: string;
        component: 'setting-check-box' | 'setting-select-box';
        sort?: number;
        data?: { value: number; title: string }[];
      };
    },
  ): void;
  get(key: string): boolean | number | undefined;
  on?(event: ':changed:player.fade-pause-buffer' | ':changed:layout.is-theater-mode', callback: () => void): void;
  off?(event: ':changed:player.fade-pause-buffer' | ':changed:layout.is-theater-mode', callback: () => void): void;
}
interface TwitchData {
  user?: { id?: string; stream?: { id: string; viewersCount?: number } | null };
  channel?: { chatters?: { count: number } };
}
export interface Client {
  query(options: {
    query: object;
    variables: { name: string };
    fetchPolicy: 'no-cache';
    errorPolicy: 'all';
  }): Promise<{ data?: TwitchData; errors?: unknown[]; error?: unknown }>;
}
export type ModerationListener = (
  action: unknown, login: unknown, messageId: unknown, message: unknown,
) => void;

export interface ModerationEvents {
  on?(event: 'chat:mod-user', listener: ModerationListener): void;
  off?(event: 'chat:mod-user', listener: ModerationListener): void;
}

type ChatContextEvent = 'changed:chat.lines.alternate' | 'changed:chat.disable-handling';

export interface ChatContext {
  get(key: string): unknown;
  on?(event: ChatContextEvent, listener: () => void): void;
  off?(event: ChatContextEvent, listener: () => void): void;
}

export interface ChatLinkResolver {
  get_link_info?(url: string, noPromises?: boolean, refresh?: boolean): unknown;
  emit?(event: ':update-link-resolver'): void;
}

export type NoticeElement = (
  tag: string, props: Record<string, unknown>, ...children: unknown[]
) => unknown;

export interface ModerationNotice {
  renderer(
    data: unknown,
    line: {
      props?: { onUsernameClick?: unknown };
      ffz_user_click_handler?: (event: MouseEvent) => void;
    },
    element: NoticeElement,
  ): unknown;
}

export interface FFZ {
  settings: Settings;
  addons: unknown;
  resolve(
    key: 'main_menu',
  ): { _settings_tree?: unknown; rebuildSettingsTree?(): void; scheduleUpdate?(): void } | null;
  resolve(key: 'site.apollo'): { client?: Client } | null;
  resolve(key: 'site'): { getUser?(): { id?: string } | null } | null;
  resolve(key: 'chat'): (ChatLinkResolver & { context?: ChatContext }) | null;
  resolve(key: 'site.chat'): {
    mod_types?: { Ban?: number; Timeout?: number; Delete?: number };
    addNotice?(room: string, notice: ModerationNotice): boolean;
  } | null;
  resolve(key: 'site.fine'): {
    getReactInstance?(
      node: Element,
    ): { memoizedProps?: { children?: { props?: { value?: number } } } } | null;
  } | null;
  resolve(
    key: 'site.twitch_data',
  ): { getStreamMeta?(id: null, login: string): Promise<{ id: string } | null> } | null;
  resolve(key: string): unknown;
}
export interface FFZGlobal {
  get(): FFZ | undefined;
  utilities: {
    addon: {
      Addon: {
        new (...args: unknown[]): ModerationEvents & { settings: Settings; enable(): void };
        register(
          id: string,
          info: { name: string; description: string; version: string; website?: string },
          version: string,
        ): void;
      };
    };
  };
}
export interface Unsubscribe {
  (): Promise<unknown> | void;
  listenPromise?: Promise<{ status: string }>;
}
declare global {
  interface Window {
    FrankerFaceZ?: FFZGlobal;
    __twitch_pubsub_events?: EventTarget;
    __twitch_pubsub_client?: {
      listen(opts: { topic: string }, fn: (raw: unknown) => void): Unsubscribe;
    };
  }
}
export interface ViewEvent {
  viewers: number;
  at: number;
  server: number | null;
  trusted: boolean;
}
export interface Sample {
  t: number;
  viewers: number | null;
  chat: number | null;
}
export interface Point extends Sample {
  slot: number;
  stream: string;
}
export interface State {
  login: string;
  history: boolean;
  points: Point[];
  next: number;
  busy: boolean;
  answered: boolean;
  lastServer: number;
  lastDelivery: number;
  errors: number;
  started: number;
  retryFullQueryAt?: number;
  channelId?: string;
  stream?: string | null;
  loaded?: boolean;
  memory?: boolean;
  viewers?: number | null;
  chat?: number | null;
  mode?: 'poll' | 'event' | 'start';
  error?: boolean;
  cleared?: boolean;
  missing?: number;
  flush?: number | null;
  generation?: number;
  paused?: boolean;
  waitingSince?: number | null;
  pending?: ViewEvent | null;
  listener?: { maintain(force?: boolean): void; close(): void } | null;
}
