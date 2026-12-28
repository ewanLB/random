const canvas = document.getElementById('wheel');
const ctx = canvas.getContext('2d');
const addForm = document.getElementById('addForm');
const newItemInput = document.getElementById('newItem');
const addError = document.getElementById('addError');
const resetButton = document.getElementById('resetButton');
const optionList = document.getElementById('optionList');
const emptyHint = document.getElementById('emptyHint');
const modalOverlay = document.getElementById('modalOverlay');
const modalContent = document.getElementById('modalContent');
const menuWheel = document.getElementById('menuWheel');
const menuDraw = document.getElementById('menuDraw');
const startButton = document.getElementById('startButton');
const groupToggle = document.getElementById('groupToggle');
const groupCount = document.getElementById('groupCount');
const muteButton = document.getElementById('muteButton');
const cardContainer = document.getElementById('cardContainer');
const wheelContainer = document.getElementById('wheelContainer');
const title = document.getElementById('title');
const saveButton = document.getElementById('saveButton');
const groupListEl = document.getElementById('groupList');
const groupNameModal = document.getElementById('groupNameModal');
const groupNameInput = document.getElementById('groupNameInput');
const groupNameError = document.getElementById('groupNameError');
const groupNameCancel = document.getElementById('groupNameCancel');
const groupNameOk = document.getElementById('groupNameOk');
const saveConfirmModal = document.getElementById('saveConfirmModal');
const saveConfirmOk = document.getElementById('saveConfirmOk');
const confirmModal = document.getElementById('confirmModal');
const confirmTitle = document.getElementById('confirmTitle');
const confirmMessage = document.getElementById('confirmMessage');
const confirmCancel = document.getElementById('confirmCancel');
const confirmOk = document.getElementById('confirmOk');
const shareButton = document.getElementById('shareButton');
const shareModal = document.getElementById('shareModal');
const shareLinkInput = document.getElementById('shareLinkInput');
const shareStatus = document.getElementById('shareStatus');
const shareHint = document.getElementById('shareHint');
const shareCopyBtn = document.getElementById('shareCopyBtn');
const shareNativeBtn = document.getElementById('shareNativeBtn');
const shareClose = document.getElementById('shareClose');
const shareLoadModal = document.getElementById('shareLoadModal');
const shareLoadInfo = document.getElementById('shareLoadInfo');
const shareLoadCancel = document.getElementById('shareLoadCancel');
const shareLoadOk = document.getElementById('shareLoadOk');
const arrowEl = document.getElementById("arrow");
const themeSelect = document.getElementById('themeSelect');
const menuCard = document.getElementById('menuCard');
const menuSlot = document.getElementById('menuSlot');
const menuGacha = document.getElementById('menuGacha');
const controlsContainer = document.getElementById('controlsContainer');
const slotContainer = document.getElementById('slotContainer');
const groupPanel = document.getElementById('groupPanel');


/* ---------- Storage ---------- */

// localStorage can be blocked, full, or hold something unreadable. Any of those used to
// throw at startup, which left the page with no options and no way to add one.
function readText(key) {
  try {
    return localStorage.getItem(key);
  } catch (err) {
    return null;
  }
}

function writeText(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (err) { /* carry on with what is in memory */ }
}

function readList(key) {
  const raw = readText(key);
  if (raw === null) return [];
  try {
    const value = JSON.parse(raw);
    if (Array.isArray(value)) return value;
  } catch (err) { /* handled below */ }
  // The next save overwrites this, so keep the original somewhere it can be rescued from.
  if (raw !== 'null') writeText(`${key}Backup`, raw);
  return [];
}

// The first version saved options as plain strings.
function normalizeOptions(list) {
  return list
    .map(o => (typeof o === 'string' ? { text: o } : o))
    .filter(o => o && typeof o === 'object' && 'text' in o)
    .map(o => {
      const option = { text: String(o.text), active: o.active !== false };
      // An empty string is the picker's "None" and is kept; no icon at all gets one later.
      if (typeof o.icon === 'string') option.icon = o.icon;
      return option;
    });
}

const MODES = ['wheel', 'card', 'slot', 'gacha'];

// theme.js has already chosen it.
let currentTheme = document.body.dataset.theme;
let currentMode = MODES.includes(readText('wheelMode')) ? readText('wheelMode') : 'wheel';
const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
if (themeSelect) {
  themeSelect.value = currentTheme;
  themeSelect.addEventListener('change', (e) => {
    currentTheme = e.target.value;
    document.body.dataset.theme = currentTheme;
    loadThemeFonts(currentTheme, redrawInWheelFont);
    setThemeBar(currentTheme);
    writeText('wheelTheme', currentTheme);
    drawRouletteWheel();
    updateOptionList();
    updateGroupList();
  });
}

// The canvas is drawn in CSS pixels and backed by device pixels; at 1:1 the wheel was
// visibly soft on every phone and Retina screen.
let wheelSize = 500;
let wheelRatio = 1;

function resizeCanvas() {
  // In card or slot mode the container is display:none, so clientWidth is 0. Writing that
  // to the canvas wiped the wheel, and nothing redrew it when the mode came back.
  if (!wheelContainer.clientWidth || !wheelContainer.clientHeight) return;
  wheelSize = Math.min(wheelContainer.clientWidth, wheelContainer.clientHeight);
  wheelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(wheelSize * wheelRatio);
  canvas.height = canvas.width;
  drawRouletteWheel();
}

window.addEventListener('resize', resizeCanvas);
// Canvas text does not redraw itself when its webfont arrives.
if (document.fonts && document.fonts.addEventListener) {
  document.fonts.addEventListener('loadingdone', () => drawRouletteWheel());
}

const popupSound = new Audio('clap.m4a');
let muted = readText('wheelMuted') === 'true';

function wheelFont() {
  if (currentTheme === 'cute') return `600 16px ${CUTE_FONT}`;
  if (currentTheme === 'cyberpunk') return 'bold 16px "Orbitron", sans-serif';
  if (currentTheme === 'casino') return 'bold 16px "Playfair Display", serif';
  return 'bold 16px "Inter", sans-serif';
}

// Safari does not report a font that only the canvas asked for, so the first wheel stayed
// in the fallback font until something else redrew it. Ask for it by name instead.
function redrawInWheelFont() {
  if (!document.fonts || !document.fonts.load) return;
  document.fonts.load(wheelFont(), options.map(o => o.text).join(''))
    .then(() => drawRouletteWheel(), () => { /* offline: the fallback font stays */ });
}

window.addEventListener('load', redrawInWheelFont);

function cryptoRandom() {
  const array = new Uint32Array(1);
  window.crypto.getRandomValues(array);
  return array[0] / 2 ** 32;
}

function getRandomFloat(min, max) {
  return min + cryptoRandom() * (max - min);
}

function getRandomInt(min, max) {
  return Math.floor(getRandomFloat(min, max));
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = getRandomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sortOptions() {
  options.sort((a, b) => {
    if (a.active === b.active) return 0;
    return a.active ? -1 : 1;
  });
}

function playFlipSound() {
  if (muted) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(600, audioCtx.currentTime);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.1);
}

/* ---------- Icons ---------- */

