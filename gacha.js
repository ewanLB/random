// Capsule machine: turn the knob, a capsule drops, open it.
//
// Loaded before wheel.js, which owns the options and the mode switching; everything here
// that refers to them runs only once both files are in.
const gachaContainer = document.getElementById('gachaContainer');
const gachaMachine = document.getElementById('gachaMachine');
const gachaDome = document.getElementById('gachaDome');
const gachaKnob = document.getElementById('gachaKnob');
const gachaCapsule = document.getElementById('gachaCapsule');
const gachaPrize = document.getElementById('gachaPrize');

const GACHA_TURN_MS = 900;
const GACHA_DROP_MS = 750;
const GACHA_OPEN_MS = 700;
const GACHA_COLORS = 5; // --capsule-1 … --capsule-5 in styles.css
// Where the capsules lie in the dome, as [left, bottom, tilt] in the machine's own units.
const GACHA_PILE = [
  [0.9, 0.3, -20], [6.4, 0, 35], [11.9, 0.2, -60], [17.3, 0.4, 15],
  [3.5, 4.9, 70], [9.1, 4.7, -10], [14.7, 5, 130],
  [0.7, 9.4, 25], [6.3, 9.5, -45], [12, 9.4, 80], [17.5, 9.6, -25]
];
// How far a hand has to turn the knob before the machine takes over.
const KNOB_CATCH = 240;
const KNOB_CLICK = 45;

// 'idle' > 'turning' > 'dropped' > 'opening', then back once the result is closed.
let gachaPhase = 'idle';
let gachaRun = 0;
let gachaWinner = null;

function setGachaPhase(phase) {
  gachaPhase = phase;
  gachaMachine.dataset.phase = phase;
  gachaCapsule.hidden = phase === 'idle' || phase === 'turning';
  gachaKnob.setAttribute('aria-disabled', String(phase !== 'idle' || countActive() === 0));
  updateStartButton();
}

// Changing the options, or leaving, puts a capsule that was out back in the machine.
function initGacha() {
  gachaRun++;
  gachaWinner = null;
  gachaGrip = null;
  turnKnobTo(0, 0);
  gachaDome.textContent = '';
  if (countActive() > 0) {
    GACHA_PILE.forEach(([left, bottom, tilt], i) => {
      const ball = document.createElement('span');
      ball.className = 'gacha-ball';
      ball.style.cssText = `left:${left}em;bottom:${bottom}em;--tilt:${tilt}deg;` +
        `--capsule:var(--capsule-${i % GACHA_COLORS + 1});animation-delay:${-i * 70}ms`;
      gachaDome.appendChild(ball);
    });
  }
  setGachaPhase('idle');
}

function turnKnobTo(degrees, ms) {
  gachaKnob.style.setProperty('--turn-ms', `${ms}ms`);
  gachaKnob.style.setProperty('--turn', `${degrees}deg`);
}

// `from` is how far a hand has already turned it.
function turnGacha(from = 0) {
  const active = options.filter(o => o.active);
  if (gachaPhase !== 'idle' || !active.length || currentMode !== 'gacha') return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  const run = ++gachaRun;
  const later = (ms, step) => setTimeout(() => { if (run === gachaRun) step(); }, ms);
  const pace = calmMotion.matches ? 0.2 : 1;
  const turnMs = GACHA_TURN_MS * pace;
  gachaWinner = active[getRandomInt(0, active.length)];
  setGachaPhase('turning');
  turnKnobTo(360, turnMs);
  for (let i = 1; i <= 4; i++) {
    if (i * 90 > from) later(turnMs * i / 4 - turnMs / 8, playTick);
  }

  later(turnMs, () => {
    // The one that drops leaves the top of the pile, and is the same colour outside. The
    // colour says nothing about what is in it.
    const ball = gachaDome.children[getRandomInt(7, GACHA_PILE.length)];
    ball.style.visibility = 'hidden';
    gachaCapsule.style.setProperty('--capsule', ball.style.getPropertyValue('--capsule'));
    gachaMachine.style.setProperty('--drop-ms', `${GACHA_DROP_MS * pace}ms`);
    gachaMachine.style.setProperty('--open-ms', `${GACHA_OPEN_MS * pace}ms`);
    gachaPrize.textContent = '';
    setGachaPhase('dropped');
    // Enter twice plays the whole thing.
    if (document.activeElement === gachaKnob) gachaCapsule.focus({ preventScroll: true });
    later(GACHA_DROP_MS * pace * 0.45, playTick);
    later(GACHA_DROP_MS * pace * 0.8, playTick);
  });
}

function openGacha() {
  if (gachaPhase !== 'dropped') return;
  const run = gachaRun;
  gachaPrize.textContent = gachaWinner.icon || Array.from(gachaWinner.text.trim())[0] || '';
  setGachaPhase('opening');
  playWinSound();
  setTimeout(() => {
    if (run === gachaRun) showModal(gachaWinner);
  }, GACHA_OPEN_MS * (calmMotion.matches ? 0.2 : 1));
}

function closeGacha() {
  const fromMachine = gachaContainer.contains(document.activeElement);
  initGacha();
  if (fromMachine) gachaKnob.focus({ preventScroll: true });
}

gachaCapsule.addEventListener('click', openGacha);

// The knob can be turned by hand. A plain press, Enter or Space turns it on its own.
let gachaGrip = null;
let gachaDragged = false;

function knobAngle(e) {
  const box = gachaKnob.getBoundingClientRect();
  return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180 / Math.PI;
}

gachaKnob.addEventListener('pointerdown', e => {
  gachaDragged = false;
  if (gachaPhase !== 'idle' || countActive() === 0 || e.button !== 0) return;
  gachaGrip = { id: e.pointerId, angle: knobAngle(e), turned: 0, moved: 0 };
  gachaKnob.setPointerCapture(e.pointerId);
});

gachaKnob.addEventListener('pointermove', e => {
  if (!gachaGrip || e.pointerId !== gachaGrip.id) return;
  const angle = knobAngle(e);
  const step = ((angle - gachaGrip.angle + 540) % 360) - 180;
  const before = gachaGrip.turned;
  // It has a ratchet: it does not go back past where it started.
  const turned = Math.max(0, before + step);
  gachaGrip.angle = angle;
  gachaGrip.turned = turned;
  // Either way counts: turning it backwards is not a press.
  gachaGrip.moved += Math.abs(step);
  if (gachaGrip.moved > 8) gachaDragged = true;
  turnKnobTo(turned, 0);
  if (turned >= KNOB_CATCH) {
    gachaGrip = null;
    turnGacha(turned);
  } else if (Math.floor(turned / KNOB_CLICK) > Math.floor(before / KNOB_CLICK)) {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    playTick();
  }
});

function releaseKnob(e) {
  if (!gachaGrip || e.pointerId !== gachaGrip.id) return;
  gachaGrip = null;
  turnKnobTo(0, 250);
}

gachaKnob.addEventListener('pointerup', releaseKnob);
gachaKnob.addEventListener('pointercancel', releaseKnob);

gachaKnob.addEventListener('click', () => {
  // The click that ends a drag is not a press.
  if (gachaDragged) gachaDragged = false;
  else turnGacha();
});
