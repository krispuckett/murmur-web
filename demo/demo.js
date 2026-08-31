// The demo stage. Plain module JS against the library source, so `vite dev`
// serves it straight from src with no build step.

import { Murmur, STATES, KNOBS, SPECIES, availableStyles, hexString } from '../src/index.ts';

const styles = availableStyles();

const featured = new Murmur(document.getElementById('featured'), {
  style: styles[0],
  state: 'thinking',
});

// The grid: one presence per ported species, all on the 30 fps house clock.
const grid = document.getElementById('grid');
const cells = new Map();
for (const style of styles) {
  const cell = document.createElement('div');
  cell.className = 'cell';
  const canvas = document.createElement('canvas');
  const name = document.createElement('span');
  name.textContent = style;
  cell.append(canvas, name);
  grid.append(cell);
  const orb = new Murmur(canvas, { style, state: 'thinking' });
  cells.set(style, { cell, orb });
  cell.addEventListener('click', () => selectStyle(style));
}

// MARK: Controls

const styleSelect = document.getElementById('style');
for (const style of styles) {
  const option = document.createElement('option');
  option.value = style;
  option.textContent = style;
  styleSelect.append(option);
}
styleSelect.value = featured.style;
styleSelect.addEventListener('change', () => selectStyle(styleSelect.value));

const stateRow = document.getElementById('states');
const stateButtons = new Map();
for (const state of STATES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = state;
  button.addEventListener('click', () => setState(state));
  stateRow.append(button);
  stateButtons.set(state, button);
}

const caption = document.getElementById('caption');
const knobs = [0, 1, 2, 3].map((i) => ({
  input: document.getElementById(`knob${i}`),
  label: document.getElementById(`knob${i}Label`),
  value: document.getElementById(`knob${i}Value`),
}));

function selectStyle(style) {
  featured.style = style;
  styleSelect.value = style;
  for (const [name, entry] of cells) entry.cell.classList.toggle('on', name === style);
  syncStyle();
}

function setState(state) {
  featured.state = state;
  for (const { orb } of cells.values()) orb.state = state;
  for (const [name, button] of stateButtons) button.classList.toggle('on', name === state);
  syncKnobs();
}

function syncStyle() {
  const style = featured.style;
  caption.textContent = SPECIES[style];
  const labels = KNOBS[style];
  knobs.forEach((knob, i) => {
    knob.label.textContent = labels[i].label;
  });
  syncKnobs();
}

/// The knobs edit the CURRENT state's design, which is how the lab works: six
/// independent designs that happen to share a style and a palette.
function syncKnobs() {
  const params = featured.params(featured.state);
  knobs.forEach((knob, i) => {
    knob.input.value = String(params.character[i]);
    knob.value.textContent = params.character[i].toFixed(2);
  });
}

knobs.forEach((knob, i) => {
  knob.input.addEventListener('input', () => {
    const value = Number(knob.input.value);
    const character = [];
    character[i] = value;
    featured.set(featured.state, { character });
    knob.value.textContent = value.toFixed(2);
  });
});

const levelInput = document.getElementById('level');
const activityInput = document.getElementById('activity');
const levelValue = document.getElementById('levelValue');
const activityValue = document.getElementById('activityValue');

function pushSignals() {
  const level = Number(levelInput.value);
  const activity = Number(activityInput.value);
  levelValue.textContent = level.toFixed(2);
  activityValue.textContent = activity.toFixed(2);
  featured.signals(level, activity);
  for (const { orb } of cells.values()) orb.signals(level, activity);
}
levelInput.addEventListener('input', pushSignals);
activityInput.addEventListener('input', pushSignals);

const inkInput = document.getElementById('ink');
const toneInput = document.getElementById('tone');
const tone2Input = document.getElementById('tone2');
const duoToggle = document.getElementById('duo');

function pushColors() {
  const ink = inkInput.value;
  const tone = toneInput.value;
  const tone2 = duoToggle.checked ? tone2Input.value : null;
  for (const orb of [featured, ...[...cells.values()].map((c) => c.orb)]) {
    orb.ink = ink;
    orb.tone = tone;
    orb.tone2 = tone2;
  }
}
inkInput.addEventListener('input', pushColors);
toneInput.addEventListener('input', pushColors);
tone2Input.addEventListener('input', pushColors);
duoToggle.addEventListener('change', pushColors);

// The founding anchor, one click away: a good deal of the archive was tuned
// against it and it is still the right anchor for a warm app.
document.getElementById('amber').addEventListener('click', () => {
  toneInput.value = hexString({ r: 0.878, g: 0.545, b: 0.235, a: 1 });
  pushColors();
});

// MARK: Tilt
//
// A drag stands in for CoreMotion: the interior parallaxes with it while the
// body holds. Release lets it fall back to level rather than snapping, because
// a hand putting a phone down does not snap either.

const canvas = document.getElementById('featured');
let dragging = false;
let tiltX = 0;
let tiltY = 0;
let decayId = 0;

function tiltFrom(event) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  tiltX = Math.max(-1, Math.min(1, x));
  tiltY = Math.max(-1, Math.min(1, y));
  featured.tilt(tiltX, tiltY);
}

canvas.addEventListener('pointerdown', (event) => {
  dragging = true;
  canvas.setPointerCapture(event.pointerId);
  cancelAnimationFrame(decayId);
  tiltFrom(event);
});
canvas.addEventListener('pointermove', (event) => {
  if (dragging) tiltFrom(event);
});
canvas.addEventListener('pointerup', () => {
  dragging = false;
  const decay = () => {
    tiltX *= 0.88;
    tiltY *= 0.88;
    featured.tilt(tiltX, tiltY);
    if (Math.abs(tiltX) + Math.abs(tiltY) > 0.002) decayId = requestAnimationFrame(decay);
    else featured.tilt(0, 0);
  };
  decayId = requestAnimationFrame(decay);
});

selectStyle(styles[0]);
setState('thinking');
pushSignals();