// There used to be ten icons, so an eleventh option had to reuse one and the only way
// to change an icon was to type an emoji into a 42px box. The pool is now grouped and
// searchable so the picker can browse it; each entry is "emoji keyword keyword…" and
// the keywords are what the search box matches. Single code point emoji only — the icon
// travels through the share link, which caps each one at four UTF-16 units.
const ICON_GROUP_SOURCE = [
  {
    name: 'Faces',
    entries: [
      '😀 grin happy smile', '😂 laugh tears joy', '🥳 party celebrate', '😎 cool sunglasses',
      '🤩 star eyes wow', '🥰 love hearts', '😍 heart eyes crush', '🤔 think hmm maybe',
      '🙃 upside down silly', '😴 sleep tired bed', '🤯 mind blown shock', '😇 angel halo good',
      '🤠 cowboy hat', '🥺 plead puppy eyes', '😭 cry sob sad', '😡 angry mad rage',
      '🤢 sick gross yuck', '🤖 robot bot machine', '👻 ghost spooky boo', '👽 alien ufo space',
      '💀 skull dead bones', '🤡 clown joker', '🦸 hero super', '🧙 wizard mage magic'
    ]
  },
  {
    name: 'Animals',
    entries: [
      '🐱 cat kitten meow', '🐶 dog puppy woof', '🐭 mouse', '🐹 hamster', '🐰 rabbit bunny',
      '🦊 fox', '🐻 bear', '🐼 panda', '🐨 koala', '🐯 tiger', '🦁 lion', '🐮 cow moo',
      '🐷 pig oink', '🐸 frog', '🐵 monkey', '🐔 chicken hen', '🐧 penguin', '🦉 owl bird',
      '🦄 unicorn', '🐝 bee honey', '🦋 butterfly', '🐢 turtle slow', '🐙 octopus',
      '🐬 dolphin', '🐳 whale', '🦖 dinosaur rex'
    ]
  },
  {
    name: 'Food',
    entries: [
      '🍎 apple fruit', '🍊 orange fruit', '🍋 lemon sour', '🍉 watermelon', '🍇 grapes',
      '🍓 strawberry', '🍑 peach', '🍍 pineapple', '🥑 avocado', '🌽 corn', '🍞 bread toast',
      '🥐 croissant', '🧀 cheese', '🍔 burger', '🍟 fries chips', '🍕 pizza', '🌮 taco',
      '🍜 ramen noodles soup', '🍣 sushi', '🍱 bento lunch box', '🍚 rice', '🥟 dumpling',
      '🍗 chicken drumstick', '🥩 steak beef meat', '🍦 icecream soft', '🍰 cake slice',
      '🍩 donut', '🍪 cookie biscuit', '🍭 lollipop candy', '🍫 chocolate', '☕ coffee',
      '🍵 tea green', '🧋 bubble tea boba', '🍺 beer', '🍷 wine', '🥤 soda drink cup'
    ]
  },
  {
    name: 'Play',
    entries: [
      '⚽ soccer football', '🏀 basketball', '🏈 american football', '⚾ baseball', '🎾 tennis',
      '🏐 volleyball', '🏓 pingpong table tennis', '🏸 badminton', '🥊 boxing glove',
      '🎯 dart target bullseye', '🎳 bowling', '🎮 game controller video', '🎲 dice board game',
      '🧩 puzzle jigsaw', '🎨 art paint draw', '🎤 mic sing karaoke', '🎸 guitar music',
      '🎹 piano keyboard', '🎬 movie film clapper', '📚 books read study', '🏆 trophy win first',
      '🥇 gold medal', '🏃 run jog', '🚴 bike cycle ride', '🏊 swim pool', '🧘 yoga meditate calm',
      '⛺ camp tent outdoors', '🎣 fishing rod'
    ]
  },
  {
    name: 'Places',
    entries: [
      '🚗 car drive', '🚕 taxi cab', '🚌 bus', '🚲 bicycle', '🛴 scooter kick', '🚂 train rail',
      '✈️ plane flight fly', '🚀 rocket launch', '🛸 ufo saucer', '⛵ sailboat sail',
      '🚢 ship cruise', '🌴 palm tree beach', '🧭 compass direction', '🌋 volcano',
      '🏠 house home', '🏢 office building work', '🏫 school class', '🏥 hospital clinic',
      '🏰 castle', '🗼 tower landmark', '🎡 ferris wheel fair', '🎢 rollercoaster theme park',
      '🎪 circus tent', '🌍 earth world globe', '🗿 moai statue', '🚦 traffic light stop'
    ]
  },
  {
    name: 'Nature',
    entries: [
      '🌸 blossom flower sakura', '🌺 hibiscus flower', '🌻 sunflower', '🌹 rose flower',
      '🌷 tulip flower', '🍀 clover luck lucky', '🌱 sprout plant grow', '🌲 tree forest',
      '🌵 cactus desert', '🍁 maple leaf autumn', '🍄 mushroom', '🌞 sun sunny day',
      '🌈 rainbow', '⭐ star', '🌟 sparkle star shine', '🌙 moon night', '☁️ cloud cloudy',
      '❄️ snowflake snow cold', '🔥 fire hot flame', '💧 water drop', '🌊 wave ocean sea',
      '⚡ lightning bolt power'
    ]
  },
  {
    name: 'Things',
    entries: [
      '💡 idea bulb light', '🔑 key unlock', '🔒 lock secure', '🎁 gift present box',
      '🎈 balloon', '🎉 party popper celebrate', '🎊 confetti ball', '💎 gem diamond',
      '👑 crown king queen', '💰 money bag cash', '💳 card pay credit', '📱 phone mobile',
      '💻 laptop computer', '⌚ watch time', '⏰ alarm clock wake', '📷 camera photo',
      '🔔 bell ring notify', '📌 pin pushpin', '✏️ pencil write', '📖 book open read',
      '📦 box package parcel', '🧸 teddy bear toy', '🛒 cart shopping buy', '🧪 flask lab science',
      '🔮 crystal ball fortune', '❤️ heart red love', '💖 sparkling heart', '✨ sparkles shiny',
      '✅ check yes done', '❓ question unknown', '❗ exclamation important'
    ]
  }
];

const ICON_GROUPS = ICON_GROUP_SOURCE.map(group => ({
  name: group.name,
  icons: group.entries.map(entry => {
    const parts = entry.split(' ');
    return { icon: parts[0], keywords: parts.slice(1).join(' ') };
  })
}));

const ICONS = ICON_GROUPS.reduce((all, group) => all.concat(group.icons.map(i => i.icon)), []);

function getAvailableIcons() {
  return ICONS.filter(ic => !options.some(o => o.icon === ic));
}

function getUniqueIcon() {
  const avail = getAvailableIcons();
  if (avail.length === 0) return ICONS[getRandomInt(0, ICONS.length)];
  return avail[getRandomInt(0, avail.length)];
}

function assignUniqueIcons(arr) {
  // Walking a shuffled pool instead of drawing at random keeps the first ICONS.length
  // options guaranteed distinct, and a longer list repeats in a fixed order rather than
  // doubling up two rows apart.
  const pool = shuffle(ICONS.slice());
  arr.forEach((o, i) => {
    o.icon = pool[i % pool.length];
  });
}

// Icons are whole characters: cutting at four UTF-16 units, as this used to, split joined
// emoji such as 👨‍👩‍👧 into a broken half. Short text still fits, up to the same four units.
function clampIcon(value) {
  const text = String(value).trim();
  if (text.length <= 4) return text;
  const chars = window.Intl && Intl.Segmenter
    ? Array.from(new Intl.Segmenter().segment(text), part => part.segment)
    : [text];
  let icon = chars[0].slice(0, 32);
  for (const char of chars.slice(1)) {
    if (icon.length + char.length > 4) break;
    icon += char;
  }
  return icon;
}

const DEFAULT_OPTIONS = ['Option 1', 'Option 2', 'Option 3'];

let options = normalizeOptions(readList('wheelOptions'));
if (options.length) {
  // Keep the saved arrangement. Re-shuffling and re-assigning icons on every load
  // changed the emoji on each refresh, left the list out of sync with storage, and
  // made a shared link look different once the recipient reloaded.
  fillMissingIcons(options);
} else {
  options = shuffle(normalizeOptions(DEFAULT_OPTIONS));
  assignUniqueIcons(options);
}
sortOptions();
let startAngle = 0;
let arc = wedgeAngle();
let audioCtx;
let lastTickIndex = -1;

let groups = readList('wheelGroups')
  .filter(g => g && typeof g.name === 'string' && Array.isArray(g.options))
  .map(g => ({ name: g.name, options: normalizeOptions(g.options) }));

/* ---------- Dialog plumbing ---------- */

// Dialogs used to be mouse-only: opening one left focus on the page behind it, Tab
// walked straight out into the background controls, and closing dropped focus on the
// floor. Everything now opens and closes through these two helpers.
const openDialogs = [];

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

function dialogFocusables(dialog) {
  return Array.from(dialog.querySelectorAll(FOCUSABLE)).filter(el => el.offsetParent !== null);
}

function openDialog(dialog, focusTarget) {
  const opener = document.activeElement;
  dialog.__opener = opener && opener !== document.body ? opener : null;
  dialog.style.display = 'flex';
  if (!openDialogs.includes(dialog)) openDialogs.push(dialog);
  const target = focusTarget || dialogFocusables(dialog)[0] || dialog;
  target.focus();
}

function closeDialog(dialog) {
  dialog.style.display = 'none';
  const idx = openDialogs.indexOf(dialog);
  if (idx >= 0) openDialogs.splice(idx, 1);
  const opener = dialog.__opener;
  dialog.__opener = null;
  if (opener && document.contains(opener)) opener.focus();
}

// Keep Tab inside the topmost dialog.
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Tab' || !openDialogs.length) return;
  const dialog = openDialogs[openDialogs.length - 1];
  const items = dialogFocusables(dialog);
  if (!items.length) {
    e.preventDefault();
    dialog.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const inside = dialog.contains(document.activeElement);
  if (e.shiftKey && (!inside || document.activeElement === first)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
    e.preventDefault();
    first.focus();
  }
});

let confirmHandler = null;

// Reset and "delete group" used to fire on a single click with no way back.
function openConfirm(opts) {
  confirmTitle.textContent = opts.title;
  confirmMessage.textContent = opts.message;
  confirmOk.textContent = opts.confirmLabel || 'OK';
  confirmOk.classList.toggle('ant-btn-danger', !!opts.danger);
  confirmOk.classList.toggle('ant-btn-primary', !opts.danger);
  confirmHandler = opts.onConfirm || null;
  // Cancel takes focus first so a stray Enter cannot destroy anything.
  openDialog(confirmModal, confirmCancel);
}

function closeConfirm() {
  confirmHandler = null;
  closeDialog(confirmModal);
}

/* ---------- Field validation ---------- */

// The forms carry novalidate, so this replaces the browser's own bubble: that popup is
// drawn by the OS in its own grey, sits outside the dialog it belongs to, vanishes on the
// next keystroke, and counts a field of nothing but spaces as filled in.
function showFieldError(input, errorEl, message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
  input.classList.add('is-invalid');
  input.setAttribute('aria-invalid', 'true');
  // Restart the shake when the same empty field is submitted twice in a row.
  input.classList.remove('shake-error');
  void input.offsetWidth;
  input.classList.add('shake-error');
  input.focus();
}

function clearFieldError(input, errorEl) {
  if (errorEl.hidden) return;
  errorEl.hidden = true;
  errorEl.textContent = '';
  input.classList.remove('is-invalid', 'shake-error');
  input.removeAttribute('aria-invalid');
}

function openGroupNameModal() {
  groupNameInput.value = '';
  clearFieldError(groupNameInput, groupNameError);
  openDialog(groupNameModal, groupNameInput);
}

function closeGroupNameModal() {
  clearFieldError(groupNameInput, groupNameError);
  closeDialog(groupNameModal);
}

function openSaveConfirm() {
  openDialog(saveConfirmModal, saveConfirmOk);
}

function closeSaveConfirm() {
  closeDialog(saveConfirmModal);
}

/* ---------- Icon picker ---------- */

const iconPicker = document.getElementById('iconPicker');
const iconSearch = document.getElementById('iconSearch');
const iconPickerBody = document.getElementById('iconPickerBody');
const iconCustom = document.getElementById('iconCustom');
const iconRandomBtn = document.getElementById('iconRandomBtn');
const iconClearBtn = document.getElementById('iconClearBtn');

// { option, button } while the popover is open, null otherwise.
let iconPickerTarget = null;

function setOptionIcon(option, icon) {
  option.icon = icon;
  saveOptions();
  drawRouletteWheel();
  if (currentMode === 'card') initCards();
  if (currentMode === 'slot') initSlot();
}

