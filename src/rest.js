// Shared by the 2D drawing, the 3D model and the laundry drum, so all three
// agree on where each part pivots.

// Resting centre and angle of a shape, matching how its physics body is built.
export function restOf(s) {
  if (s.kind === 'circle') return { c: s.c, angle: 0 };
  if (s.kind === 'bar') {
    return {
      c: [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2],
      angle: Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]),
    };
  }
  const [p, q, r] = s.pts;
  return { c: [(p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3], angle: 0 };
}
