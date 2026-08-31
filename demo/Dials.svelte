<script>
  // One state's complete design: the five shared dials plus the style's four
  // character knobs, under their real names. Mounted fresh whenever the style
  // or the state changes, which is what lets the knob labels follow the
  // species and the values follow the state.
  import { createDialKitController } from 'dialkit/svelte';

  let { api, style, state } = $props();

  // Applied here rather than in an effect upstairs, so the orb is already on
  // this style and this state before the defaults below are read off it. An
  // effect could run either side of this component's creation; this cannot.
  api.setStyle(style);
  api.setState(state);

  const knobs = api.knobLabels(style);
  const p = api.params(state);

  const config = {
    speed: [p.speed, 0, 3, 0.01],
    formScale: [p.formScale, 0.3, 2.5, 0.01],
    depth: [p.depth, 0.3, 2, 0.01],
    glow: [p.glow, 0, 2, 0.01],
    hueShift: [p.hueShift, -1, 1, 0.01],
  };
  for (const knob of knobs) {
    config[knob.label] = [p.character[knob.index], 0, 1, 0.01];
  }
  config.randomize = { type: 'action', label: 'Randomize' };

  // A random design worth looking at. The character knobs get their whole
  // range, because that is where a species keeps its personality; the shared
  // dials stay inside the band where the material still reads as glass. Full
  // range on speed or formScale is a lava lamp, and nobody keeps a lava lamp.
  const span = (lo, hi) => Math.round((lo + Math.random() * (hi - lo)) * 100) / 100;
  const randomDesign = () => {
    const design = {
      speed: span(0.5, 1.7),
      formScale: span(0.8, 1.35),
      depth: span(0.6, 1.7),
      glow: span(0.6, 1.5),
      hueShift: span(-0.6, 0.6),
    };
    for (const knob of knobs) design[knob.label] = span(0, 1);
    return design;
  };

  const d = createDialKitController(`Design · ${state}`, config, {
    onAction: (action) => {
      if (action !== 'randomize') return;
      // setValues moves the sliders themselves; the effect below carries the
      // new design to the orbs the same way a hand-dragged dial would.
      d.setValues(randomDesign());
    },
  });
  const v = d.values;

  $effect(() => {
    api.setDials(state, {
      speed: v.speed,
      formScale: v.formScale,
      depth: v.depth,
      glow: v.glow,
      hueShift: v.hueShift,
      character: knobs.map((knob) => v[knob.label]),
    });
  });
</script>