function renderIconPicker(query) {
  const q = query.trim().toLowerCase();
  const current = iconPickerTarget ? iconPickerTarget.option.icon : '';
  iconPickerBody.innerHTML = '';
  let shown = 0;
  ICON_GROUPS.forEach(group => {
    const inGroupName = group.name.toLowerCase().includes(q);
    const matches = q
      ? group.icons.filter(i => inGroupName || i.icon === q || i.keywords.includes(q))
      : group.icons;
    if (!matches.length) return;
    const label = document.createElement('div');
    label.className = 'icon-picker-group-name';
    label.textContent = group.name;
    iconPickerBody.appendChild(label);
    const grid = document.createElement('div');
    grid.className = 'icon-picker-grid';
    matches.forEach(entry => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = entry.icon;
      btn.title = entry.keywords;
      btn.setAttribute('aria-label', entry.keywords || entry.icon);
      btn.setAttribute('aria-pressed', entry.icon === current ? 'true' : 'false');
      btn.addEventListener('click', () => applyPickedIcon(entry.icon));
      grid.appendChild(btn);
    });
    iconPickerBody.appendChild(grid);
    shown += matches.length;
  });
  if (!shown) {
    const empty = document.createElement('div');
    empty.className = 'icon-picker-empty';
    empty.textContent = 'Nothing matches. Type or paste your own below.';
    iconPickerBody.appendChild(empty);
  }
}

function positionIconPicker(anchor) {
  const rect = anchor.getBoundingClientRect();
  const gap = 8;
  const width = iconPicker.offsetWidth;
  const height = iconPicker.offsetHeight;
  const viewportW = document.documentElement.clientWidth;
  let left = rect.left + rect.width / 2 - width / 2;
  left = Math.max(gap, Math.min(left, viewportW - width - gap));
  // Flip above the row when the popover would hang off the bottom of the window.
  const below = rect.bottom + gap;
  const above = rect.top - gap - height;
  let top = below + height > window.innerHeight && above > 0 ? above : below;
  // A short window (a small phone, or any phone on its side) has room for neither.
  top = Math.max(gap, Math.min(top, window.innerHeight - height - gap));
  // Page coordinates, so the popover stays glued to its row while the page scrolls.
  iconPicker.style.left = `${left + window.scrollX}px`;
  iconPicker.style.top = `${top + window.scrollY}px`;
}

function openIconPicker(option, button) {
  iconPickerTarget = { option, button };
  iconSearch.value = '';
  iconCustom.value = option.icon || '';
  renderIconPicker('');
  button.setAttribute('aria-expanded', 'true');
  // Measure before positioning, and focus the button first so closing returns there.
  iconPicker.style.display = 'flex';
  positionIconPicker(button);
  button.focus();
  // On a touch screen, focusing the search box would bring up the keyboard over the icons.
  openDialog(iconPicker, matchMedia('(pointer: coarse)').matches ? iconPicker : iconSearch);
}

function closeIconPicker() {
  if (!iconPickerTarget) return;
  iconPickerTarget.button.setAttribute('aria-expanded', 'false');
  iconPickerTarget = null;
  closeDialog(iconPicker);
}

function applyPickedIcon(icon) {
  if (!iconPickerTarget) return;
  const { option, button } = iconPickerTarget;
  setOptionIcon(option, icon);
  // Update the row in place; a full re-render here would throw focus away.
  button.textContent = icon;
  closeIconPicker();
}

iconSearch.addEventListener('input', () => {
  renderIconPicker(iconSearch.value);
  if (iconPickerTarget) positionIconPicker(iconPickerTarget.button);
});

iconSearch.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== 'ArrowDown') return;
  const first = iconPickerBody.querySelector('button');
  if (!first) return;
  e.preventDefault();
  if (e.key === 'Enter') first.click();
  else first.focus();
});

// Arrow keys walk the grid; tabbing through 200 emoji one at a time is nobody's idea of
// accessible.
iconPickerBody.addEventListener('keydown', e => {
  const steps = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 0, ArrowUp: 0 };
  if (!(e.key in steps)) return;
  const buttons = Array.from(iconPickerBody.querySelectorAll('button'));
  const idx = buttons.indexOf(document.activeElement);
  if (idx < 0) return;
  e.preventDefault();
  const grid = document.activeElement.parentElement;
  const perRow = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
  let step = steps[e.key];
  if (e.key === 'ArrowDown') step = perRow;
  if (e.key === 'ArrowUp') step = -perRow;
  const next = buttons[Math.min(buttons.length - 1, Math.max(0, idx + step))];
  if (next) next.focus();
});

// Anything the pool does not cover — a flag, a CJK character, a brand emoji.
iconCustom.addEventListener('input', e => {
  if (!iconPickerTarget) return;
  const value = clampIcon(iconCustom.value);
  // Leave the field alone while an input method is still composing in it.
  if (!e.isComposing && iconCustom.value.trim() !== value) iconCustom.value = value;
  setOptionIcon(iconPickerTarget.option, value);
  iconPickerTarget.button.textContent = value;
});

iconCustom.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    closeIconPicker();
  }
});

iconRandomBtn.addEventListener('click', () => applyPickedIcon(getUniqueIcon()));
iconClearBtn.addEventListener('click', () => applyPickedIcon(''));

document.addEventListener('pointerdown', e => {
  if (!iconPickerTarget) return;
  if (iconPicker.contains(e.target) || iconPickerTarget.button.contains(e.target)) return;
  closeIconPicker();
});

window.addEventListener('resize', () => {
  if (iconPickerTarget) positionIconPicker(iconPickerTarget.button);
});

function countActive() {
  return options.filter(o => o.active).length;
}

function wedgeAngle() {
  return Math.PI * 2 / Math.max(countActive(), 1);
}

function saveOptions() {
  wheelLanded = false;
  writeText('wheelOptions', JSON.stringify(options));
}

function updateOptionList() {
  // The rows are about to be thrown away, so the popover cannot stay anchored to one.
  closeIconPicker();
  optionList.innerHTML = '';
  const activeCount = countActive();
  options.forEach((opt, index) => {
    const li = document.createElement('li');
    li.style.background = getColor(index, options.length);

    const iconBtn = document.createElement('button');
    iconBtn.type = 'button';
    iconBtn.className = 'icon-btn';
    iconBtn.textContent = opt.icon || '';
    iconBtn.title = 'Change the icon for this option';
    iconBtn.setAttribute('aria-label', `Change the icon for "${opt.text}"`);
    iconBtn.setAttribute('aria-haspopup', 'dialog');
    iconBtn.setAttribute('aria-expanded', 'false');
    iconBtn.addEventListener('click', () => {
      // Second click on the same row closes it again.
      if (iconPickerTarget && iconPickerTarget.button === iconBtn) closeIconPicker();
      else openIconPicker(opt, iconBtn);
    });
    li.appendChild(iconBtn);

    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.value = opt.text;
    textInput.className = 'ant-input';
    textInput.setAttribute('aria-label', 'Option text');
    textInput.addEventListener('input', () => {
      opt.text = textInput.value;
      saveOptions();
      drawRouletteWheel();
      if (currentMode === 'card') initCards();
      // The reels show icons, so a name only matters there when there is no icon. Building
      // them on every keystroke was slow with a long list and cancelled a spin in progress.
      if (currentMode === 'slot' && !opt.icon) initSlot();
    });
    li.appendChild(textInput);

    const probSpan = document.createElement('span');
    const prob = opt.active && activeCount ? (100 / activeCount).toFixed(1) : '0.0';
    probSpan.textContent = ` - ${prob}%`;
    li.appendChild(probSpan);

    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = opt.active;
    toggle.title = 'Include this option in the draw';
    toggle.setAttribute('aria-label', `Include "${opt.text}" in the draw`);
    toggle.addEventListener('change', () => {
      const hadFocus = document.activeElement === toggle;
      opt.active = toggle.checked;
      sortOptions();
      arc = wedgeAngle();
      saveOptions();
      updateOptionList();
      drawRouletteWheel();
      // The row was rebuilt, and may have moved; follow it.
      if (hadFocus) focusInRow(options.indexOf(opt), 'input[type="checkbox"]');
    });
    li.appendChild(toggle);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'close-x';
    del.textContent = '✕';
    del.title = 'Remove this option';
    del.setAttribute('aria-label', `Remove "${opt.text}"`);
    del.addEventListener('click', () => {
      const hadFocus = document.activeElement === del;
      options.splice(index, 1);
      arc = wedgeAngle();
      saveOptions();
      updateOptionList();
      drawRouletteWheel();
      if (hadFocus) focusInRow(Math.min(index, options.length - 1), '.close-x');
    });
    li.appendChild(del);

    optionList.appendChild(li);
  });
  if (currentMode === 'card') {
    initCards();
  }
  if (currentMode === 'slot') {
    initSlot();
  }
  if (currentMode === 'gacha') {
    initGacha();
  }
  updateEmptyHint();
  updateStartButton();
}

// Rebuilding the list throws away the control that was just used, which dropped keyboard
// users back at the top of the page.
function focusInRow(index, selector) {
  const row = optionList.children[index];
  const target = row ? row.querySelector(selector) : newItemInput;
  target.focus({ preventScroll: true });
}

function updateEmptyHint() {
  if (!emptyHint) return;
  emptyHint.hidden = countActive() > 0;
  emptyHint.textContent = options.length
    ? 'Every option is switched off. Tick at least one to play.'
    : 'Nothing to pick from yet. Add an option below.';
}

function saveGroups() {
  writeText('wheelGroups', JSON.stringify(groups));
}

