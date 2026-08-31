<script>
  // One state's complete design: the five shared dials plus the style's four
  // character knobs, under their real names. Mounted fresh whenever the style
  // or the state changes, which is what lets the knob labels follow the
  // species and the values follow the state.
  import { createDialKit } from 'dialkit/svelte';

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

  const d = createDialKit(`Design · ${state}`, config);

  $effect(() => {
    api.setDials(state, {
      speed: d.speed,
      formScale: d.formScale,
      depth: d.depth,
      glow: d.glow,
      hueShift: d.hueShift,
      character: knobs.map((knob) => d[knob.label]),
    });
  });
</script>
