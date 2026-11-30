// The heart's beat, shared by the drawing and the 3D model so they keep time
// together. Lub-dub, then a rest. After a spin it races for a few seconds and
// then settles back to its resting pace.

const CYCLE = 1251;   // ms per beat at rest: the double thump, then a rest
let phase = 0, last = null;
let rush = 0, rushAt = 0;   // extra speed (1 = twice as fast) and when it started

const HOLD = 2500, EASE = 4000;   // ms at full speed, then ms to settle

// How fast the heart runs right now, as a multiple of its resting pace.
function rate(now) {
  const t = now - rushAt;
  if (t < HOLD) return 1 + rush;
  const k = Math.min(1, (t - HOLD) / EASE);
  return 1 + rush * (1 - k * k * (3 - 2 * k));
}

// The heart's size now, as a scale on its radius. Safe to call from several
// render loops: time only moves forward.
export function beat(now) {
  if (last === null) last = now;
  if (now > last) { phase = (phase + (now - last) * rate(now)) % CYCLE; last = now; }
  const bump = (c, w, h) => Math.max(0, 1 - Math.abs(phase - c) / w) * h;
  return 1 + bump(110, 110, 0.22) + bump(385, 110, 0.14);
}

// A spin got the heart going: bigger spins, faster heart (up to about 2.2x).
export function excite(laps = 1) {
  const now = performance.now();
  rush = Math.max(rate(now) - 1, Math.min(1.2, 0.6 + 0.15 * laps));
  rushAt = now;
}