function updateGroupList() {
  groupListEl.innerHTML = '';
  groupCount.textContent = `(${groups.length})`;
  document.body.classList.toggle('has-groups', groups.length > 0);
  if (groups.length === 0) {
    groupPanel.style.display = 'none';
    return;
  }
  groupPanel.style.display = 'block';

  groups.forEach((g, idx) => {
    const li = document.createElement('li');

    const nameSpan = document.createElement('span');
    nameSpan.className = 'group-name';
    nameSpan.textContent = g.name;
    // A name too long even for two lines is clamped, so keep the whole thing on hover.
    nameSpan.title = g.name;
    li.appendChild(nameSpan);

    const count = g.options ? g.options.length : 0;
    const meta = document.createElement('div');
    meta.className = 'group-meta';
    meta.textContent = `${count} option${count === 1 ? '' : 's'}`;
    li.appendChild(meta);

    const btnGroup = document.createElement('div');
    btnGroup.className = 'group-actions';

    const loadBtn = document.createElement('button');
    loadBtn.className = 'ant-btn ant-btn-primary ant-btn-sm group-load';
    loadBtn.textContent = 'Load';
    // Every row's button said just "Load" to a screen reader.
    loadBtn.title = `Load "${g.name}"`;
    loadBtn.setAttribute('aria-label', loadBtn.title);
    loadBtn.addEventListener('click', () => loadGroup(idx));

    const shareBtn = document.createElement('button');
    shareBtn.className = 'ant-btn ant-btn-sm group-share';
    shareBtn.textContent = '🔗';
    shareBtn.title = `Share "${g.name}"`;
    shareBtn.setAttribute('aria-label', shareBtn.title);
    shareBtn.addEventListener('click', () => openShareModal(g.name, g.options));

    // Sits in the row's top-right corner rather than in the button strip, so deleting a
    // group cannot be a mis-aimed Load and the strip is all non-destructive.
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'close-x';
    delBtn.textContent = '✕';
    delBtn.title = `Delete group "${g.name}"`;
    delBtn.setAttribute('aria-label', delBtn.title);
    delBtn.addEventListener('click', () => deleteGroup(idx));

    btnGroup.appendChild(loadBtn);
    btnGroup.appendChild(shareBtn);
    li.appendChild(btnGroup);
    li.appendChild(delBtn);

    groupListEl.appendChild(li);
  });
}

// On a narrow screen the list sits above the wheel, so it starts folded; whether it was left
// open is remembered. Wide screens always show it, in CSS.
function setGroupsOpen(open) {
  groupPanel.classList.toggle('open', open);
  groupToggle.setAttribute('aria-expanded', String(open));
}

groupToggle.addEventListener('click', () => {
  const open = !groupPanel.classList.contains('open');
  setGroupsOpen(open);
  writeText('wheelGroupsOpen', open);
});
setGroupsOpen(readText('wheelGroupsOpen') === 'true');

function applyOptions(newOptions) {
  options = JSON.parse(JSON.stringify(newOptions));
  fillMissingIcons(options);
  arc = wedgeAngle();
  saveOptions();
  updateOptionList();
  drawRouletteWheel();
}

function loadGroup(idx) {
  const grp = groups[idx];
  if (!grp) return;
  applyOptions(grp.options);
}

function deleteGroup(idx) {
  const grp = groups[idx];
  if (!grp) return;
  openConfirm({
    title: 'Delete group?',
    message: `"${grp.name}" will be removed from your saved groups. This cannot be undone.`,
    confirmLabel: 'Delete',
    danger: true,
    onConfirm: () => {
      // Look the group up again: the list may have been rebuilt while the dialog was open.
      const target = groups.indexOf(grp);
      if (target < 0) return;
      groups.splice(target, 1);
      saveGroups();
      updateGroupList();
      const next = groupListEl.children[Math.min(target, groups.length - 1)];
      (next ? next.querySelector('.close-x') : saveButton).focus({ preventScroll: true });
    }
  });
}

function findGroupIndex(name) {
  const normalized = name.trim().toLowerCase();
  return groups.findIndex(g => g.name.trim().toLowerCase() === normalized);
}

// Used when loading a shared link: never silently replace a saved group that just
// happens to share its name.
function uniqueGroupName(name) {
  if (findGroupIndex(name) < 0) return name;
  let n = 2;
  while (findGroupIndex(`${name} (${n})`) >= 0) n++;
  return `${name} (${n})`;
}

function upsertGroup(name, opts) {
  const existingIdx = findGroupIndex(name);
  const groupData = { name, options: JSON.parse(JSON.stringify(opts)) };
  if (existingIdx >= 0) {
    groups[existingIdx] = groupData;
  } else {
    groups.push(groupData);
  }
  saveGroups();
  updateGroupList();
}

/* ---------- Share via link ---------- */

const SHARE_PARAM = 's';
const SHARE_LINK_WARN_LENGTH = 4000;

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code) {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function encodeShare(name, opts) {
  const payload = {
    v: 1,
    n: name || '',
    o: opts.map(o => [o.text, o.icon || '', o.active ? 1 : 0])
  };
  return toBase64Url(JSON.stringify(payload));
}

function fillMissingIcons(opts) {
  // Only options that never had an icon. An empty one means somebody picked "None", which
  // used to be undone by the next reload.
  const used = new Set(opts.map(o => o.icon).filter(Boolean));
  const pool = shuffle(ICONS.slice());
  let next = 0;
  opts.forEach(o => {
    if (typeof o.icon === 'string') return;
    // Take the next icon nobody is using; once every one is taken, any will do.
    while (next < pool.length && used.has(pool[next])) next++;
    o.icon = next < pool.length ? pool[next] : pool[getRandomInt(0, pool.length)];
    used.add(o.icon);
  });
}

function decodeShare(code) {
  let data;
  try {
    data = JSON.parse(fromBase64Url(code));
  } catch (err) {
    return null;
  }
  if (!data || !Array.isArray(data.o)) return null;
  const opts = data.o
    .filter(item => Array.isArray(item) && typeof item[0] === 'string' && item[0].trim())
    .map(item => ({
      text: String(item[0]).slice(0, 100),
      icon: typeof item[1] === 'string' ? clampIcon(item[1]) : '',
      active: item[2] !== 0
    }));
  if (!opts.length) return null;
  return { name: typeof data.n === 'string' ? data.n.slice(0, 60) : '', options: opts };
}

function buildShareUrl(name, opts) {
  const base = location.href.split('#')[0].split('?')[0];
  return `${base}#${SHARE_PARAM}=${encodeShare(name, opts)}`;
}

// select() leaves the caret at the end, which scrolls the field past the start of
// the URL; keep the readable beginning in view.
function selectShareLink() {
  // 'backward' puts the selection focus at the start, so the browser scrolls there
  // instead of to the end; the rAF reset covers browsers that ignore the direction.
  try {
    shareLinkInput.setSelectionRange(0, shareLinkInput.value.length, 'backward');
  } catch (err) {
    shareLinkInput.select();
  }
  setTimeout(() => { shareLinkInput.scrollLeft = 0; }, 0);
}

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) { /* fall through to legacy copy */ }
  try {
    shareLinkInput.focus();
    selectShareLink();
    const ok = document.execCommand('copy');
    selectShareLink();
    return ok;
  } catch (err) {
    return false;
  }
}

let copyResetTimer = null;

// Re-clicking Copy link must visibly react, so restart the animation instead of
// leaving the button in whatever state the previous click left it in.
function showCopyResult(copied) {
  clearTimeout(copyResetTimer);
  shareStatus.textContent = copied
    ? '✅ Link copied to clipboard!'
    : '⚠️ Copy failed — select the link below and copy it manually.';
  shareCopyBtn.classList.remove('is-copied');
  void shareCopyBtn.offsetWidth; // force reflow so the pop animation replays
  if (!copied) {
    shareCopyBtn.textContent = 'Copy link';
    return;
  }
  shareCopyBtn.textContent = '✅ Copied!';
  shareCopyBtn.classList.add('is-copied');
  copyResetTimer = setTimeout(() => {
    shareCopyBtn.textContent = 'Copy link';
    shareCopyBtn.classList.remove('is-copied');
  }, 1800);
}

function resetCopyButton() {
  clearTimeout(copyResetTimer);
  shareCopyBtn.textContent = 'Copy link';
  shareCopyBtn.classList.remove('is-copied');
}

async function openShareModal(name, opts) {
  resetCopyButton();
  const active = opts.filter(o => o.active);
  if (!active.length) {
    shareStatus.textContent = 'Nothing to share — enable at least one option first.';
    shareLinkInput.value = '';
    shareLinkInput.title = '';
    shareHint.textContent = '';
    shareNativeBtn.style.display = 'none';
    shareCopyBtn.disabled = true;
    openDialog(shareModal, shareClose);
    return;
  }
  const url = buildShareUrl(name, opts);
  shareLinkInput.value = url;
  shareLinkInput.title = url; // the field truncates, so expose the full link on hover
  shareHint.textContent = url.length > SHARE_LINK_WARN_LENGTH
    ? 'This link is long — some chat apps may cut it off. Consider sharing fewer options.'
    : 'Anyone who opens this link gets the same options.';
  shareNativeBtn.style.display = navigator.share ? '' : 'none';
  shareCopyBtn.disabled = false;
  // Clear first: without this the previous "copied" message stays on screen
  // while the clipboard write is still pending.
  shareStatus.textContent = 'Copying link…';
  // The link field selects itself on focus, so a keyboard user can Ctrl+C straight away.
  openDialog(shareModal, shareLinkInput);
  showCopyResult(await copyToClipboard(url));
}

function closeShareModal() {
  closeDialog(shareModal);
}

let pendingShare = null;

function readShareCode(url) {
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
  return hashParams.get(SHARE_PARAM) || new URLSearchParams(url.search).get(SHARE_PARAM);
}

function clearShareCode() {
  try {
    const url = new URL(location.href);
    url.hash = '';
    url.searchParams.delete(SHARE_PARAM);
    history.replaceState(null, '', url.toString());
  } catch (err) {
    location.hash = '';
  }
}

function closeShareLoadModal() {
  closeDialog(shareLoadModal);
  pendingShare = null;
}

function handleSharedLink() {
  const code = readShareCode(location);
  if (!code) return;
  const data = decodeShare(code);
  clearShareCode();
  if (data) offerShared(data);
}

