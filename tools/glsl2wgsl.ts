// GLSL ES 3.0 -> WGSL, for the species bodies.
//
// The point of a script rather than eighteen hand ports: the arithmetic is
// COPIED. Every constant, every coefficient and every fitted exponent moves
// across without passing through a person, which is the only way a third
// translation of one proven source stays a translation. What the script does is
// spelling -- types, declarations, ternaries, loop headers, the uniform reads
// that used to be function parameters -- and what it cannot do it leaves for
// the WGSL compiler to complain about.
//
// Comments are lifted out into placeholders before anything else runs, so a
// rewrite can never reach into prose, and put back at the end.
//
// Run: node tools/glsl2wgsl.ts

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const IN = join(root, "src/shaders");
const OUT = join(root, "src/shaders/wgsl/species");

const SPECIES = [
  "aura", "droplet", "nebula", "prism", "limn", "duet",
  "fathom", "arc", "opal", "comet", "still", "flux",
  "tempest", "helix", "geode", "sol", "abyss", "chorus",
  "galaxy", "lava", "horizon", "flame", "plume",
];

/** The Metal argument list, as uniform reads. */
const UNIFORMS: Record<string, string> = {
  size: "orb.size",
  time: "orb.time",
  pixelScale: "orb.pixelScale",
  inkColor: "orb.ink",
  toneColor: "orb.tone",
  tone2: "orb.tone2",
  hueShift: "orb.hueShift",
  formScale: "orb.formScale",
  speed: "orb.speed",
  depth: "orb.depth",
  glow: "orb.glow",
  c0: "orb.c0",
  c1: "orb.c1",
  c2: "orb.c2",
  c3: "orb.c3",
  stateIndex: "orb.stateIndex",
  stateTau: "orb.stateTau",
  level: "orb.level",
  activity: "orb.activity",
  tilt: "orb.tilt",
};

const TYPE = "(?:float|int|bool|vec2|vec3|vec4|MHState|MHLive|MHShape|MHBody|MHSurface|MHPalette|MHDeform|MHBlob)";
const TYPES = new Set(["float", "int", "bool", "vec2", "vec3", "vec4",
  "MHState", "MHLive", "MHShape", "MHBody", "MHSurface", "MHPalette", "MHDeform", "MHBlob"]);
const WGSL_TYPE: Record<string, string> = {
  float: "f32", int: "i32", bool: "bool", vec2: "vec2f", vec3: "vec3f", vec4: "vec4f",
};
const wgslType = (t: string) => WGSL_TYPE[t] ?? t;

/** Split a comma list at depth zero. */
function args(src: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let last = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) { out.push(src.slice(last, i)); last = i + 1; }
  }
  out.push(src.slice(last));
  return out;
}

function exprStart(src: string, at: number): number {
  let depth = 0;
  for (let i = at - 1; i >= 0; i--) {
    const c = src[i];
    if (c === ")" || c === "]") depth++;
    else if (c === "(" || c === "[") {
      if (depth === 0) return i + 1;
      depth--;
    } else if (depth === 0 && ";,{}:\n".includes(c)) return i + 1;
    else if (depth === 0 && c === "=") {
      // Only a real assignment ends the condition. `i == 0 ? a : b` must not
      // have its condition cut in half by the comparison's own equals sign.
      const before = src[i - 1] ?? "";
      const after = src[i + 1] ?? "";
      if (!"=<>!".includes(before) && after !== "=") return i + 1;
    }
  }
  return 0;
}

function exprEnd(src: string, at: number): number {
  let depth = 0;
  for (let i = at; i < src.length; i++) {
    const c = src[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") {
      if (depth === 0) return i;
      depth--;
    } else if (depth === 0 && (c === ";" || c === "," || c === "\n")) return i;
  }
  return src.length;
}

/** `cond ? a : b` -> `select(b, a, cond)`, rightmost first so chains nest correctly. */
function ternaries(src: string): string {
  let out = src;
  for (;;) {
    const q = out.lastIndexOf("?");
    if (q === -1) break;
    let depth = 0;
    let colon = -1;
    for (let i = q + 1; i < out.length; i++) {
      const c = out[i];
      if (c === "(" || c === "[") depth++;
      else if (c === ")" || c === "]") depth--;
      else if (c === ":" && depth === 0) { colon = i; break; }
    }
    if (colon === -1) throw new Error(`unmatched ternary: ${out.slice(q - 60, q + 60)}`);
    const start = exprStart(out, q);
    const end = exprEnd(out, colon + 1);
    const cond = out.slice(start, q).trim();
    const yes = out.slice(q + 1, colon).trim();
    const no = out.slice(colon + 1, end).trim();
    out = `${out.slice(0, start)}select(${no}, ${yes}, ${cond})${out.slice(end)}`;
  }
  return out;
}

