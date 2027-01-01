import { valid, native, alternative, format } from './shared';
import type { FFZ, Client, State, ViewEvent } from './types';
// Build Apollo documents without shipping a GraphQL parser.

const name = (value: string) => ({ kind: 'Name', value });
const variable = { kind: 'Variable', name: name('name') };
const select = (...selections: object[]) => ({ kind: 'SelectionSet', selections });
const field = (key: string, child?: object, args: object[] = []) => ({
  kind: 'Field',
  name: name(key),
  arguments: args,
  directives: [],
  ...(child ? { selectionSet: select(...[child].flat()) } : {}),
});
function makeQuery(history: boolean, event = false) {
  const fields = [
    field('channel', field('chatters', field('count')), [
      { kind: 'Argument', name: name('name'), value: variable },
    ]),
  ];
  if (history)
    fields.push(
      field(
        'user',
        [field('id'), field('stream', event ? field('id') : [field('id'), field('viewersCount')])],
        [{ kind: 'Argument', name: name('login'), value: variable }],
      ),
    );
  return {
    kind: 'Document',
    definitions: [
      {
        kind: 'OperationDefinition',
        operation: 'query',
        name: name(event ? 'FFZExtraEvent' : history ? 'FFZExtraHistory' : 'GetChannelChattersCount'),
        variableDefinitions: [
          {
            kind: 'VariableDefinition',
            variable,
            directives: [],
            type: { kind: 'NonNullType', type: { kind: 'NamedType', name: name('String') } },
          },
        ],
        directives: [],
        selectionSet: select(...fields),
      },
    ],
  };
}
const query = makeQuery(true);
const eventQuery = makeQuery(true, true);
const chatOnly = makeQuery(false);
const FULL_QUERY_RETRY = 5 * 60_000;

// The Twitch counter uses the page locale, even when FFZ Extra uses English.
function pageNumberFormat() {
  const language = globalThis.document?.documentElement.lang;
  try {
    return language ? new Intl.NumberFormat(language) : format;
  } catch {
    return format;
  }
}
const viewerFormat = pageNumberFormat();

export function parseViewerCount(raw: string, numbers = viewerFormat) {
  const normalize = (value: string) => value.replace(/[\u00a0\u202f]/g, ' ');
  const text = normalize(raw.trim());
  const count = Number(text.replace(/\D/g, ''));
  return valid(count) && (/^\d+$/.test(text) || text === normalize(numbers.format(count)))
    ? count : null;
}

async function timed<T>(promise: Promise<T>) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Twitch request timed out')), 12000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// A missing viewer badge can also mean a layout change. Only explicit,
// error-free Twitch responses can confirm a channel is offline.
export async function broadcastStatus(client: Client, login: string) {
  const { data, error, errors } = await timed(
    client.query({
      query,
      variables: { name: login },
      fetchPolicy: 'no-cache',
      errorPolicy: 'all',
    }),
  );
  if (error || errors?.length || !data?.user?.id) return undefined;
  const stream = data.user.stream;
  if (stream === null) return null;
  return stream?.id ? login + '/' + stream.id : undefined;
}

export function displayedViewers(ffz: FFZ) {
  const node = document.querySelector(native);
  const alt = document.querySelector(alternative + ' .ffz-stat-text');
  const value =
    node && ffz.resolve('site.fine')?.getReactInstance?.(node)?.memoizedProps?.children?.props?.value;
  if (valid(value)) return value;
  return parseViewerCount(alt?.textContent ?? node?.textContent ?? '');
}

export async function sample(
  ffz: FFZ,
  client: Client,
  state: State,
  history: boolean,
  event?: ViewEvent | null,
) {
  const request = (doc: object) =>
    timed(
      client.query({
        query: doc,
        variables: { name: state.login },
        fetchPolicy: 'no-cache',
        errorPolicy: 'all',
      }),
    );
  let data;
  let offline = false;
  if (history && Date.now() >= (state.retryFullQueryAt ?? 0)) {
    try {
      const result = await request(event?.trusted ? eventQuery : query);
      data = result.data;
      offline = !!data?.user?.id && data.user.stream === null && !result.errors?.length && !result.error;
      state.retryFullQueryAt = !data?.channel && !data?.user && (result.errors?.length || result.error)
        ? Date.now() + FULL_QUERY_RETRY : undefined;
    } catch (error) {
      const err = error as {
        networkError?: { statusCode: number };
        statusCode?: number;
        graphQLErrors?: unknown[];
      };
      const status = err.networkError?.statusCode ?? err.statusCode;
      if (status !== 400 && !err.graphQLErrors?.length) throw err;
      state.retryFullQueryAt = Date.now() + FULL_QUERY_RETRY;
    }
  }
  if (!history || state.retryFullQueryAt !== undefined) data = (await request(chatOnly)).data;
  const chat = data?.channel?.chatters?.count;
  if (data?.user?.id != null) state.channelId = String(data.user.id);
  const stream = data?.user?.stream;
  let id = stream?.id;
  if (history && !id && stream === undefined) {
    // Fall back to FFZ metadata for older Twitch clients.
    try {
      const meta = await timed(
        Promise.resolve(ffz.resolve('site.twitch_data')?.getStreamMeta?.(null, state.login)),
      );
      id = meta?.id;
    } catch {
      // Never write to an unidentified stream.
    }
  }
  if (!valid(chat) && !id && !offline) throw new Error('No Twitch data');
  return {
    stream: id ? state.login + '/' + id : offline ? null : undefined,
    t: event?.at ?? Date.now(),
    viewers: event?.trusted
      ? event.viewers
      : valid(stream?.viewersCount)
        ? stream.viewersCount
        : displayedViewers(ffz),
    chat: valid(chat) ? chat : null,
  };
}