// The code in a share link somebody pasted, or null for any other text, including links to
// other sites, which are fine as options.
function pastedShareCode(text) {
  try {
    const url = new URL(text);
    return url.origin === location.origin ? readShareCode(url) : null;
  } catch (err) {
    return null;
  }
}

function offerShared(data) {
  pendingShare = data;

  shareLoadInfo.textContent = '';
  const nameEl = document.createElement('strong');
  nameEl.textContent = data.name || 'Shared options';
  shareLoadInfo.appendChild(nameEl);

  const countEl = document.createElement('div');
  countEl.textContent = `${data.options.length} option${data.options.length > 1 ? 's' : ''}`;
  shareLoadInfo.appendChild(countEl);

  const previewEl = document.createElement('div');
  previewEl.className = 'share-preview';
  previewEl.textContent = data.options.map(o => `${o.icon} ${o.text}`.trim()).join('、');
  shareLoadInfo.appendChild(previewEl);

  openDialog(shareLoadModal, shareLoadCancel);
}

// Option text can arrive from a shared link, so always render it as text, never as HTML.
function renderCardFace(el, opt) {
  el.textContent = '';
  const iconEl = document.createElement('div');
  iconEl.className = 'card-icon';
  iconEl.textContent = opt.icon || '';
  const textEl = document.createElement('div');
  textEl.className = 'card-text';
  textEl.textContent = opt.text;
  el.appendChild(iconEl);
  el.appendChild(textEl);
}

function showModal(option) {
  modalContent.textContent = '';
  const iconEl = document.createElement('span');
  iconEl.className = 'icon';
  iconEl.textContent = option.icon || '';
  modalContent.appendChild(iconEl);
  modalContent.appendChild(document.createTextNode(option.text));
  // Nothing said the result card was dismissable, so people sat waiting for it to go.
  const hintEl = document.createElement('div');
  hintEl.className = 'modal-hint';
  hintEl.textContent = 'Tap anywhere to close';
  modalContent.appendChild(hintEl);
  // Same colour as the option's wedge and row, including when some options are off.
  modalContent.style.background = optionColor(option);
  openDialog(modalOverlay, modalOverlay);
  startFireworks();
  if (!muted) {
    popupSound.currentTime = 0;
    // Rejected when the browser blocks sound; the result is on screen regardless.
    popupSound.play().catch(() => {});
  }
}

function closeWinnerModal() {
  closeDialog(modalOverlay);
  if (currentMode === 'card') {
    const fromCard = cardContainer.contains(document.activeElement);
    initCards();
    if (fromCard && cardContainer.firstElementChild) {
      cardContainer.firstElementChild.focus({ preventScroll: true });
    }
  }
  if (currentMode === 'gacha') closeGacha();
  // Slot mode does not reset on close, keeps the winner visible
}

modalOverlay.addEventListener('click', closeWinnerModal);

// Canvas has no text wrapping, so a long option used to run straight across its
// neighbours and off the wheel. Shrink the font first, then clip with an ellipsis.
function fitWheelText(text, maxWidth, baseFont) {
  const sizeMatch = baseFont.match(/(\d+(?:\.\d+)?)px/);
  const baseSize = sizeMatch ? parseFloat(sizeMatch[1]) : 16;
  // Below ~11px the label is unreadable anyway, so clip instead of shrinking further.
  const minSize = 11;
  let size = baseSize;
  let font = baseFont;
  ctx.font = font;
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    font = baseFont.replace(/\d+(?:\.\d+)?px/, `${size}px`);
    ctx.font = font;
  }
  if (ctx.measureText(text).width <= maxWidth) return { text, font };
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return { text: `${clipped}…`, font };
}

// Radius of the painted wheel as a share of the canvas; clicks use the same figure.
const WHEEL_RADIUS = 0.45;

const CUTE_INK = '#5a3d4d';
const CUTE_FONT = '"Fredoka", "Huninn", "PingFang TC", "Microsoft JhengHei", sans-serif';
const CUTE_COLORS = ['#ffb3c6', '#ffcf9f', '#fbe58b', '#b5e8b9', '#9fe0dc', '#a9d6fb', '#cbbcf6'];

