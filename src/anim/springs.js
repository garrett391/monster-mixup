// Damped springs that stay calm at any time step. Everything a monster does passes through these,
// so an interrupted move flows into the next one instead of popping.
export function spring(s, goal, hz, damp, dt) {
  const w = 6.2832 * hz;
  s.v = (s.v + dt * w * w * (goal - s.x)) / (1 + 2 * damp * w * dt + w * w * dt * dt);
  s.x += s.v * dt;
  return s.x;
}

export function spring3(p, v, goal, hz, damp, dt) {
  const w = 6.2832 * hz,
    d = 1 / (1 + 2 * damp * w * dt + w * w * dt * dt),
    k = dt * w * w;
  v.x = (v.x + k * (goal.x - p.x)) * d;
  v.y = (v.y + k * (goal.y - p.y)) * d;
  v.z = (v.z + k * (goal.z - p.z)) * d;
  p.x += v.x * dt;
  p.y += v.y * dt;
  p.z += v.z * dt;
}

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);
