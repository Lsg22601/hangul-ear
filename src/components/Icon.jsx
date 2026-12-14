// Нарисованные иконки (сетка 24×24) в стиле «цветные плашки»:
// цветная иконка на подложке того же цвета. Заменяют эмодзи по всему сайту.
//   <Icon name="speaker" />           — плашка, отступ справа под текст
//   <Icon name="trash" solo />        — без отступа (кнопка только с иконкой)
//   <Icon name="speaker" plain />     — без плашки, цвет текста (на цветных кнопках)
//   <Icon name="flame" size={44} />   — размер плашки в px (по умолчанию 1.6em)

const P = '#ff5c8a', B = '#6c8cff', OK = '#3ccf8e', BAD = '#ff6b6b', W = '#ffc35c', M = '#8b91a3';

const HAND = '<path d="M7.5 11.5V6a1.5 1.5 0 0 1 3 0v4.5-6a1.5 1.5 0 0 1 3 0v6-5a1.5 1.5 0 0 1 3 0V12V9a1.5 1.5 0 0 1 3 0v5.5a7 7 0 0 1-7 7h-1a6.5 6.5 0 0 1-5.4-2.9l-2.3-4.1a1.5 1.5 0 0 1 2.4-1.8z"/>';
const SPARK = '<path d="M10 3.5 11.6 8.4 16.5 10l-4.9 1.6L10 16.5 8.4 11.6 3.5 10l4.9-1.6z"/><path d="m18 14 .8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z"/>';
const NOTE = '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>';
const PIN = '<path d="M9 3.5h6l-1 5 3.5 3.5v1.5h-11V12L10 8.5z"/><path d="M12 13.5V21"/>';