// A candy rim with studs, and a cat in the hub that watches the wheel go round.
function drawCuteTrim(center, outer, inner) {
  const rim = outer * 0.075;
  const ring = (radius, width, color) => {
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ctx.save();
  ring(outer, rim + 5, CUTE_INK);
  ring(outer, rim, '#ff9db8');
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 20; i++) {
    const a = startAngle + i * Math.PI / 10;
    ctx.beginPath();
    ctx.arc(center + Math.cos(a) * outer, center + Math.sin(a) * outer, rim * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Everything below is in units of the hub's radius.
  ctx.translate(center, center);
  ctx.scale(inner, inner);
  ctx.lineWidth = 0.07;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = CUTE_INK;
  const line = (...points) => {
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
  };
  const curve = (x, y, radius, from, to) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, from * Math.PI, to * Math.PI);
    ctx.stroke();
  };
  const dot = (x, y, rx, ry, color) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  [-1, 1].forEach(side => {
    ctx.beginPath();
    ctx.moveTo(side * 0.92, -0.35);
    ctx.lineTo(side * 0.82, -1.22);
    ctx.lineTo(side * 0.22, -0.92);
    ctx.fillStyle = '#ffb3c6';
    ctx.fill();
    ctx.stroke();
  });
  dot(0, 0, 1, 1, '#fffaf3');
  curve(0, 0, 1, 0, 2);
  [-1, 1].forEach(side => {
    dot(side * 0.58, 0.24, 0.17, 0.11, '#ffb3c6');
    line([side * 0.8, 0.08], [side * 1.12, 0.02]);
    line([side * 0.8, 0.24], [side * 1.12, 0.28]);
  });
  dot(0, 0.12, 0.08, 0.06, CUTE_INK);

  if (wheelSpinning) {
    // Eyes follow the wheel, mouth open.
    [-1, 1].forEach(side => {
      dot(side * 0.36, -0.12, 0.2, 0.2, '#fff');
      curve(side * 0.36, -0.12, 0.2, 0, 2);
      dot(side * 0.36 + Math.cos(startAngle) * 0.09, -0.12 + Math.sin(startAngle) * 0.09, 0.09, 0.09, CUTE_INK);
    });
    dot(0, 0.42, 0.11, 0.14, CUTE_INK);
  } else if (countActive() === 0) {
    [-1, 1].forEach(side => curve(side * 0.36, -0.14, 0.14, 0.1, 0.9));
    line([-0.1, 0.38], [0.1, 0.38]);
  } else if (wheelLanded) {
    [-1, 1].forEach(side => curve(side * 0.36, -0.04, 0.15, 1.1, 1.9));
    ctx.beginPath();
    ctx.arc(0, 0.28, 0.24, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#ff7a9c';
    ctx.fill();
    ctx.stroke();
  } else {
    [-1, 1].forEach(side => {
      dot(side * 0.36, -0.1, 0.1, 0.14, CUTE_INK);
      dot(side * 0.36 + 0.03, -0.15, 0.035, 0.045, '#fff');
      curve(side * 0.11, 0.24, 0.11, 0, 1);
    });
  }
  ctx.restore();
}

// While the wheel turns, only its angle changes, yet every frame used to blur every shadow
// and lay out every label again: 60ms a frame in Casino without a GPU, once the canvas was
// drawn at device resolution. A spin paints the wheel once and turns that picture instead.
let spinLayers = null;

function drawRouletteWheel() {
  // Whatever changed (theme, options, size, a font arriving), a running spin repaints.
  spinLayers = null;
  paintWheel(true, true);
}

function copyCanvas() {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext('2d').drawImage(canvas, 0, 0);
  return copy;
}

function drawSpinFrame() {
  // The cat's eyes move, and it has no shadows to pay for, so Cute draws its hub live.
  const liveHub = currentTheme === 'cute';
  if (!spinLayers) {
    paintWheel(true, false);
    const face = copyCanvas();
    let hub = null;
    if (!liveHub) {
      paintWheel(false, true);
      hub = copyCanvas();
    }
    spinLayers = { face, hub, angle: startAngle };
  }
  const middle = canvas.width / 2;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = 'transparent';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.translate(middle, middle);
  ctx.rotate(startAngle - spinLayers.angle);
  ctx.drawImage(spinLayers.face, -middle, -middle);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (spinLayers.hub) ctx.drawImage(spinLayers.hub, 0, 0);
  ctx.restore();
  if (liveHub) paintWheel(false, true, false);
}

// The face turns (wedges and labels); the rim and the hub on top of it stay put.
function paintWheel(face, hub, clear = true) {
  const active = options.filter(o => o.active);
  const size = wheelSize;
  const center = size / 2;
  const outsideRadius = size * WHEEL_RADIUS;
  const chord = radius => 2 * radius * Math.sin(Math.min(arc, Math.PI) / 2);
  // With many options the wedges get too narrow for a label across them: thirty options
  // left one character each. Past that point labels run outwards along the wedge instead.
  const outward = active.length > 10;
  const iconRadius = size * (outward ? 0.37 : 0.35);
  const textRadius = size * (outward ? 0.225 : 0.28);
  const iconSize = Math.max(Math.min(32, size * 0.075, chord(iconRadius) * 0.8), 9);
  const insideRadius = size * 0.1;
  // Labels run tangentially at textRadius, so their room is the wedge chord there,
  // capped by how much of the wheel is left at that distance from the centre.
  const wedgeSpan = chord(textRadius);
  const wheelSpan = 2 * Math.sqrt(Math.max(outsideRadius ** 2 - textRadius ** 2, 0));
  const textMaxWidth = outward
    ? size * 0.2
    : Math.max(Math.min(wedgeSpan, wheelSpan) * 0.85, 24);

  ctx.setTransform(wheelRatio, 0, 0, wheelRatio, 0, 0);
  if (clear) ctx.clearRect(0, 0, size, size);
  // Shadows ignore the transform above, so scale those by hand.
  const blur = px => px * wheelRatio;

  // Theme-specific settings
  let strokeColor, strokeWidth, shadowColor, shadowBlur, fontIcon, textColor;
  let fontMain = wheelFont();

  if (currentTheme === 'cute') {
    strokeColor = '#fff';
    strokeWidth = 3;
    fontIcon = `32px ${CUTE_FONT}`;
    textColor = CUTE_INK;
    ctx.shadowColor = 'transparent';
  } else if (currentTheme === 'cyberpunk') {
    strokeColor = '#00f3ff';
    strokeWidth = 2;
    shadowColor = '#00f3ff';
    shadowBlur = 15;
    fontIcon = '32px "Orbitron", sans-serif';
    textColor = '#e0e0e0';
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = blur(shadowBlur);
  } else if (currentTheme === 'casino') {
    strokeColor = '#d4af37';
    strokeWidth = 2;
    shadowColor = 'rgba(0,0,0,0.5)';
    shadowBlur = 10;
    fontIcon = '32px "Playfair Display", serif';
    textColor = '#fff';
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = blur(shadowBlur);
  } else { // Glass
    strokeColor = 'rgba(255, 255, 255, 0.8)';
    strokeWidth = 4;
    shadowColor = 'rgba(0,0,0,0.1)';
    shadowBlur = 5;
    fontIcon = '32px "Inter", sans-serif';
    textColor = '#2d3748';
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = blur(shadowBlur);
  }

  fontIcon = fontIcon.replace('32px', `${iconSize}px`);
  if (outward) {
    // As tall as the wedge allows where the label starts, near the hub.
    const height = Math.max(Math.min(16, chord(size * 0.17) * 0.8), 8);
    fontMain = fontMain.replace('16px', `${height}px`);
  }

  for (let i = 0; face && i < active.length; i++) {
    const angle = startAngle + i * arc;
    ctx.fillStyle = optionColor(active[i]);

    ctx.beginPath();
    ctx.arc(center, center, outsideRadius, angle, angle + arc, false);
    ctx.arc(center, center, insideRadius, angle + arc, angle, true);
    ctx.fill();

    // Gradient overlay for Casino
    if (currentTheme === 'casino') {
      const grd = ctx.createRadialGradient(center, center, insideRadius, center, center, outsideRadius);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, 'rgba(0,0,0,0.4)');
      ctx.fillStyle = grd;
      ctx.fill();
    }

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();

    ctx.save();

    // Text & Icon
    if (currentTheme === 'cyberpunk') {
      ctx.shadowColor = '#ff00ff';
      ctx.shadowBlur = blur(5);
      ctx.fillStyle = '#fff';
    } else if (currentTheme === 'casino') {
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = blur(4);
      ctx.fillStyle = textColor;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = textColor;
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Icon
    ctx.font = fontIcon;
    ctx.translate(center + Math.cos(angle + arc / 2) * iconRadius,
      center + Math.sin(angle + arc / 2) * iconRadius);
    ctx.rotate(angle + arc / 2 + Math.PI / 2);
    ctx.fillText(active[i].icon || '', 0, 0);
    ctx.restore();

    ctx.save();
    // Text
    if (currentTheme === 'cyberpunk') {
      ctx.fillStyle = '#e0e0e0';
    } else {
      ctx.fillStyle = textColor;
    }
    const label = fitWheelText(active[i].text, textMaxWidth, fontMain);
    ctx.font = label.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(center + Math.cos(angle + arc / 2) * textRadius,
      center + Math.sin(angle + arc / 2) * textRadius);
    ctx.rotate(angle + arc / 2 + (outward ? 0 : Math.PI / 2));
    ctx.fillText(label.text, 0, 0);
    ctx.restore();
  }

  if (!hub) return;

  if (currentTheme === 'cute') {
    drawCuteTrim(center, outsideRadius, insideRadius);
    return;
  }

  // Outer Ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(center, center, outsideRadius, 0, Math.PI * 2);
  ctx.strokeStyle = strokeColor;

  if (currentTheme === 'cyberpunk') {
    ctx.lineWidth = 5;
    ctx.shadowColor = '#00f3ff';
    ctx.shadowBlur = blur(20);
  } else if (currentTheme === 'casino') {
    ctx.lineWidth = 10;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = blur(15);
  } else {
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  }
  ctx.stroke();

  // Inner Hub
  ctx.beginPath();
  ctx.arc(center, center, insideRadius, 0, Math.PI * 2);

  if (currentTheme === 'cyberpunk') {
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.strokeStyle = '#ff00ff';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (currentTheme === 'casino') {
    const hubGrad = ctx.createRadialGradient(center, center, 0, center, center, insideRadius);
    hubGrad.addColorStop(0, '#bf953f');
    hubGrad.addColorStop(1, '#aa771c');
    ctx.fillStyle = hubGrad;
    ctx.fill();
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Glass Hub Icon
    ctx.fillStyle = '#4a5568';
    ctx.font = '24px "Inter"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', center, center);
  }
  ctx.restore();
}

function optionColor(option) {
  return getColor(Math.max(options.indexOf(option), 0), options.length);
}

// Cycle a palette round the wheel without the last wedge matching the first one beside it.
function cycleColor(colors, index, total) {
  const last = total > 1 && index === total - 1;
  return colors[(last && index % colors.length === 0 ? 2 : index) % colors.length];
}

function getColor(index, total) {
  if (currentTheme === 'cute') return cycleColor(CUTE_COLORS, index, total);
  if (currentTheme === 'cyberpunk') {
    const colors = [
      'rgba(0, 243, 255, 0.4)', // Cyan
      'rgba(255, 0, 255, 0.4)', // Magenta
      'rgba(252, 238, 10, 0.4)', // Yellow
      'rgba(118, 75, 162, 0.4)'  // Purple
    ];
    return cycleColor(colors, index, total);
  } else if (currentTheme === 'casino') {
    return `hsl(${index * 360 / total}, 85%, 45%)`;
  } else {
    return `hsl(${index * 360 / total}, 85%, 85%)`;
  }
}

let wheelSpinning = false;
let wheelLanded = false; // stopped on a result, until the next spin or edit
let wheelFrame = 0;

function spin(e) {
  if (countActive() === 0) return;
  // A second click used to start a second animation loop, so two winners popped up.
  if (wheelSpinning) return;
  if (e) {
    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) > rect.width * WHEEL_RADIUS) return;
  }
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  wheelSpinning = true;
  wheelLanded = false;
  updateStartButton();
  startSpinSound();

  // Draw where the wheel comes to rest first, evenly over the whole circle, then animate
  // to it. It used to draw a speed and a duration instead and stop wherever that led; from
  // the same start angle that favoured some wedges, so the first spin after opening the
  // page came out 53/47 for two options and 36/33/31 for three.
  const turn = Math.PI * 2;
  const from = startAngle % turn;
  const rest = cryptoRandom() * turn;
  const calm = calmMotion.matches;
  const travel = (calm ? 0 : getRandomInt(2, 4) * turn) + ((rest - from + turn) % turn);
  const duration = calm ? 1000 : getRandomFloat(4000, 7000);
  const startedAt = performance.now();

  const step = () => {
    const progress = Math.min((performance.now() - startedAt) / duration, 1);
    startAngle = from + travel * (1 - (1 - progress) ** 3);
    drawSpinFrame();
    playTickIfNeeded();
    if (progress < 1) wheelFrame = requestAnimationFrame(step);
    else finishSpin();
  };
  wheelFrame = requestAnimationFrame(step);
}

function finishSpin() {
  wheelSpinning = false;
  wheelLanded = true;
  updateStartButton();
  drawRouletteWheel();
  stopSpinSound();
  const active = options.filter(o => o.active);
  if (active.length) showModal(active[pointedIndex()]);
}

function cancelSpin() {
  cancelAnimationFrame(wheelFrame);
  wheelSpinning = false;
}

// Which active option the arrow is over. Canvas angles start at three o'clock and run
// clockwise, which puts the arrow at 270 degrees.
function pointedIndex() {
  const turn = Math.PI * 2;
  const offset = (Math.PI * 1.5 - (startAngle % turn) + turn) % turn;
  return Math.floor(offset / arc) % countActive();
}

function startSpinSound() {
  lastTickIndex = -1;
}

function stopSpinSound() {
  lastTickIndex = -1;
}

function playTick() {
  if (muted) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(1000, audioCtx.currentTime);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.05);
}

function playTickIfNeeded() {
  if (countActive() === 0) return;
  const index = pointedIndex();
  if (index !== lastTickIndex) {
    playTick();
    lastTickIndex = index;
  }
}

function startFireworks() {
  if (calmMotion.matches) return;
  const canvas = document.createElement('canvas');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.style.position = 'fixed';
  canvas.style.left = 0;
  canvas.style.top = 0;
  canvas.style.pointerEvents = 'none';
  canvas.id = 'fireworks';
  document.body.appendChild(canvas);
  const fctx = canvas.getContext('2d');
  const confetti = currentTheme === 'cute';
  const particles = [];
  function burst(x, y) {
    for (let i = 0; i < 20; i++) {
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(i / 20 * Math.PI * 2) * (getRandomFloat(2, 5)),
        vy: Math.sin(i / 20 * Math.PI * 2) * (getRandomFloat(2, 5)),
        alpha: 1,
        color: `hsl(${getRandomFloat(0, 360)},70%,60%)`
      });
    }
  }
  for (let i = 0; confetti && i < 140; i++) {
    particles.push({
      x: getRandomFloat(0, canvas.width),
      y: getRandomFloat(-canvas.height * 0.6, 0),
      vx: getRandomFloat(-1, 1),
      vy: getRandomFloat(3, 6),
      alpha: getRandomFloat(1.6, 2),
      angle: getRandomFloat(0, Math.PI),
      spin: getRandomFloat(-0.15, 0.15),
      color: CUTE_COLORS[i % CUTE_COLORS.length]
    });
  }
  for (let b = 0; !confetti && b < 3; b++) {
    burst(getRandomFloat(0, canvas.width), getRandomFloat(0, canvas.height / 2));
  }
  let frame = 0;
  function animate() {
    fctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.alpha -= 0.01;
    });
    particles.filter(p => p.alpha > 0).forEach(p => {
      fctx.globalAlpha = Math.min(p.alpha, 1);
      fctx.fillStyle = p.color;
      if (confetti) {
        p.angle += p.spin;
        fctx.save();
        fctx.translate(p.x, p.y);
        fctx.rotate(p.angle);
        fctx.fillRect(-5, -8, 10, 16);
        fctx.restore();
        return;
      }
      fctx.beginPath();
      fctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      fctx.fill();
    });
    fctx.globalAlpha = 1;
    frame++;
    if (frame < 200) {
      requestAnimationFrame(animate);
    } else {
      document.body.removeChild(canvas);
    }
  }
  animate();
}