/** `if (c) stmt;` -> `if (c) { stmt; }`. WGSL has no braceless branch. */
function braceIfs(src: string): string {
  let out = src;
  let from = 0;
  for (;;) {
    const at = out.indexOf('if (', from);
    if (at === -1) break;
    let depth = 0;
    let close = -1;
    for (let i = at + 3; i < out.length; i++) {
      const c = out[i];
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth === 0) { close = i; break; } }
    }
    if (close === -1) break;
    let j = close + 1;
    while (j < out.length && (out[j] === ' ' || out[j] === '\t')) j++;
    if (out[j] === '{' || out[j] === '\n') { from = close + 1; continue; }
    const end = out.indexOf(';', j);
    if (end === -1) { from = close + 1; continue; }
    const stmt = out.slice(j, end + 1);
    out = `${out.slice(0, j)}{ ${stmt} }${out.slice(end + 1)}`;
    from = j + stmt.length + 4;
  }
  // The same for a braceless `else`, which sol's parabolic refinement uses.
  out = out.replace(/\belse\s+(?!\{|if\b)([^\n;]*;)/g, 'else { $1 }');
  return out;
}

function convert(glsl: string): string {
  // 1. Lift comments out of harm's way.
  const comments: string[] = [];
  let src = glsl.replace(/\/\/[^\n]*/g, (m) => {
    comments.push(m);
    return `${comments.length - 1}`;
  });

  // 2. Multi-declarator statements, split one per line before anything reads them.
  src = src.split("\n").map((line) => {
    const m = new RegExp(`^(\\s*)(${TYPE})\\s+(.*);(\\s*\\u0001\\d+\\u0001)?\\s*$`).exec(line);
    if (!m) return line;
    const parts = args(m[3]);
    if (parts.length === 1) return line;
    return parts.map((p, i) => `${m[1]}${m[2]} ${p.trim()};${i === parts.length - 1 ? (m[4] ?? "") : ""}`).join("\n");
  }).join("\n");

  // 3. Loop headers, before `int` is treated as a declaration keyword.
  src = src.replace(/for\s*\(\s*int\s+(\w+)\s*=/g, "for (var $1 =");

  // 4. Constructors and casts.
  src = src.replace(/\bvec2\s*\(/g, "vec2f(")
    .replace(/\bvec3\s*\(/g, "vec3f(")
    .replace(/\bvec4\s*\(/g, "vec4f(")
    .replace(/\bfloat\s*\(/g, "f32(")
    .replace(/\bint\s*\(/g, "i32(");

  // 5. The tap counts are uniforms here, read once into locals at the top.
  src = src.replace(/\bMH_TAPS\b/g, "taps").replace(/\bu_tapsHi\b/g, "tapsHi");

  // 6. Two-argument atan is atan2 in WGSL.
  src = src.replace(/\batan\s*\(([^;\n]*?),/g, "atan2($1,");

  // 7. Ternaries.
  src = ternaries(src);

  // 7b. WGSL requires a block after `if`; GLSL does not. Every one-line guard
  //     in the species -- `if (fade <= 0.001) continue;` and its kind -- gets
  //     braces.
  src = braceIfs(src);

  // 8. Declarations. Mutability is decided by scanning for a later write rather
  //    than guessed: a `let` that is written again is the one mistake this
  //    translation could make quietly.
  const scanned = src;
  const mutable = (name: string) => {
    // A write is the name, optionally through a swizzle or an index, followed
    // by any assignment operator. `acc.x += e` is a write to acc.
    const re = new RegExp(
      `\\b${name}\\s*(?:\\.\\w+|\\[[^\\]]*\\])*\\s*(?:\\+=|-=|\\*=|/=|=(?!=))`,
      "g",
    );
    return [...scanned.matchAll(re)].length > 1;
  };

  // const first, then arrays, then uninitialised, then the general form.
  src = src.replace(new RegExp(`(^|\\n)(\\s*)const\\s+(${TYPE})\\s+(\\w+)\\s*=\\s*([^;]*);`, "g"),
    (_m, nl, ind, type, name, expr) => `${nl}${ind}const ${name}: ${wgslType(type)} = ${expr};`);
  // An array with a constructor -- lava's per-blob hues -- is a var, so a
  // runtime index can read it.
  src = src.replace(new RegExp(`(^|\\n)(\\s*)(${TYPE})\\s+(\\w+)\\[(\\w+)\\]\\s*=\\s*\\w+\\[\\w+\\]\\(([^;]*)\\);`, "g"),
    (_m, nl, ind, type, name, size, list) => `${nl}${ind}var ${name} = array<${wgslType(type)}, ${size}>(${list});`);
  src = src.replace(new RegExp(`(^|\\n)(\\s*)(${TYPE})\\s+(\\w+)\\[(\\w+)\\]\\s*;`, "g"),
    (_m, nl, ind, type, name, size) => `${nl}${ind}var ${name}: array<${wgslType(type)}, ${size}>;`);
  src = src.replace(new RegExp(`(^|\\n)(\\s*)(${TYPE})\\s+(\\w+)\\s*;`, "g"),
    (_m, nl, ind, type, name) => `${nl}${ind}var ${name}: ${wgslType(type)};`);
  src = src.replace(new RegExp(`(^|\\n)(\\s*)(${TYPE})\\s+(\\w+)\\s*=\\s*([^;]*);`, "g"),
    (_m, nl, ind, _type, name, expr) => `${nl}${ind}${mutable(name) ? "var" : "let"} ${name} = ${expr};`);

  // 9. What used to be function parameters are uniform reads. The lookbehind
  //    keeps `sf.glow` and `orb.size` from being rewritten a second time.
  for (const [from, to] of Object.entries(UNIFORMS)) {
    src = src.replace(new RegExp(`(?<!\\.)\\b${from}\\b`, "g"), to);
  }

  // 9b. mh_ball hands its gradient back through an inout parameter in GLSL,
  //     which is a function-space pointer in WGSL: take the local's address,
  //     and make sure that local was declared var.
  src = src.replace(/mh_ball\(([^;]*?),\s*(\w+)\)/g, (_m, head, g) => `mh_ball(${head}, &${g})`);
  for (const m of [...src.matchAll(/&(\w+)\)/g)]) {
    src = src.replace(new RegExp(`\\blet ${m[1]} = `, "g"), `var ${m[1]} = `);
  }

  // 10. The finish. mh_present lost its last two arguments in WGSL: the dither
  //     and the encode moved to the shared present pass, so it no longer needs
  //     the pixel position or the display scale.
  src = src.replace(/fragColor\s*=\s*mh_present\(([\s\S]*?)\);/, (_m, inner) => {
    const list = args(inner).map((a) => a.trim());
    return `return mh_present(${list.slice(0, list.length - 2).join(", ")});`;
  });

  // 11. Put the prose back.
  return src.replace(/(\d+)/g, (_m, i) => comments[Number(i)]);
}

const KIT = [
  "Orb", "MHPalette", "MHLive", "MHState", "MHShape", "MHBody", "MHSurface", "MHDeform",
  "MH_SPREAD", "MH_R", "MH_ETA", "MH_EXT", "MH_TILT", "MH_SCATTER_K",
  "mh_noise3", "mh_palette", "mh_shade", "mh_tier", "mh_lit", "mh_aa",
  "mh_containment", "mh_spin", "mh_roll", "mh_live", "mh_small", "mh_state",
  "mh_drift", "mh_hash1", "mh_flourish", "mh_breath", "mh_shape", "mh_deform",
  "mh_body", "mh_refract", "mh_look", "mh_exit", "mh_haze", "mh_transmit",
  "mh_scatter", "mh_medium", "mh_inside", "mh_key", "mh_surface", "mh_present",
  "mh_paper", "MHBlob", "MH_ISO", "mh_ball",
].join(", ");

await mkdir(OUT, { recursive: true });
for (const style of SPECIES) {
  const text = await readFile(join(IN, `${style}.ts`), "utf8");
  const open = text.indexOf("`");
  const close = text.lastIndexOf("`");
  const header = text.slice(0, text.indexOf("export const")).trimEnd();
  const glsl = text.slice(open + 1, close);

  const wgsl = `${header}

import { ${KIT} } from "../lib/glass.wgsl";

@group(0) @binding(0) var<uniform> orb: Orb;

@fragment
fn fs_main(@location(0) fragUv: vec2f) -> @location(0) vec4f {
    // PORT: uv arrives y-down, which is the convention colorEffect hands Metal,
    // so the point-space position the body normalises against is one scale away
    // and needs no flip. The WebGL port had to invert gl_FragCoord to get here.
    let position = fragUv * orb.resolution / max(orb.pixelScale, 1e-3);
    let taps = i32(orb.taps);
    let tapsHi = i32(orb.tapsHi);
${convert(glsl)}
}
`;
  await writeFile(join(OUT, `${style}.wgsl`), wgsl);
}
console.log(`${SPECIES.length} species translated into ${OUT}`);
