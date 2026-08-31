// The demo stage. The orbs are plain vanilla-runtime Murmur instances against
// the library source, so `vite dev` serves them straight from src with no build
// step. The only framework on the page is the DialKit panel, which is one
// Svelte island mounted at the end of this file: it talks to the orbs through
// the `api` object below and knows nothing else about them.

import { mount } from 'svelte';
import { Murmur, STATES, KNOBS, SPECIES, availableStyles } from '../src/index.ts';
import Panel from './Panel.svelte';

const styles = availableStyles();

const featured = new Murmur(document.getElementById('featured'), {
  style: styles[0],
  state: 'thinking',
});

// The three mounts every species was designed against: an 18 pt inline field, a
// 46 pt chip, a 120 pt voice stage. They follow the featured orb, so a small
// mount's adaptations are always visible next to the large one.
const sizeOrbs = ['size120', 'size46', 'size18'].map(
  (id) => new Murmur(document.getElementById(id), { style: styles[0], state: 'thinking' }),
);

// The rail: every species live at its 120 pt voice-stage mount with its name,
// all on the shared 30 fps clock. Roster and picker in one shelf.
const rail = document.getElementById('rail');
const cells = new Map();
for (const style of styles) {
  const dot = document.createElement('div');
  dot.className = 'dot';
  const canvas = document.createElement('canvas');
  const name = document.createElement('span');
  name.textContent = style;
  dot.append(canvas, name);
  rail.append(dot);
  const orb = new Murmur(canvas, { style, state: 'thinking' });
  cells.set(style, { cell: dot, orb });
  dot.addEventListener('click', () => api.setStyle(style, true));
}

const gridOrbs = [...cells.values()].map((c) => c.orb);
const leadOrbs = [featured, ...sizeOrbs];
const allOrbs = [...leadOrbs, ...gridOrbs];

const caption = document.getElementById('caption');

// The states row: six designed transitions, one tap each. The row and the
// panel's state select stay in agreement through the same bridge the grid
// tiles use for style.
const statesRow = document.getElementById('states');
const stateButtons = new Map();
for (const state of STATES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = state;
  statesRow.append(button);
  stateButtons.set(state, button);
  button.addEventListener('click', () => api.setState(state, true));
}

// MARK: The bridge
//
// Everything the panel can do to the stage, and nothing about how the panel is
// built. Keeping this a plain object is what lets the orbs stay on the vanilla
// runtime while the controls are a framework island.

let onTiltChange = null;
let onStyleFromGrid = null;
let onStateFromStage = null;

export const api = {
  styles,
  states: [...STATES],

  species: (style) => SPECIES[style],
  knobLabels: (style) => KNOBS[style].map((k, i) => ({ label: k.label, index: i })),

  /// The current design for a state, read off the featured orb.
  params: (state) => featured.params(state),
  knobValues: (state) => featured.params(state).character,

  setStyle(style, fromGrid = false) {
    if (featured.style !== style) {
      for (const orb of leadOrbs) orb.style = style;
    }
    caption.innerHTML = '';
    const name = document.createElement('strong');
    name.textContent = style;
    const sep = document.createElement('span');
    sep.className = 'sep';
    sep.textContent = '·';
    const words = document.createElement('em');
    words.textContent = SPECIES[style];
    caption.append(name, sep, words);
    for (const [key, entry] of cells) {
      const on = key === style;
      entry.cell.classList.toggle('on', on);
      // Keep the chosen species in the rail's view without ever moving the
      // page itself, which scrollIntoView is allowed to do.
      if (on && rail.scrollWidth > rail.clientWidth) {
        const target = entry.cell.offsetLeft - (rail.clientWidth - entry.cell.offsetWidth) / 2;
        rail.scrollTo({ left: target, behavior: 'smooth' });
      }
    }
    // A click on a grid tile has to reach the panel's select, or the two
    // disagree about what is on stage.
    if (fromGrid && onStyleFromGrid) onStyleFromGrid(style);
  },

  setState(state, fromStage = false) {
    for (const orb of allOrbs) if (orb.state !== state) orb.state = state;
    for (const [name, button] of stateButtons) button.classList.toggle('on', name === state);
    // A tap on the stage row has to reach the panel's select, or the two
    // disagree about what state is on stage.
    if (fromStage && onStateFromStage) onStateFromStage(state);
  },

  setSignals(level, activity) {
    for (const orb of allOrbs) orb.signals(level, activity);
  },

  setDials(state, dials) {
    for (const orb of leadOrbs) orb.set(state, dials);
  },

  setColors(ink, tone, tone2) {
    for (const orb of allOrbs) {
      orb.ink = ink;
      orb.tone = tone;
      orb.tone2 = tone2;
    }
  },

  setFps(fps) {
    for (const orb of allOrbs) orb.fps = fps;
  },

  setResolution(resolution) {
    for (const orb of allOrbs) orb.resolution = resolution;
  },

  setDprCap(cap) {
    for (const orb of allOrbs) orb.pixelRatioCap = cap;
  },

  setTilt(x, y) {
    for (const orb of leadOrbs) orb.tilt(x, y);
  },

  /// The panel registers here so the pointer drag below can write back into the
  /// tilt controls rather than letting them fall out of sync.
  onTilt(callback) {
    onTiltChange = callback;
  },

  /// And here, so a click on a grid tile moves the panel's style select rather
  /// than leaving the two disagreeing about what is on stage.
  onStyleSelected(callback) {
    onStyleFromGrid = callback;
  },

  /// Same bridge for the states row.
  onStateSelected(callback) {
    onStateFromStage = callback;
  },
};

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

function pushTilt() {
  api.setTilt(tiltX, tiltY);
  if (onTiltChange) onTiltChange(tiltX, tiltY);
}

function tiltFrom(event) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  tiltX = Math.max(-1, Math.min(1, x));
  tiltY = Math.max(-1, Math.min(1, y));
  pushTilt();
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
    pushTilt();
    if (Math.abs(tiltX) + Math.abs(tiltY) > 0.002) {
      decayId = requestAnimationFrame(decay);
    } else {
      tiltX = 0;
      tiltY = 0;
      pushTilt();
    }
  };
  decayId = requestAnimationFrame(decay);
});

api.setStyle(styles[0]);

// Which renderer actually took the page. The two paths are meant to look
// alike, so this is the only honest way to tell them apart at a glance.
const backendLabel = document.getElementById('backend');
if (backendLabel) {
  let waited = 0;
  const show = () => {
    const kind = featured.backend;
    backendLabel.textContent = kind === 'pending' ? 'starting' : kind;
    // Bounded: a poll that never stops keeps the page busy forever, which is
    // exactly what a stuck adapter request used to cause.
    if (kind === 'pending' && waited < 6000) {
      waited += 150;
      setTimeout(show, 150);
    } else if (kind === 'pending') {
      backendLabel.textContent = 'unavailable';
    }
  };
  show();
}

mount(Panel, { target: document.getElementById('panel'), props: { api } });

// The stage bridge, reachable from the console for anyone poking at the page.
window.murmur = api;