let drawPhase = 'front';
// Bumped whenever the cards are dealt again or left behind. Flip and shuffle timers from an
// earlier deal used to run on, which could mark face-up, unshuffled cards as ready to pick.
let cardDeal = 0;

function setDrawPhase(phase) {
  drawPhase = phase;
  updateStartButton();
}

function initCards() {
  cardDeal++;
  cardContainer.innerHTML = '';
  const active = options.filter(o => o.active);
  shuffle(active).forEach((opt) => {
    const card = document.createElement('div');
    card.className = 'card';
    const inner = document.createElement('div');
    inner.className = 'card-inner';
    const front = document.createElement('div');
    front.className = 'card-face front';
    renderCardFace(front, opt);
    front.style.setProperty('--bg', optionColor(opt));
    const back = document.createElement('div');
    back.className = 'card-face back';
    back.textContent = '💖';
    inner.appendChild(front);
    inner.appendChild(back);
    card.appendChild(inner);
    cardContainer.appendChild(card);
    card.addEventListener('click', handleCardClick);
    // Cards are plain divs, so give them a keyboard path too.
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', 'Draw a card');
    card.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      handleCardClick(e);
    });
  });
  setDrawPhase('front');
}

function flipAllToBack() {
  const deal = cardDeal;
  const cards = cardContainer.querySelectorAll('.card');
  cards.forEach((c, i) => {
    setTimeout(() => { if (deal !== cardDeal) return; c.classList.add('flipped'); playFlipSound(); }, i * 150);
  });
  setDrawPhase('animating');
  const totalTime = cards.length * 150 + 600;
  setTimeout(() => {
    if (deal === cardDeal) shuffleCards(() => setDrawPhase('back'));
  }, totalTime);
}

function shuffleCards(done) {
  const deal = cardDeal;
  const cards = Array.from(cardContainer.querySelectorAll('.card'));
  const rects = cards.map(c => c.getBoundingClientRect());
  const order = shuffle(rects.map((_, i) => i));
  cards.forEach((card, i) => {
    const dx = rects[order[i]].left - rects[i].left;
    const dy = rects[order[i]].top - rects[i].top;
    card.style.transition = 'transform 0.6s';
    card.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  setTimeout(() => {
    if (deal !== cardDeal) return;
    const focused = document.activeElement;
    order.forEach(idx => cardContainer.appendChild(cards[idx]));
    // Moving an element drops its focus.
    if (cards.includes(focused)) focused.focus({ preventScroll: true });
    cards.forEach(card => {
      card.style.transition = '';
      card.style.transform = '';
    });
    if (done) done();
  }, 600);
}

function revealCard(card) {
  const active = options.filter(o => o.active);
  if (active.length === 0) return;
  const result = active[getRandomInt(0, active.length)];
  const front = card.querySelector('.front');
  renderCardFace(front, result);
  front.style.setProperty('--bg', optionColor(result));
  card.classList.remove('flipped');
  playFlipSound();
  showModal(result);
}

function handleCardClick(e) {
  const card = e.currentTarget;
  if (drawPhase !== 'front' && drawPhase !== 'back') return;
  if (drawPhase === 'front') {
    flipAllToBack();
  } else if (drawPhase === 'back') {
    revealCard(card);
  }
}

/* ---------- Start button ---------- */

// Nothing used to say the wheel, the cards or the lever were there to be clicked. They all
// still are; this is the same action with a label on it.
function updateStartButton() {
  let label = wheelSpinning ? 'Spinning…' : 'Spin';
  let busy = wheelSpinning;
  if (currentMode === 'card') {
    label = { front: 'Shuffle', animating: 'Shuffling…', back: 'Pick one for me' }[drawPhase];
    busy = drawPhase === 'animating';
  } else if (currentMode === 'slot') {
    label = slotSpinning ? 'Spinning…' : 'Pull the lever';
    busy = slotSpinning;
  } else if (currentMode === 'gacha') {
    label = { idle: 'Turn the knob', turning: 'Turning…', dropped: 'Open it', opening: 'Opening…' }[gachaPhase];
    busy = gachaPhase === 'turning' || gachaPhase === 'opening';
  }
  startButton.textContent = label;
  // aria-disabled rather than disabled, which would drop keyboard focus on every spin.
  startButton.setAttribute('aria-disabled', String(busy || countActive() === 0));
}

startButton.addEventListener('click', () => {
  if (startButton.getAttribute('aria-disabled') === 'true') return;
  if (currentMode === 'wheel') spin();
  if (currentMode === 'slot') pullLever();
  if (currentMode === 'gacha') {
    if (gachaPhase === 'dropped') openGacha();
    else turnGacha();
  }
  if (currentMode === 'card') {
    const cards = cardContainer.children;
    if (drawPhase === 'front') flipAllToBack();
    else revealCard(cards[getRandomInt(0, cards.length)]);
  }
});

canvas.addEventListener('click', spin);
// The wheel was mouse-only; it is focusable now, so let Enter/Space spin it.
canvas.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  spin();
});

// Slot Machine Logic
//
// All three reels have to agree on the single winner, but they used to share one
// identical transform, so they read as one block sliding behind three windows.
// Each reel now starts on its own symbol and travels its own distance for its own
// duration — independent-looking reels that still stop on the same result.
const REEL_IDS = ['reel1', 'reel2', 'reel3'];
const REEL_TARGET_REPEAT = [4, 6, 8];
const REEL_DURATION = [2.2, 2.9, 3.6];
const REEL_SETTLE_MS = 180;
// Two spare repeats so the overshoot never runs past the end of the strip.
const REEL_STRIP_REPEATS = Math.max(...REEL_TARGET_REPEAT) + 2;

// Scroll in calc() units: --reel-item-h is 150px on desktop but a vw value on
// phones, and the strip must not care which.
function reelTransform(itemIndex) {
  return `translateY(calc(var(--reel-item-h) * ${-itemIndex}))`;
}

let slotSpinning = false;
let slotSpinId = 0;

// Rebuilding the reels, or leaving them, invalidates any spin in flight.
function cancelSlot() {
  slotSpinId++;
  slotSpinning = false;
  setLeverBusy(false);
}

function initSlot() {
  const active = options.filter(o => o.active);
  cancelSlot(); // the reels are about to be rebuilt

  REEL_IDS.forEach((id, reelIdx) => {
    const reel = document.getElementById(id);
    reel.innerHTML = '';
    if (!active.length) return;
    const strip = document.createElement('div');
    strip.className = 'reel-strip';

    for (let i = 0; i < REEL_STRIP_REPEATS; i++) {
      active.forEach(opt => {
        const item = document.createElement('div');
        item.className = 'reel-item';

        // Create content container for styling
        const content = document.createElement('div');
        content.className = 'reel-item-content';
        content.textContent = opt.icon || Array.from(opt.text.trim())[0] || '';
        content.style.background = optionColor(opt);

        item.appendChild(content);
        strip.appendChild(item);
      });
    }
    reel.appendChild(strip);
    // Park each reel on a different symbol at rest.
    strip.style.transition = 'none';
    strip.style.transform = reelTransform(reelIdx % active.length);
  });
}

function playWinSound() {
  if (muted) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(440, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.2);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.5);
}

function setLeverBusy(busy) {
  slotLever.setAttribute('aria-disabled', busy ? 'true' : 'false');
  updateStartButton();
}

function spinSlot() {
  const active = options.filter(o => o.active);
  // Re-pulling the lever mid-spin used to queue a second winner popup.
  if (active.length === 0 || slotSpinning || currentMode !== 'slot') return;

  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  slotSpinning = true;
  // Pulls are ignored until the reels settle; say so instead of just not responding.
  setLeverBusy(true);
  const spinId = ++slotSpinId;
  startSpinSound();

  // One winner, three reels that all have to show it.
  const winnerIndex = getRandomInt(0, active.length);
  const winner = active[winnerIndex];
  const pace = calmMotion.matches ? 0.2 : 1;

  REEL_IDS.forEach((id, reelIdx) => {
    const reel = document.getElementById(id);
    const strip = reel.querySelector('.reel-strip');
    if (!strip) return;

    // A different starting symbol per reel means a different travel distance, so the
    // reels are visibly out of step on the way down.
    const start = active.length > 1 ? getRandomInt(0, active.length) : 0;
    strip.style.transition = 'none';
    strip.style.transform = reelTransform(start);
    void strip.offsetWidth; // force reflow so the jump back is not animated

    const target = (REEL_TARGET_REPEAT[reelIdx] * active.length) + winnerIndex;
    const duration = REEL_DURATION[reelIdx] * pace;
    // Stop a fraction of a symbol past the winner, then snap back: that little
    // bounce is what makes a mechanical reel feel like it has weight.
    strip.style.transition = `transform ${duration}s cubic-bezier(0.12, 0.72, 0.16, 1)`;
    strip.style.transform = reelTransform(target + 0.12);

    setTimeout(() => {
      if (spinId !== slotSpinId) return;
      strip.style.transition = `transform ${REEL_SETTLE_MS}ms ease-out`;
      strip.style.transform = reelTransform(target);
      playTick(); // each reel gets its own audible stop
    }, duration * 1000);
  });

  // Announce the winner once the slowest reel has settled.
  const total = (Math.max(...REEL_DURATION) * pace * 1000) + REEL_SETTLE_MS + 120;
  setTimeout(() => {
    if (spinId !== slotSpinId) return; // options changed mid-spin
    slotSpinning = false;
    setLeverBusy(false);
    stopSpinSound();
    playWinSound();
    showModal(winner);
  }, total);
}

