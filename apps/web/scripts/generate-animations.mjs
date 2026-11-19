// Generates the sample Lottie animations in public/animations (TKT-090).
//
// They are ORIGINAL work made for LittleSteps by this script: plain vector shapes with simple
// keyframes, so there is no third-party artwork and no licence to track beyond the project's own
// (docs/ASSET_LICENSES.md). Run `pnpm --filter @littlesteps/web animations:generate` to rebuild
// them; the output is committed. Colours are Lottie's 0-1 floats copied from the child palette
// in styles/tokens.css (rainbow, sticker and sky colours).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "animations");
mkdirSync(OUT, { recursive: true });

const YELLOW = [1, 0.824, 0.247, 1];
const ORANGE = [1, 0.624, 0.11, 1];
const WHITE = [1, 1, 1, 1];
const CLOUD = [0.78, 0.9, 1, 1];
const INK = [0.169, 0.169, 0.227, 1];
const VIOLET = [0.557, 0.357, 1, 1];
const PINK = [1, 0.62, 0.78, 1];

const still = (k) => ({ a: 0, k });
/** Animated value: `frames` is [[time, value], ...]; values are arrays. Smooth easing between. */
const anim = (frames) => ({
  a: 1,
  k: frames.map(([t, s], index) => {
    const dims = s.length;
    const ease = (v) => Array(dims).fill(v);
    return index === frames.length - 1
      ? { t, s }
      : { t, s, i: { x: ease(0.5), y: ease(1) }, o: { x: ease(0.5), y: ease(0) } };
  }),
});
/** A jump: hold the value until the next frame. */
const hold = (t, s) => ({ t, s, h: 1 });

const transform = ({ p = [0, 0], s = [100, 100], r = 0, o = 100, a = [0, 0] } = {}) => ({
  ty: "tr",
  p: p.a === 1 ? p : still(p),
  a: still(a),
  s: s.a === 1 ? s : still(s),
  r: typeof r === "number" ? still(r) : r,
  o: typeof o === "number" ? still(o) : o,
  sk: still(0),
  sa: still(0),
});
const fill = (c) => ({ ty: "fl", c: still(c), o: still(100), r: 1, nm: "Fill" });
const stroke = (c, w) => ({
  ty: "st",
  c: still(c),
  o: still(100),
  w: still(w),
  lc: 2,
  lj: 2,
  nm: "Stroke",
});
const circle = (d) => ({ ty: "el", p: still([0, 0]), s: still([d, d]), d: 1, nm: "Circle" });
const ellipse = (w, h) => ({ ty: "el", p: still([0, 0]), s: still([w, h]), d: 1, nm: "Ellipse" });
const star = (points, outer, inner) => ({
  ty: "sr",
  sy: 1,
  d: 1,
  pt: still(points),
  p: still([0, 0]),
  r: still(0),
  ir: still(inner),
  is: still(0),
  or: still(outer),
  os: still(0),
  nm: "Star",
});
const group = (items, tr, nm = "Group") => ({ ty: "gr", it: [...items, tr], nm });

let layerIndex = 0;
const layer = (name, shapes, ip, op) => ({
  ddd: 0,
  ind: ++layerIndex,
  ty: 4,
  nm: name,
  sr: 1,
  ks: {
    o: still(100),
    r: still(0),
    p: still([0, 0, 0]),
    a: still([0, 0, 0]),
    s: still([100, 100, 100]),
  },
  ao: 0,
  shapes,
  ip,
  op,
  st: 0,
  bm: 0,
});

const lottie = (name, frames, layers) => ({
  v: "5.7.0",
  fr: 30,
  ip: 0,
  op: frames,
  w: 200,
  h: 200,
  nm: name,
  ddd: 0,
  assets: [],
  layers,
});

// 1. Star burst: a star pops in and spins; six sparks fly outwards and fade. Plays once (1.2 s).
function starBurst() {
  layerIndex = 0;
  const frames = 36;
  const sparks = Array.from({ length: 6 }, (_, n) => {
    const angle = (n / 6) * Math.PI * 2;
    const to = [100 + Math.cos(angle) * 85, 100 + Math.sin(angle) * 85];
    return layer(
      `Spark ${n + 1}`,
      [
        group(
          [circle(10), fill(n % 2 ? ORANGE : PINK)],
          transform({
            p: anim([
              [8, [100, 100]],
              [30, to],
            ]),
            s: anim([
              [8, [60, 60]],
              [30, [100, 100]],
            ]),
            o: anim([
              [8, [100]],
              [34, [0]],
            ]),
          }),
          "Spark",
        ),
      ],
      0,
      frames,
    );
  });
  const centre = layer(
    "Star",
    [
      group(
        [star(5, 42, 18), fill(YELLOW)],
        transform({
          p: [100, 100],
          s: anim([
            [0, [0, 0]],
            [12, [135, 135]],
            [20, [100, 100]],
            [frames, [100, 100]],
          ]),
          r: anim([
            [0, [-30]],
            [20, [0]],
          ]),
        }),
        "Star",
      ),
    ],
    0,
    frames,
  );
  return lottie("Star burst", frames, [...sparks, centre]);
}

