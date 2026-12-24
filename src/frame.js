// One clock for everything that moves. Several things can change the figure in
// the same frame (the orbit, a spin, the parts gliding, the page's own window
// changing size); each asks for a frame here, and whatever has to be drawn is
// drawn once, after all of them have had their say.

let queue = new Map();   // id -> callback, for the next frame
let running = null;      // the ones being called right now
let raf = 0, ids = 0;
const enders = [];

function tick(now) {
  raf = 0;
  running = queue;
  queue = new Map();
  for (const [id, cb] of running) {
    running.delete(id);
    try { cb(now); } catch (e) { setTimeout(() => { throw e; }); }   // one failing must not stop the rest
  }
  running = null;
  for (const end of enders) end(now);
}

// Make sure a frame is coming, with nothing in particular to do in it.
export function wake() { if (!raf) raf = requestAnimationFrame(tick); }

// The same contract as requestAnimationFrame and cancelAnimationFrame.
export function frame(cb) {
  queue.set(++ids, cb);
  wake();
  return ids;
}
export function cancelFrame(id) {
  queue.delete(id);
  running?.delete(id);
}

// Called at the end of every frame, once all its callbacks have run.
export function onFrameEnd(cb) { enders.push(cb); }
