import { ID } from '../core/shared';
import type { ChatContext } from '../core/types';

const list = '.chat-scrollable-area__message-container';
const visible = ':not([hidden], .tw-hide, .tw-hidden)';
const line = [
  '.chat-line__message:not(.chat-line--inline)',
  '.chat-line__moderation',
  '.chat-line__status',
  '.ffz-notice-line',
  '.user-notice-line',
  '.thread-message__message',
  '.thread-message__timestamp',
  '.thread-message__warning',
].join(', ');
const visibleLine = `:is(${line})${visible}`;
const wrapper = `div${visible}`;
// Twitch renders a row directly or inside one or two divs. Empty wrappers
// remain in the list when Twitch suppresses an event and would flip the parity.
const visibleRow = `:is(${visibleLine}, ${wrapper}:has(> ${visibleLine}, > ${wrapper} > ${visibleLine}))`;
const stripeLine = `${visibleLine}:not(.ffz-custom-color, .ffz-mentioned, .ffz--points-highlight)`;

function linesIn(row: string, lineSelector = stripeLine) {
  return [
    `${list} > ${row}${lineSelector}`,
    `${list} > ${row} > ${lineSelector}`,
    `${list} > ${row} > ${wrapper} > ${lineSelector}`,
  ].join(',\n');
}

const even = `:nth-child(even of ${visibleRow})`;
const odd = `:nth-child(odd of ${visibleRow})`;

export function startChatStripes(context: ChatContext | undefined) {
  if (!context) return;
  const style = document.createElement('style');
  style.id = ID + '-chat-stripes';
  style.textContent = `
    ${list} { --ffz-extra-chat-stripe: rgba(0, 0, 0, .1); }
    .tw-root--theme-dark ${list} { --ffz-extra-chat-stripe: rgba(255, 255, 255, .05); }
    ${linesIn(even)} { background-color: var(--ffz-extra-chat-stripe) !important; }
    /* Clear the stripes FFZ would still apply from the old, unfiltered count. */
    ${linesIn(odd + ':nth-child(even)')},
    ${linesIn(odd, stripeLine + ':nth-child(even)')} {
      background-color: transparent !important;
    }
  `;
  const update = () => {
    if (context.get('chat.lines.alternate') === true && !context.get('chat.disable-handling')) {
      if (!style.isConnected) document.head.append(style);
    } else {
      style.remove();
    }
  };
  if (context.on && context.off) {
    context.on('changed:chat.lines.alternate', update);
    context.on('changed:chat.disable-handling', update);
  }
  update();
  return () => {
    context.off?.('changed:chat.lines.alternate', update);
    context.off?.('changed:chat.disable-handling', update);
    style.remove();
  };
}
