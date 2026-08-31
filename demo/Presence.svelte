<script>
  // What is on stage and what is happening to it: species, state, the two live
  // signals, tilt, the palette, and the render dials. Everything here is shared
  // by every orb on the page, which is why it is one panel rather than part of
  // the per-state design below it.
  //
  // It is its own component so that it MOUNTS FIRST. DialKit orders the
  // sections of its shared shell by the order the panels register, and a Svelte
  // child registers when it mounts, so component order is the only handle on
  // it. Registering this one from the parent's script put it after the design
  // panel and pushed the style select below the fold.
  import { createDialKitController } from 'dialkit/svelte';

  let { api, selection } = $props();

  const dial = createDialKitController('Presence', {
    style: { type: 'select', options: api.styles, default: api.styles[0] },
    state: { type: 'select', options: api.states, default: 'thinking' },
    level: [0, 0, 1, 0.01],
    activity: [0, 0, 1, 0.01],
    tilt: {
      x: [0, -1, 1, 0.01],
      y: [0, -1, 1, 0.01],
    },
    colors: {
      ink: { type: 'color', default: '#0a0a0b' },
      tone: { type: 'color', default: '#6c63e8' },
      tone2: { type: 'color', default: '#e88c3c' },
      duotone: false,
    },
    // The render dials. Both now default to native: the orbs render at the
    // device's full pixel ratio and the shared controller is what steps the
    // resolution down when a machine cannot hold it. Dragging resolution below
    // 1 is how to see what that controller does, not where it starts.
    render: {
      fps: [30, 5, 60, 1],
      resolution: [1, 0.5, 1, 0.05],
      dprCap: [3, 1, 4, 0.5],
    },
  });

  const v = dial.values;

  // Dragging the orb moves the tilt controls, so the panel never lies about
  // where the interior is leaning.
  api.onTilt((x, y) => {
    dial.setValue('tilt.x', Number(x.toFixed(2)));
    dial.setValue('tilt.y', Number(y.toFixed(2)));
  });

  // Clicking a grid tile moves the style select the same way.
  api.onStyleSelected((style) => {
    dial.setValue('style', style);
  });

  // And a tap on the stage's states row moves the state select.
  api.onStateSelected((state) => {
    dial.setValue('state', state);
  });

  // The two the design panel is keyed on travel up through the shared object
  // rather than through the api, because they change what the panel below
  // should be SHOWING rather than what the orbs should be doing.
  $effect(() => {
    selection.style = v.style;
  });
  $effect(() => {
    selection.state = v.state;
  });

  $effect(() => {
    api.setSignals(v.level, v.activity);
  });
  $effect(() => {
    api.setTilt(v.tilt.x, v.tilt.y);
  });
  $effect(() => {
    api.setColors(v.colors.ink, v.colors.tone, v.colors.duotone ? v.colors.tone2 : null);
  });
  $effect(() => {
    api.setFps(v.render.fps);
  });
  $effect(() => {
    api.setResolution(v.render.resolution);
  });
  $effect(() => {
    api.setDprCap(v.render.dprCap);
  });
</script>