// 2. Clouds: two soft clouds drift across, and the loop has no seam. 8 s.
function clouds() {
  layerIndex = 0;
  const frames = 240;
  const cloud = (name, y, scale, startX) => {
    const travel =
      startX === -70
        ? anim([
            [0, [-70]],
            [frames, [270]],
          ])
        : null;
    const x = travel ?? {
      a: 1,
      k: [
        {
          t: 0,
          s: [startX],
          i: { x: [1], y: [1] },
          o: { x: [0], y: [0] },
        },
        hold(120, [270]),
        {
          t: 121,
          s: [-70],
          i: { x: [1], y: [1] },
          o: { x: [0], y: [0] },
        },
        { t: frames, s: [startX] },
      ],
    };
    // The first cloud also moves evenly (linear), so the loop point matches.
    if (travel) {
      travel.k[0].i = { x: [1], y: [1] };
      travel.k[0].o = { x: [0], y: [0] };
    }
    const puffs = group([circle(46), fill(CLOUD)], transform({ p: [0, 0] }), "Puff A");
    const puffB = group([circle(60), fill(CLOUD)], transform({ p: [32, -8] }), "Puff B");
    const puffC = group([circle(44), fill(CLOUD)], transform({ p: [64, 4] }), "Puff C");
    const base = group([ellipse(110, 30), fill(CLOUD)], transform({ p: [32, 16] }), "Base");
    const l = layer(name, [puffs, puffB, puffC, base], 0, frames);
    // Position the layer: animate x, fix y, scale the whole cloud.
    l.ks.p = {
      a: 1,
      k: x.k.map((frame) => {
        const out = { ...frame, s: [frame.s[0], y, 0] };
        if (frame.i) out.i = { x: [1, 1, 1], y: [1, 1, 1] };
        if (frame.o) out.o = { x: [0, 0, 0], y: [0, 0, 0] };
        return out;
      }),
      l: 2,
    };
    l.ks.p.k = l.ks.p.k.map((frame) => frame);
    l.ks.s = still([scale, scale, 100]);
    return l;
  };
  return lottie("Clouds", frames, [
    cloud("Cloud near", 120, 90, 100),
    cloud("Cloud far", 55, 60, -70),
  ]);
}

// 3. Pip bob: the mascot bobs, squashes a little and blinks. Loops every 3 s.
function pipBob() {
  layerIndex = 0;
  const frames = 90;
  const eye = (x) =>
    group(
      [circle(11), fill(INK)],
      transform({
        p: [x, -6],
        s: anim([
          [0, [100, 100]],
          [58, [100, 100]],
          [62, [100, 10]],
          [66, [100, 100]],
          [frames, [100, 100]],
        ]),
      }),
      "Eye",
    );
  const smile = {
    ty: "gr",
    it: [
      {
        ty: "sh",
        ks: still({
          i: [
            [0, 0],
            [-4, 8],
          ],
          o: [
            [4, 8],
            [0, 0],
          ],
          v: [
            [-13, 8],
            [13, 8],
          ],
          c: false,
        }),
        nm: "Smile",
      },
      stroke(INK, 4),
      transform(),
    ],
    nm: "Smile",
  };
  // In Lottie the first shape in a group is drawn on top, so the face goes before the body.
  const body = group([circle(96), fill(ORANGE)], transform({ p: [0, 0] }), "Body");
  const pip = group(
    [smile, eye(-17), eye(17), body],
    transform({
      p: anim([
        [0, [100, 104]],
        [45, [100, 92]],
        [frames, [100, 104]],
      ]),
      s: anim([
        [0, [104, 96]],
        [45, [97, 103]],
        [frames, [104, 96]],
      ]),
    }),
    "Pip",
  );
  return lottie("Pip bob", frames, [layer("Pip", [pip], 0, frames)]);
}

// 4. Sparkles: three four-point sparkles twinkle one after another. Loops every 2 s.
function sparkles() {
  layerIndex = 0;
  const frames = 60;
  const one = (name, x, y, start, colour) =>
    layer(
      name,
      [
        group(
          [star(4, 26, 6), fill(colour)],
          transform({
            p: [x, y],
            s: anim(
              start === 0
                ? [
                    [0, [0, 0]],
                    [10, [110, 110]],
                    [20, [0, 0]],
                    [frames, [0, 0]],
                  ]
                : [
                    [0, [0, 0]],
                    [start, [0, 0]],
                    [start + 10, [110, 110]],
                    [start + 20, [0, 0]],
                    [frames, [0, 0]],
                  ],
            ),
            r: anim([
              [0, [0]],
              [frames, [90]],
            ]),
          }),
          "Sparkle",
        ),
      ],
      0,
      frames,
    );
  return lottie("Sparkles", frames, [
    one("Sparkle 1", 55, 70, 0, YELLOW),
    one("Sparkle 2", 140, 55, 18, VIOLET),
    one("Sparkle 3", 105, 140, 36, WHITE),
  ]);
}

const files = {
  "star-burst": starBurst(),
  clouds: clouds(),
  "pip-bob": pipBob(),
  sparkles: sparkles(),
};
for (const [name, data] of Object.entries(files)) {
  const json = JSON.stringify(data);
  writeFileSync(join(OUT, `${name}.json`), json);
  process.stdout.write(`${name}.json  ${json.length} bytes\n`);
}
