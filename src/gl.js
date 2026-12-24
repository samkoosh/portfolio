// The little bit of WebGL the 3D figure needs (figure3d.js): flat-coloured
// solids, and lines a set number of pixels wide with round ends, seen by an
// orthographic camera. Plus the quaternion sums for turning things.
//
// Quaternions are [x, y, z, w]; vectors are [x, y, z].

export const axisTurn = ([x, y, z], a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
export const times = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  ax * bw + aw * bx + ay * bz - az * by,
  ay * bw + aw * by + az * bx - ax * bz,
  az * bw + aw * bz + ax * by - ay * bx,
  aw * bw - ax * bx - ay * by - az * bz,
];
const undo = ([x, y, z, w]) => [-x, -y, -z, w];
// A vector turned by a quaternion.
export const spinVec = ([x, y, z, w], [vx, vy, vz]) => {
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + y * tz - z * ty, vy + w * ty + z * tx - x * tz, vz + w * tz + x * ty - y * tx];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
export const angleTo = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(dot(a, b))));
// Part way (e: 0 to 1) from one orientation to another, the short way round.
export function slerp(a, b, e) {
  let d = dot(a, b);
  const to = d < 0 ? b.map((v) => -v) : b;
  d = Math.min(1, Math.abs(d));
  const th = Math.acos(d), s = Math.sin(th);
  const ka = s > 1e-6 ? Math.sin((1 - e) * th) / s : 1 - e, kb = s > 1e-6 ? Math.sin(e * th) / s : e;
  const q = a.map((v, i) => v * ka + to[i] * kb), m = Math.hypot(...q);
  return q.map((v) => v / m);
}

// Shared by both shaders: a point of a thing (turned by q, sized, moved to at,
// all as the camera sees them) to its place on the screen.
const PLACE = `#version 300 es
precision highp float;
uniform vec4 q; uniform vec3 at; uniform float size;
uniform vec4 lens;   // scale x, y, then offset x, y
vec4 place(vec3 p) {
  p *= size;
  p += 2.0 * cross(q.xyz, cross(q.xyz, p) + q.w * p) + at;
  return vec4(p.xy * lens.xy + lens.zw, 0.5 - p.z / 2000.0, 1.0);
}
`;
const SOLID_V = `${PLACE}
in vec3 a;
void main() { gl_Position = place(a); }`;
const SOLID_F = `#version 300 es
precision highp float;
uniform vec4 ink; out vec4 o;
void main() { o = ink; }`;
// Each segment is a strip of three quads: a cap, the line, a cap. c.x is the
// side; c.y runs -1, 0 at the start to 1, 2 at the end.
const LINE_V = `${PLACE}
in vec2 c; in vec3 a; in vec3 b;
uniform vec2 screen; uniform float width;
out vec2 uv;
void main() {
  vec4 s = place(a), e = place(b);
  float aspect = screen.x / screen.y;
  vec2 dir = e.xy - s.xy;
  dir.x *= aspect;
  float len = length(dir);
  dir = len > 0.0 ? dir / len : vec2(0.0, 1.0);   // seen end-on: just a dot
  vec2 off = vec2(dir.y, -dir.x) * c.x;
  if (c.y < 0.0) off -= dir;
  if (c.y > 1.0) off += dir;
  off.x /= aspect;
  uv = vec2(c.x, c.y < 0.5 ? c.y - 1.0 : c.y);
  gl_Position = c.y < 0.5 ? s : e;
  gl_Position.xy += off * width / screen.y;
}`;
const LINE_F = `#version 300 es
precision highp float;
uniform vec4 ink; in vec2 uv; out vec4 o;
void main() {
  float past = abs(uv.y) - 1.0;
  if (past > 0.0 && uv.x * uv.x + past * past > 1.0) discard;
  o = ink;
}`;

export function createPainter(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) throw new Error('no WebGL');
  const things = [];   // every solid and set of lines, so they can be made again if the context is lost
  let solid, line, corners;

  function program(vs, fs, attrs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    attrs.forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || 'shader');
    const u = {};
    for (const n of ['q', 'at', 'size', 'lens', 'ink', 'screen', 'width']) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  }
  const buffer = (data) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  };
  function upload(t) {
    t.vao = gl.createVertexArray();
    gl.bindVertexArray(t.vao);
    if (t.line) {
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    }
    buffer(t.data);
    const first = t.line ? 1 : 0;
    for (let i = 0; i < (t.line ? 2 : 1); i++) {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, 3, gl.FLOAT, false, t.line ? 24 : 0, i * 12);
      if (t.line) gl.vertexAttribDivisor(first + i, 1);
    }
  }
  function setup() {
    solid = program(SOLID_V, SOLID_F, ['a']);
    line = program(LINE_V, LINE_F, ['c', 'a', 'b']);
    corners = buffer(new Float32Array([-1, -1, 1, -1, -1, 0, 1, 0, -1, 1, 1, 1, -1, 2, 1, 2]));
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.polygonOffset(1, 1);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    things.forEach(upload);
  }
  setup();
  const add = (pts, isLine) => {
    const t = { line: isLine, data: new Float32Array(pts), count: pts.length / (isLine ? 6 : 3) };
    things.push(t);
    upload(t);
    return t;
  };

  let back = [0, 0, 0, 1], cam = null, lens = [1, 1, 0, 0], current = null;
  function use(prog, at, q, size, color, alpha) {
    const { u } = prog;
    if (current !== prog) {
      current = prog;
      gl.useProgram(prog.p);
      gl.uniform4fv(u.lens, lens);
      if (u.screen) gl.uniform2f(u.screen, cam.width, cam.height);
    }
    const [tx, ty, tz] = cam.target;
    gl.uniform4fv(u.q, times(back, q));
    gl.uniform3fv(u.at, spinVec(back, [at[0] - tx, at[1] - ty, at[2] - tz]));
    gl.uniform1f(u.size, size);
    gl.uniform4f(u.ink, color[0], color[1], color[2], alpha);
    if (alpha < 1) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
  }

  return {
    solid: (tris) => add(tris, false),
    lines: (segs) => add(segs, true),
    // Resizing a canvas throws away its memory and picture, so only when it really changed.
    size(w, h, ratio) {
      const cw = Math.floor(w * ratio), ch = Math.floor(h * ratio);
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      gl.viewport(0, 0, Math.round(w * ratio), Math.round(h * ratio));
    },
    // view: { q, target, width, height (px), left, right, top, bottom (units from the target) }
    begin(view) {
      cam = view;
      back = undo(view.q);
      const w = view.right - view.left, h = view.top - view.bottom;
      lens = [2 / w, 2 / h, -(view.right + view.left) / w, -(view.top + view.bottom) / h];
      current = null;
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    // A solid, `under` the ink: nudged back so the lines on its edges stay whole.
    fill(t, at, q, size, color, alpha, under) {
      use(solid, at, q, size, color, alpha);
      gl.enable(gl.CULL_FACE);
      if (under) gl.enable(gl.POLYGON_OFFSET_FILL); else gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindVertexArray(t.vao);
      gl.drawArrays(gl.TRIANGLES, 0, t.count);
    },
    stroke(t, at, q, size, color, alpha, width) {
      use(line, at, q, size, color, alpha);
      gl.uniform1f(line.u.width, width);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindVertexArray(t.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, t.count);
    },
    onRestored(cb) {
      canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
      canvas.addEventListener('webglcontextrestored', () => { setup(); cb(); });
    },
  };
}
