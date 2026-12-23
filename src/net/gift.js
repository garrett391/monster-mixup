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

// ---- bringing one in by hand ----
// On an iPhone a game on the home screen has favorites of its own, but links open in the browser. So only there a copied
// link can be pasted. Everywhere else the link itself does the job. (Only iPhones and iPads know `standalone`.)
export const canPaste = () => navigator.standalone === true && !!navigator.clipboard?.read;

// The first monster in a text, for example a whole message with a link in it. Or null.
export function find(text) {
  for (const [link] of text.matchAll(/#\S+/g)) {
    const m = unpack(link);
    if (m) return m;
  }
  return null;
}

// The phone asks first, with a little bubble. The answer is undefined when they tapped it away, null without a monster.
export async function paste() {
  try {
    let text = '';
    for (const item of await navigator.clipboard.read())
      // a link can be copied as a link only: then it is not among the plain text
      for (const type of ['text/plain', 'text/uri-list'])
        if (item.types.includes(type)) text += ` ${await (await item.getType(type)).text()}`;
    return find(text);
  } catch (e) {
    return e.name === 'NotAllowedError' ? undefined : null;
  }
}
