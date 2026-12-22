// A monster in a link. Its name, stars and parts fit in the address itself, so sending one needs no account and no
// service, and nothing is kept online:
//   .../monster-mixup/#Chompy=1101-serpent-3-drake-saws-whip-collar-scales-venom-venom-regrow
import { tidy } from '../fight/catalog.js';

// Links live on in people's messages, so this order never changes. A new kind of part goes at the end.
const LINE = ['head', 'heads', 'body', 'arms', 'tail', 'back', 'skin', 'color', 'power', 'secret'];
const STARS = ['s', 'f', 't', 'p'];

// Never trust a monster from somewhere else: only known parts and a short name.
export function guest(r) {
  const called =
    typeof r?.called === 'string'
      ? r.called
          .slice(0, 22)
          .replace(/[\p{Cc}\p{Cs}]/gu, '')
          .trim()
      : '';
  return { ...tidy(r), called: called || undefined };
}

// Two monsters with the same text are the same monster.
export function pack(r) {
  const m = guest(r);
  // signs become numbers, because apps that look for links in a message stop at an exclamation mark
  const name = encodeURIComponent(m.called ?? '')
    .replace(/[-!'()*._~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replaceAll('%20', '+');
  return `${name && `${name}=`}${STARS.map((k) => m.stars[k]).join('')}-${LINE.map((k) => m[k]).join('-')}`;
}

// The monster in an address, or null.
export function unpack(hash) {
  const [, name = '', stars, line] = /^#(?:([^=]*)=)?(\d{4})-([a-z\d-]+)/.exec(hash) ?? [];
  if (!line) return null;
  const r = { stars: Object.fromEntries(STARS.map((k, i) => [k, stars[i]])) };
  line.split('-').forEach((v, i) => LINE[i] && (r[LINE[i]] = v));
  try {
    r.called = decodeURIComponent(name.replaceAll('+', ' '));
  } catch {
    /* a damaged name: it goes by what it is */
  }
  return guest(r);
}

// ---- handing a link to somebody ----
export const linkTo = (what) => `${location.origin}${location.pathname}#${what}`;
export const canSend = () => !!(navigator.share || navigator.clipboard);

// Opens the share menu of the phone. Without one the link is copied, and only then the answer is true.
export async function send(text, url) {
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Monster Mix-Up', text, url });
      return false;
    }
  } catch (e) {
    if (e.name === 'AbortError') return false; // closed the menu again
  }
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}
