// Live signals. A presence that ignores its person is decoration.
//
// Two scalars the host feeds: `level` is voice energy off the mic, `activity`
// is typing cadence or token-stream rate. Both reach the shader as the last two
// scalar uniforms, and every species builds a designed per-species response to
// them. On top of that there is a small generic lift applied here.

/// Typing quickens the material by up to a quarter.
export const ACTIVITY_SPEED_LIFT = 0.25;
/// Voice lifts the light by up to a third.
export const LEVEL_GLOW_LIFT = 0.35;

/// Rise time. Fast enough that a syllable lands, slow enough that the
/// waveform's own jitter does not.
const ATTACK = 0.05;
/// Fall time, five times the attack. Asymmetric on purpose: an envelope that
/// decays as fast as it rises flickers on every gap between words.
const RELEASE = 0.25;

/// Holds the smoothed signals between frames.
export class SignalEnvelope {
  level = 0;
  activity = 0;
  /// The extra phase the activity lift has contributed. See `step` for why
  /// this cannot be recomputed from a timestamp.
  extraPhase = 0;
  private lastTick = -1;

  /// Advance toward the host's latest values.
  ///
  /// `baseTempo` is the tempo the state design alone asks for. The activity
  /// lift is integrated into `extraPhase` rather than multiplied onto the
  /// clock, for the same reason the state crossfade is integrated: the shaders
  /// use `time * speed` as their phase, so scaling speed against a large time
  /// would drag the whole field forward. Activity is a live signal that moves
  /// constantly, so doing that naively would be a continuous stream of jumps
  /// rather than one.
  step(targetLevel: number, targetActivity: number, now: number, baseTempo: number): void {
    const goalLevel = clamp01(targetLevel);
    const goalActivity = clamp01(targetActivity);

    if (this.lastTick < 0) {
      // First frame: snap. A host that opens with the mic already hot should
      // not watch a quarter second of fake ramp.
      this.lastTick = now;
      this.level = goalLevel;
      this.activity = goalActivity;
      return;
    }
    if (now === this.lastTick) return;

    // Clamped so a backgrounded view does not resume with one enormous step
    // that reads as a lurch.
    const dt = Math.min(Math.max(now - this.lastTick, 0), 0.25);
    this.lastTick = now;

    this.level = approach(this.level, goalLevel, dt);
    this.activity = approach(this.activity, goalActivity, dt);
    this.extraPhase += dt * baseTempo * ACTIVITY_SPEED_LIFT * this.activity;
  }

  /// Reset alongside the shader clock, so a restarted arc does not inherit
  /// phase from before it.
  resetPhase(): void {
    this.extraPhase = 0;
  }

  /// After a pause: the next step should measure from now rather than from the
  /// last frame before the tab went away.
  resync(now: number): void {
    if (this.lastTick >= 0) this.lastTick = now;
  }
}

/// Exponential approach with an asymmetric time constant. Written against dt
/// rather than per frame so the envelope has the same shape at 30 fps and 120.
function approach(value: number, target: number, dt: number): number {
  const tau = target > value ? ATTACK : RELEASE;
  return value + (target - value) * (1 - Math.exp(-dt / tau));
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(Math.max(v, 0), 1) : 0;
}