export const ICONS = {
  bell: [W, '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'],
  face: [W, '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>'],
  news: [B, '<path d="M4 5.5h11.5v12.5a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M15.5 9h4v9a2 2 0 0 1-4 0"/><path d="M7 9h5.5M7 12.5h5.5M7 16h3.5"/>'],
  ticket: [P, '<path d="M3.5 7h17v3.2a1.8 1.8 0 0 0 0 3.6V17h-17v-3.2a1.8 1.8 0 0 0 0-3.6z"/><path d="M14.5 7v2M14.5 11v2M14.5 15v2"/>'],
  phone: [B, '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/><path d="M12 6.5v6.5M9.5 10.5 12 13l2.5-2.5"/>'],
  // меню
  home: [P, '<path d="M4.5 10 12 4l7.5 6v9.5a.5.5 0 0 1-.5.5H5a.5.5 0 0 1-.5-.5z"/><path d="M9.5 20v-6h5v6"/>'],
  alphabet: [P, '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M7 8h5c0 4-2 7-5 9"/><path d="M16 6.5v11M16 12h2.5"/>'],
  keyboard: [B, '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M6.5 14h.01M17.5 14h.01M9.5 14h5"/>'],
  cards: [B, '<path d="M8 4.5h9.5a2 2 0 0 1 2 2v11"/><rect x="4.5" y="7" width="12" height="13.5" rx="2"/><path d="M8 12h5M8 15.5h3"/>'],
  music: [P, NOTE],
  headphones: [P, '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6.5" rx="1.8"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.8"/>'],
  bot: [B, '<rect x="4" y="8" width="16" height="12" rx="3.5"/><path d="M12 8V5"/><circle cx="12" cy="3.8" r="1.2"/><path d="M9.5 13v1.5M14.5 13v1.5M2 13v3M22 13v3"/>'],
  pin: [P, PIN],
  pinOff: [M, `<g transform="rotate(40 12 12)">${PIN}</g>`],
  grammar: [OK, '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>'],
  reading: [W, '<path d="M6 9.5a6 6 0 1 1 9.6 4.8c-1.2.9-1.6 1.7-1.6 3.2a3 3 0 0 1-5.6 1.5"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 0c0 1.2-.8 1.7-1.5 2.3"/>'],
  stats: [B, '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6M20 16V6"/>'],
  mic: [P, '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>'],
  karaoke: [P, '<circle cx="15.5" cy="8.5" r="5"/><path d="m11.8 11.9-7.3 7.3a1.4 1.4 0 0 0 2 2l7.3-7.3"/><path d="m13 6 5 5"/>'],
  sun: [W, '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'],
  moon: [B, '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'],
  help: [M, '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/>'],
  target2: [OK, '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'],
  logout: [M, '<path d="M14 4.5H6.5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1H14"/><path d="M10.5 12H21m-3.5-3.5L21 12l-3.5 3.5"/>'],
  cloud: [B, '<path d="M7 19a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.2A3.9 3.9 0 0 1 17.5 19z"/>'],
  lock: [P, '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/>'],
  // действия
  play: [P, '<path d="M7.5 4.8v14.4a.6.6 0 0 0 .9.5l11.2-7.2a.6.6 0 0 0 0-1L8.4 4.3a.6.6 0 0 0-.9.5z"/>'],
  speaker: [B, '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'],
  search: [B, '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>'],
  pencil: [B, '<path d="M15 4.5 19.5 9 9 19.5H4.5V15z"/><path d="m13 6.5 4.5 4.5"/>'],
  pen: [B, '<path d="M14 4 18 8l-9 9H5v-4z"/><path d="M12.5 20.5h8"/>'],
  trash: [BAD, '<path d="M4 7h16M9.5 7V4.5h5V7"/><path d="M6 7h12l-1 13H7z"/><path d="M10 11v5M14 11v5"/>'],
  save: [B, '<path d="M5 4h11l3.5 3.5V20H5z"/><path d="M8 4v4.5h7V4M8 20v-6h8v6"/>'],
  folder: [W, '<path d="M3.5 18V6A1.5 1.5 0 0 1 5 4.5h4l2 2h7A1.5 1.5 0 0 1 19.5 8v2"/><path d="M3.5 18 6 10.5h15.5L19 18.5H4z"/>'],
  plus: [P, '<path d="M12 5v14M5 12h14"/>'],
  close: [M, '<path d="M6 6l12 12M18 6 6 18"/>'],
  refresh: [B, '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v4.5h-4.5"/>'],
  undo: [M, '<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5H15a5 5 0 0 1 0 10h-3"/>'],
  record: [BAD, '<circle cx="12" cy="12" r="8.5"/><circle class="s" cx="12" cy="12" r="3.8"/>'],
  target: [P, '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle class="s" cx="12" cy="12" r="1.3"/>'],
  sparkles: [P, SPARK],
  bulb: [W, '<path d="M9 16.5c0-1.8-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 5.2-3 7z"/><path d="M9.5 19.5h5M10.5 22h3"/>'],
  eye: [B, '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'],
  eyeOff: [M, '<path d="M4 4l16 16"/><path d="M9.5 6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.3 7.6A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.4-1.1"/><path d="M9.9 10a3 3 0 0 0 4.1 4.1"/>'],
  lyrics: [P, '<path d="M3.5 6h10M3.5 11h10M3.5 16h6"/><path d="M18.5 17V7l3-1"/><circle cx="16.5" cy="17" r="2"/>'],
  turtle: [OK, '<path d="M4.5 15a7 6 0 0 1 14 0z"/><path d="M18.5 15h1.5a1.7 1.7 0 0 0 0-3.4c-.8 0-1.4.6-1.7 1.5M3 15h17M7 15l-1 3M16 15l1 3M8.5 11.5 11.5 9l3 2.5"/>'],
  snail: [OK, '<circle cx="10" cy="12" r="5.5"/><path d="M10 12a2 2 0 1 1 2-2M3 18h13.5a3.5 3.5 0 0 0 3.5-3.5V8M19 8l-1.5-3.5M20.5 8l1.5-3.5"/>'],
  hide: [M, '<path d="M3.5 12h13M12.5 7.5 17 12l-4.5 4.5M20.5 6v12"/>'],
  // статусы
  check: [OK, '<path d="m5 12.5 4.5 4.5L19 7.5"/>'],
  ok: [OK, '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>'],
  error: [BAD, '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>'],
  timer: [B, '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V10M10 2.5h4M12 2.5V6M18.5 6.5 20 5"/>'],
  hourglass: [W, '<path d="M6.5 3.5h11M6.5 20.5h11"/><path d="M8 3.5v3a4 4 0 0 0 2 3.5l2 1.5 2-1.5a4 4 0 0 0 2-3.5v-3zM8 20.5v-3a4 4 0 0 1 2-3.5l2-1.5 2 1.5a4 4 0 0 1 2 3.5v3z"/>'],
  key: [W, '<circle cx="8" cy="15" r="4.5"/><path d="m11.2 11.8 8.3-8.3M16.5 6.5 19 9M14 9l2 2"/>'],
  lock: [M, '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2"/>'],
  globe: [B, '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>'],
  calendar: [B, '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01"/>'],
  flame: [W, '<path d="M12 21.5c3.9 0 6.5-2.6 6.5-6.2 0-3.6-2.6-6-4-9.8-1.6 1.4-2.3 3-2.4 4.8C11 9 10 7.6 9.5 6c-2.4 2.3-4 5.4-4 9.3 0 3.6 2.6 6.2 6.5 6.2z"/><path d="M12 21.5c-1.7 0-2.8-1.2-2.8-2.8 0-1.8 1.4-2.8 2.8-4.7 1.4 1.9 2.8 2.9 2.8 4.7 0 1.6-1.1 2.8-2.8 2.8z"/>'],
  party: [W, '<path d="M4 20.5 8.5 7.5l8 8z"/><path d="M13 3.5c0 1.5 1 2 1 3.5M20.5 11c-1.5 0-2 1-3.5 1M16 8l3-3M19.5 3.5h.01M21 7.5h.01M16.5 3h.01"/>'],
  wave: [W, HAND + '<path d="M2.5 7a4.5 4.5 0 0 1 2-3.5"/>'],
  books: [B, '<rect x="4" y="4" width="4.5" height="16" rx="1"/><rect x="8.5" y="6" width="4.5" height="14" rx="1"/><path d="m14.2 7.2 4.3-1.2 3 13.5-4.3 1.2z"/>'],
  star: [W, '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'],
  // темы карточек
  bowl: [W, '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><path d="M8 11.5C8 9 9.8 7 12 7s4 2 4 4.5M14 4.5l5.5-1.5M15 7l6-.5"/>'],
  runner: [OK, '<circle cx="14.5" cy="4.5" r="2"/><path d="M7.5 10.5 10.5 7.5l4 1 2 3.5H20M10.5 7.5 9 13l3.5 2.5-1 5M9 13l-2.5 4H3"/>'],
  family: [P, '<circle cx="8" cy="7" r="3"/><circle cx="16.5" cy="8.5" r="2.5"/><path d="M2.5 20v-1.5a5.5 5.5 0 0 1 11 0V20M13.2 14.3A4.5 4.5 0 0 1 21 17v3"/>'],
  hand: [W, HAND],
  palette: [P, '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.4 0 2-.9 2-1.9 0-1.4-1.3-1.7-1.3-3 0-1 .8-1.6 1.8-1.6h2.3c2.2 0 3.7-1.6 3.7-3.8 0-3.7-3.8-6.7-8.5-6.7z"/><circle class="s" cx="7.8" cy="11" r="1.2"/><circle class="s" cx="10" cy="7.3" r="1.2"/><circle class="s" cx="14.5" cy="7.3" r="1.2"/>'],
  hash: [B, '<path d="M9.5 4 7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16"/>'],
  clock: [B, '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'],
  city: [B, '<path d="M3.5 20.5v-11h6v11M9.5 20.5V4h8v16.5"/><path d="M17.5 11h3v9.5M2.5 20.5h19M12 7.5h3M12 11h3M12 14.5h3M6 13h1M6 16.5h1"/>'],
  heart: [P, '<path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 6.6a4.5 4.5 0 0 1 8 2.9C20 15.3 12 20 12 20z"/>'],
  weather: [W, '<circle cx="9" cy="8.5" r="3.5"/><path d="M9 2.5v1M3 8.5h1M4.8 4.3l.7.7M13.2 4.3l-.7.7"/><path d="M8 19.5a3.5 3.5 0 0 1-.4-7 5 5 0 0 1 9.6.5 3.3 3.3 0 0 1 .3 6.5z"/>'],
  sofa: [W, '<path d="M4 12V9a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3"/><path d="M2.5 13.5a1.5 1.5 0 0 1 3 0V15h13v-1.5a1.5 1.5 0 0 1 3 0V18h-19z"/><path d="M5 18v2M19 18v2"/>'],
  plane: [B, '<path d="M21 4.5c-.8-.8-2.2-.6-3 .2L14 8.7 5.5 6.5 4 8l7 3.8-3.2 3.4-2.8-.5-1.5 1.5 3.5 1.8 1.8 3.5 1.5-1.5-.5-2.8 3.4-3.2L17 21l1.5-1.5-2.2-8.5 4-4c.8-.8 1-2.2.2-3z"/>'],
  chat: [B, '<path d="M4 5.5h16a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1z"/><path d="M7.5 10h9M7.5 13h5.5"/>'],
  // темы 2급
  briefcase: [B, '<rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M8.5 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v2M3 13h18M10.5 13v2h3v-2"/>'],
  medkit: [OK, '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M12 10.5v6M9 13.5h6"/>'],
  rings: [P, '<circle cx="9" cy="14" r="5.5"/><circle cx="15" cy="14" r="5.5"/><path d="m7.5 5.5 1.5-2 1.5 2-1.5 2z"/>'],
};

export default function Icon({ name, solo, plain, size, className = '', title }) {
  const ic = ICONS[name];
  if (!ic) return null;
  const [tone, d] = ic;
  const cls = 'ic' + (solo ? ' solo' : '') + (plain ? ' plain' : '') + (className ? ' ' + className : '');
  const style = { '--t': tone };
  if (size) { style.width = size; style.height = size; style.fontSize = size / 1.6; }
  return (
    <span className={cls} style={style} title={title} aria-hidden={title ? undefined : true}>
      <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: d }} />
    </span>
  );
}