// Keyed to the lever-pull keyframes in index.html: the arm bottoms out at 24% of 850ms,
// and the spring back home is finished by the end of the run.
const LEVER_BOTTOM_MS = 205;
const LEVER_PULL_MS = 900;

const slotLever = document.getElementById('slotLever');

function pullLever() {
  if (slotSpinning || slotLever.classList.contains('pulled')) return;

  slotLever.classList.add('pulled');

  // The reels take off as the handle bottoms out, so the pull looks like it drives them.
  setTimeout(spinSlot, LEVER_BOTTOM_MS);
  setTimeout(() => slotLever.classList.remove('pulled'), LEVER_PULL_MS);
}

slotLever.addEventListener('click', pullLever);
// The lever is a div, so it needed its own keyboard handling.
slotLever.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  pullLever();
});

// Menu Navigation
const MODE_TITLES = { wheel: 'Lucky Wheel', card: 'Lucky Draw', slot: 'Lucky Slot', gacha: 'Lucky Gacha' };

const MODE_BUTTONS = { wheel: menuWheel, card: menuCard, slot: menuSlot, gacha: menuGacha };

function setMode(mode) {
  if (mode !== currentMode) {
    // Whatever was mid-draw belongs to the mode being left; its result used to pop up
    // over the next one.
    cancelSpin();
    cancelSlot();
    gachaRun++;
    cardDeal++;
  }
  currentMode = mode;
  document.body.dataset.mode = mode;
  writeText('wheelMode', mode);
  title.textContent = MODE_TITLES[mode];
  wheelContainer.style.display = mode === 'wheel' ? 'block' : 'none';
  cardContainer.style.display = mode === 'card' ? 'grid' : 'none';
  slotContainer.style.display = mode === 'slot' ? 'flex' : 'none';
  gachaContainer.style.display = mode === 'gacha' ? 'block' : 'none';
  // The wheel has only just become measurable, and the window may have been resized while
  // another mode was showing.
  if (mode === 'wheel') resizeCanvas();
  if (mode === 'card') initCards();
  if (mode === 'slot') initSlot();
  if (mode === 'gacha') initGacha();
  Object.entries(MODE_BUTTONS).forEach(([name, button]) => {
    button.setAttribute('aria-pressed', String(name === mode));
  });
  updateStartButton();
}

menuWheel.addEventListener('click', () => setMode('wheel'));
menuCard.addEventListener('click', () => setMode('card'));
menuSlot.addEventListener('click', () => setMode('slot'));
menuGacha.addEventListener('click', () => setMode('gacha'));

newItemInput.addEventListener('input', () => clearFieldError(newItemInput, addError));

addForm.addEventListener('submit', function (e) {
  e.preventDefault();
  const value = newItemInput.value.trim();
  if (!value) {
    showFieldError(newItemInput, addError, 'Type something to add as an option.');
    return;
  }
  // On an iPhone the installed app and Safari keep separate data, and links only ever open
  // in Safari, so pasting one here is the way to bring options into the app.
  const code = pastedShareCode(value);
  const shared = code && decodeShare(code);
  if (code && !shared) {
    showFieldError(newItemInput, addError, 'This share link is damaged or incomplete.');
    return;
  }
  clearFieldError(newItemInput, addError);
  if (shared) {
    newItemInput.value = '';
    offerShared(shared);
    return;
  }
  options.push({ text: value, active: true, icon: getUniqueIcon() });
  arc = wedgeAngle();
  saveOptions();
  updateOptionList();
  drawRouletteWheel();
  newItemInput.value = '';
});

function resetOptions() {
  const defaults = shuffle(normalizeOptions(DEFAULT_OPTIONS));
  assignUniqueIcons(defaults);
  applyOptions(defaults);
}

// One stray click used to wipe the whole list with no undo.
resetButton.addEventListener('click', function () {
  openConfirm({
    title: 'Reset options?',
    message: `This throws away your current ${options.length} option${options.length === 1 ? '' : 's'} and restores the three defaults. Saved groups are not affected.`,
    confirmLabel: 'Reset',
    danger: true,
    onConfirm: resetOptions
  });
});

muteButton.addEventListener('click', function () {
  muted = !muted;
  muteButton.textContent = muted ? '🔇' : '🔊';
  writeText('wheelMuted', muted);
});

saveButton.addEventListener('click', openGroupNameModal);

groupNameCancel.addEventListener('click', closeGroupNameModal);
groupNameInput.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    groupNameOk.click();
  }
});
groupNameModal.addEventListener('click', function (e) {
  if (e.target === groupNameModal || e.target.classList.contains('ant-modal-mask')) {
    closeGroupNameModal();
  }
});

function commitGroupSave(name) {
  upsertGroup(name, options);
  openSaveConfirm();
}

groupNameInput.addEventListener('input', () => clearFieldError(groupNameInput, groupNameError));

groupNameOk.addEventListener('click', function () {
  const name = groupNameInput.value.trim();
  // A blank name used to close the dialog and quietly save nothing.
  if (!name) {
    showFieldError(groupNameInput, groupNameError, 'Give the group a name to save it.');
    return;
  }
  closeGroupNameModal();
  // Saving over an existing group used to happen silently.
  const existing = findGroupIndex(name);
  if (existing >= 0) {
    openConfirm({
      title: 'Overwrite group?',
      message: `A group called "${groups[existing].name}" already exists. Saving replaces its ${groups[existing].options.length} saved option${groups[existing].options.length === 1 ? '' : 's'}.`,
      confirmLabel: 'Overwrite',
      danger: true,
      onConfirm: () => commitGroupSave(name)
    });
    return;
  }
  commitGroupSave(name);
});

shareButton.addEventListener('click', () => openShareModal('', options));
shareCopyBtn.addEventListener('click', async () => {
  if (!shareLinkInput.value) return;
  showCopyResult(await copyToClipboard(shareLinkInput.value));
});
// Readonly fields do not select on click by default; make grabbing the link easy.
shareLinkInput.addEventListener('focus', selectShareLink);
shareLinkInput.addEventListener('click', selectShareLink);
shareNativeBtn.addEventListener('click', async () => {
  if (!shareLinkInput.value) return;
  try {
    await navigator.share({ title: 'Lucky Wheel', text: 'Spin these options with me!', url: shareLinkInput.value });
  } catch (err) { /* user cancelled the share sheet */ }
});
shareClose.addEventListener('click', closeShareModal);
shareModal.addEventListener('click', function (e) {
  if (e.target === shareModal || e.target.classList.contains('ant-modal-mask')) {
    closeShareModal();
  }
});

shareLoadCancel.addEventListener('click', closeShareLoadModal);
shareLoadModal.addEventListener('click', function (e) {
  if (e.target === shareLoadModal || e.target.classList.contains('ant-modal-mask')) {
    closeShareLoadModal();
  }
});
shareLoadOk.addEventListener('click', function () {
  if (!pendingShare) {
    closeShareLoadModal();
    return;
  }
  const shared = pendingShare;
  applyOptions(shared.options);
  if (shared.name) {
    // Don't clobber a group of the recipient's that happens to share the name.
    const existing = findGroupIndex(shared.name);
    const sameContent = existing >= 0 &&
      encodeShare('', groups[existing].options) === encodeShare('', shared.options);
    if (!sameContent) {
      upsertGroup(uniqueGroupName(shared.name), shared.options);
    }
  }
  closeShareLoadModal();
});

confirmCancel.addEventListener('click', closeConfirm);
confirmOk.addEventListener('click', function () {
  const run = confirmHandler;
  closeConfirm();
  if (run) run();
});
confirmModal.addEventListener('click', function (e) {
  if (e.target === confirmModal || e.target.classList.contains('ant-modal-mask')) {
    closeConfirm();
  }
});

saveConfirmOk.addEventListener('click', closeSaveConfirm);
saveConfirmModal.addEventListener('click', function (e) {
  if (e.target === saveConfirmModal || e.target.classList.contains('ant-modal-mask')) {
    closeSaveConfirm();
  }
});

muteButton.textContent = muted ? '🔇' : '🔊';
saveOptions(); // persist any icons filled in above so the list matches storage
updateOptionList();
updateGroupList();
setMode(currentMode);

handleSharedLink();
// Pasting a share link into an already-open tab only changes the hash, so no reload happens.
window.addEventListener('hashchange', handleSharedLink);

// Every dialog was mouse-only before; Escape now dismisses whichever one is on top.
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape' || !openDialogs.length) return;
  const dialog = openDialogs[openDialogs.length - 1];
  if (dialog === iconPicker) return closeIconPicker();
  if (dialog === shareModal) return closeShareModal();
  if (dialog === shareLoadModal) return closeShareLoadModal();
  if (dialog === groupNameModal) return closeGroupNameModal();
  if (dialog === saveConfirmModal) return closeSaveConfirm();
  if (dialog === confirmModal) return closeConfirm();
  if (dialog === modalOverlay) return closeWinnerModal();
});

// Opening index.html straight from disk is supported, and has no service workers.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // After load, so storing the offline copy does not compete with showing the page.
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => { /* the page works without it */ });
  });
}

// Chrome and Edge announce that the page can be installed. Safari never does; there it is
// Share > Add to Home Screen.
let installPrompt = null;
const installButton = document.getElementById('installButton');

window.addEventListener('beforeinstallprompt', e => {
  installPrompt = e;
  installButton.hidden = false;
});

installButton.addEventListener('click', () => {
  // A prompt can only be shown once; the browser sends a new event if it is dismissed.
  installButton.hidden = true;
  if (installPrompt) installPrompt.prompt();
  installPrompt = null;
});

window.addEventListener('appinstalled', () => {
  installButton.hidden = true;
});
