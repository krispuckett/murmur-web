// ONE CLOCK FOR THE PAGE.
//
// Every presence used to own a setTimeout and a requestAnimationFrame, which on
// a gallery of eighteen is thirty-six timers a frame and eighteen independent
// readings of the wall clock. Worse, they drift apart: two orbs a millisecond
// out of step each drag their own layout and their own blit, so the browser
// never gets a quiet frame.
//
// So there is one timer, one rAF, and one reading of `performance.now()` per
// tick, handed to every presence. Each keeps its own cadence -- a 30 fps orb and
// a 60 fps one can share the page -- by holding the time it is next due, and the
// scheduler runs at the fastest cadence anybody asked for.
//
// The loop allocates nothing: the ticker list is an array walked by index, and
// the two callbacks are module-level functions rather than closures.

import { flushGpu } from './gpu/renderer.ts';

export interface Ticker {
  /// Frames per second this presence wants.
  clockFps: number;
  /// When it is next due, in seconds on the shared clock.
  clockDue: number;
  /// Render one frame at this instant.
  tick(now: number): void;
}

const tickers: Ticker[] = [];
let timeoutId: ReturnType<typeof setTimeout> | null = null;
let rafId = 0;
let fastest = 30;

export function join(ticker: Ticker): void {
  if (tickers.indexOf(ticker) >= 0) return;
  ticker.clockDue = 0;
  tickers.push(ticker);
  recomputeCadence();
  if (tickers.length === 1) schedule();
}

export function leave(ticker: Ticker): void {
  const at = tickers.indexOf(ticker);
  if (at < 0) return;
  tickers.splice(at, 1);
  recomputeCadence();
  if (tickers.length === 0) stop();
}

export function seconds(): number {
  return performance.now() / 1000;
}

function recomputeCadence(): void {
  let max = 1;
  for (let i = 0; i < tickers.length; i++) {
    const fps = tickers[i].clockFps;
    if (fps > max) max = fps;
  }
  fastest = max;
}

function schedule(): void {
  if (tickers.length === 0 || timeoutId !== null || rafId !== 0) return;
  timeoutId = setTimeout(onTimeout, 1000 / fastest);
}

function onTimeout(): void {
  timeoutId = null;
  if (tickers.length === 0) return;
  rafId = requestAnimationFrame(onFrame);
}

function onFrame(): void {
  rafId = 0;
  const now = seconds();
  // Walked by index and length-checked each step, because a presence is allowed
  // to destroy itself from inside its own frame.
  for (let i = 0; i < tickers.length; i++) {
    const ticker = tickers[i];
    if (now < ticker.clockDue) continue;
    // Due is set forward from NOW rather than from the last due, so a tab that
    // was asleep resumes on cadence instead of firing a burst of catch-up
    // frames it can do nothing useful with.
    ticker.clockDue = now + 1 / Math.max(ticker.clockFps, 1);
    ticker.tick(now);
    if (tickers[i] !== ticker) i--;
  }
  // Every presence has written its uniforms; now the WebGPU backend turns the
  // whole page into one command buffer. The WebGL2 fallback has already drawn
  // and this is a no-op for it.
  flushGpu(now);
  // Recomputed every tick rather than only on join, so a presence that changes
  // its own cadence mid-run is not held to the rate it registered at. It is a
  // walk over a list that is never long.
  recomputeCadence();
  schedule();
}

function stop(): void {
  if (timeoutId !== null) {
    clearTimeout(timeoutId);
    timeoutId = null;
  }
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}
