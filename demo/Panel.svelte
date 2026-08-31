<script>
  // The parameter panel: DialKit, hosted in the smallest Svelte island that
  // will carry it. It owns no state of its own beyond which species and state
  // the design panel is showing -- every control writes straight through `api`
  // to the vanilla orbs on the page.
  import { DialRoot } from 'dialkit/svelte';
  import Presence from './Presence.svelte';
  import Dials from './Dials.svelte';

  let { api } = $props();

  const selection = $state({ style: api.styles[0], state: 'thinking' });
</script>

<Presence {api} {selection} />

<!--
  The design panel is keyed on style and state together, because both change
  what it should be showing: a style brings four differently named character
  knobs, and a state is its own complete design. Remounting is how a DialKit
  panel changes shape, and it is the honest model here -- the lab edits one
  state's design at a time.
-->
{#key `${selection.style}|${selection.state}`}
  <Dials {api} style={selection.style} state={selection.state} />
{/key}

<!--
  productionEnabled, because DialKit hides itself in production builds and this
  demo IS the build: the panel is the point of the page, not a dev affordance.
-->
<DialRoot mode="inline" theme="dark" productionEnabled />
