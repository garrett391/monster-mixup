// Small helpers for building the screens, and the pictures on the buttons.
import parts from './parts.json';
import { POWER_COLOR } from '../fight/catalog.js';

export function el(tag, o = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(o)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}

const svg = (body, box = '0 0 48 48') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const drop = (x, y, s, c) =>
  `<path transform="translate(${x} ${y}) scale(${s})" fill="${c}" d="M0-14C5-6 9-2 9 5a9 9 0 0 1-18 0c0-7 4-11 9-19z"/><ellipse transform="translate(${x} ${y}) scale(${s})" cx="-3.4" cy="5" rx="1.9" ry="3.6" fill="#fff" opacity=".75"/>`;
const flake = [0, 60, 120]
  .map((a) => `<g transform="rotate(${a} 24 24)"><path d="M24 4v40M24 12l-6-5M24 12l6-5M24 36l-6 5M24 36l6 5"/></g>`)
  .join('');
const P = POWER_COLOR;
export const ICON = {
  fire: svg(
    `<path fill="${P.fire}" d="M26 2c1 9 13 14 13 27a15 15 0 0 1-30 0c0-7 5-10 6-17 3 2 5 5 5 9 4-4 7-10 6-19z"/><path fill="#ffe27a" d="M25 22c1 5 7 7 7 13a8 8 0 0 1-16 0c0-4 3-6 4-9 1 1 2 2 2 4 2-2 3-5 3-8z"/>`
  ),
  ice: svg(
    `<g stroke="${P.ice}" stroke-width="3.6" stroke-linecap="round" fill="none">${flake}</g><circle cx="24" cy="24" r="4" fill="#fff"/>`
  ),
  lightning: svg(
    `<path fill="#ffe14a" stroke="#fff" stroke-width="1.5" stroke-linejoin="round" d="M29 2 8 27h13l-5 19 24-27H26z"/>`
  ),
  beam: svg(
    `<path fill="${P.beam}" d="M2 19h28v10H2z"/><path fill="#ffd9de" d="M2 22.5h29v3H2z"/><path fill="${P.beam}" d="m46 24-7 4 4 8-8-4-4 9-3-10-8 3 5-10-5-10 8 3 3-10 4 9 8-4-4 8z"/><circle cx="33" cy="24" r="5" fill="#fff"/>`
  ),
  venom: svg(drop(17, 22, 1.35, '#6fdc1c') + drop(34, 15, 0.8, P.venom) + drop(37, 34, 0.85, P.venom)),
  quake: svg(
    `<path fill="#8a6b4c" d="m2 40 8-15 5 9 7-25 8 24 5-13 11 20z"/><path fill="${P.quake}" d="m22 9 8 24-6 7-4-9zM10 25l5 9-3 6zM35 20l11 20h-9z"/><path fill="#4a3626" d="M1 39h46v5H1z"/>`
  ),
  vanish: svg(
    `<g fill="#d9c8ff"><circle cx="17" cy="28" r="10"/><circle cx="29" cy="22" r="12"/><circle cx="34" cy="32" r="8"/><circle cx="23" cy="34" r="8"/></g><path fill="#fff" d="m10 6 1.8 4.7L16.500 12.500l-4.700 1.800L10 19l-1.800-4.700L3.500 12.500l4.700-1.800zM41 3l1.200 3.300L45.500 7.500l-3.300 1.200L41 12l-1.200-3.300L36.500 7.500l3.300-1.200z"/>`
  ),
  regrow: svg(
    `<path fill="#ff5a7a" d="M24 43C10 33 4 26 4 17A10 10 0 0 1 24 12a10 10 0 0 1 20 5c0 9-6 16-20 26z"/><path fill="#fff" d="M21 15h6v6h6v6h-6v6h-6v-6h-6v-6h6z"/>`
  ),
  thorns: svg(
    `<path fill="#ffb224" d="m24 1 4 10 8-7-1 11 11-3-7 9 9 3-9 4 7 8-11-2 1 11-8-7-4 10-4-10-8 7 1-11-11 2 7-8-9-4 9-3-7-9 11 3-1-11 8 7z"/><circle cx="24" cy="24" r="9" fill="#a8501a"/>`
  ),
  rage: svg(
    `<circle cx="24" cy="25" r="21" fill="#7a0f16"/><path fill="#ff4030" d="m7 17 15 7c-1 6-5 8-9 7S7 23 7 17zM41 17l-15 7c1 6 5 8 9 7s6-8 6-14z"/><circle cx="15" cy="25" r="2.600" fill="#fff"/><circle cx="33" cy="25" r="2.600" fill="#fff"/><path fill="#fff" d="M13 36h22l-3 4-3-4-3 4-2-4-3 4-3-4-3 4z"/>`
  ),
  strong: svg(
    `<path fill="#ff7a4a" d="M9 17c0-4 5-4 6-1 0-5 7-5 7 0 0-5 7-5 7 0 1-4 7-3 7 2l1 9c0 9-6 14-14 14S9 35 9 28z"/><path fill="none" stroke="#7a2410" stroke-width="2.200" stroke-linecap="round" d="M15 16v8M22 16v8M29 16v8M12 29c7-4 14-4 20 0"/>`
  ),
  fast: svg(`<path fill="#4ad0ff" d="M4 12h9l12 12-12 12H4l12-12zM22 12h9l12 12-12 12h-9l12-12z"/>`),
  tough: svg(
    `<path fill="#8fe06a" d="M24 3c6 4 12 6 18 6 0 18-5 29-18 36C11 38 6 27 6 9c6 0 12-2 18-6z"/><path fill="#3c8a2a" d="M24 9v30C15 33 11 25 11 14c5-1 9-2 13-5z"/>`
  ),
  power: svg(
    `<path fill="#ffd23f" d="m24 2 6.500 14L46 18 34.500 28.500 37.500 44 24 36.500 10.500 44l3-15.500L2 18l15.500-2z"/>`
  ),
  star: svg(
    `<path fill="#ffd23f" d="m24 2 6.500 14L46 18 34.500 28.500 37.500 44 24 36.500 10.500 44l3-15.500L2 18l15.500-2z"/>`
  ),
  dice: svg(
    `<rect x="6" y="6" width="36" height="36" rx="9" fill="#fff"/><g fill="#e8412a"><circle cx="15.500" cy="15.500" r="4"/><circle cx="32.500" cy="15.500" r="4"/><circle cx="24" cy="24" r="4"/><circle cx="15.500" cy="32.500" r="4"/><circle cx="32.500" cy="32.500" r="4"/></g>`
  ),
  back: svg(
    `<path fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="M30 8 14 24l16 16"/>`
  ),
  loud: svg(
    `<path fill="currentColor" d="M5 18h8L25 7v34L13 30H5z"/><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" d="M31 17c4 4 4 10 0 14M37 11c7 7 7 19 0 26"/>`
  ),
  quiet: svg(
    `<path fill="currentColor" d="M5 18h8L25 7v34L13 30H5z"/><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" d="m32 18 12 12M44 18 32 30"/>`
  ),
  heart: svg(`<path fill="currentColor" d="M24 43C10 33 4 26 4 17A10 10 0 0 1 24 12a10 10 0 0 1 20 5c0 9-6 16-20 26z"/>`),
  send: svg(`<path fill="currentColor" d="M45 3 2 20l15 7zM45 3 21 31l7 14z"/>`),
  paste: svg(
    `<path fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" d="M16 9H9v34h30V9h-7"/><path fill="currentColor" d="M16 4h16v11H16zM21 20h6v8h6l-9 10-9-10h6z"/>`
  ),
  pause: svg(
    `<rect x="11" y="8" width="9" height="32" rx="3" fill="currentColor"/><rect x="28" y="8" width="9" height="32" rx="3" fill="currentColor"/>`
  ),
  sunset: svg(
    `<path fill="#ff9a4a" d="M10 32a14 14 0 0 1 28 0z"/><g stroke="#ffd23f" stroke-width="3.500" stroke-linecap="round"><path d="M24 6v6M7 15l4 4M41 15l-4 4"/></g><path fill="#c55a8a" d="M3 34h42v4H3zM10 40h28v3H10z"/>`
  ),
  night: svg(
    `<path fill="#dfe8ff" d="M31 5a19 19 0 1 0 12 26A17 17 0 0 1 31 5z"/><path fill="#fff" d="m38 8 1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z"/>`
  ),
  day: svg(
    `<circle cx="24" cy="24" r="10" fill="#ffd23f"/><g stroke="#ffd23f" stroke-width="4" stroke-linecap="round"><path d="M24 3v6M24 39v6M3 24h6M39 24h6M9 9l4 4M35 35l4 4M39 9l-4 4M13 35l-4 4"/></g>`
  ),
  up: svg(`<path fill="currentColor" d="M24 9 41 33H7z"/>`),
  trash: svg(`<path fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" d="m13 13 22 22M35 13 13 35"/>`),
};

// A photo from the parts sheet, or a drawn icon for the things that have no shape.
export function pic(kind, name, cls = '') {
  const i = parts.at[`${kind}:${name}`];
  if (i === undefined) return el('span', { class: `pic drawn ${cls}`, html: ICON[name] ?? '' });
  const x = i % parts.cols;
  const y = Math.floor(i / parts.cols);
  return el('span', {
    class: `pic ${cls}`,
    style: `background-size:${parts.cols * 100}% ${parts.rows * 100}%;background-position:${(x / (parts.cols - 1)) * 100}% ${(y / (parts.rows - 1)) * 100}%`,
  });
}

// Shrink big words until they fit on one line.
export function fit(e, max, min = 12) {
  let s = max;
  e.style.fontSize = `${s}px`;
  while (s > min && e.scrollWidth > e.clientWidth + 1) e.style.fontSize = `${--s}px`;
}
