// Small spring helpers. All are frame-rate independent.

/** Critically damped spring (exact step). state = { x, v } */
export function critical(state, target, omega, dt) {
  const x0 = state.x - target;
  const v0 = state.v;
  const e = Math.exp(-omega * dt);
  const k = (v0 + omega * x0) * dt;
  state.x = target + (x0 + k) * e;
  state.v = (v0 - omega * k) * e;
}

/** Under-damped spring around 0 (the click "touch" on the paper), integrated in small sub-steps. */
export function underdamped(state, omega, zeta, dt) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const a = -omega * omega * state.x - 2 * zeta * omega * state.v;
    state.v += a * h;
    state.x += state.v * h;
  }
}

/** Exponential approach with time constant tau (seconds). */
export function approach(current, target, dt, tau) {
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}

export const settled = (state, target = 0, eps = 0.01) => Math.abs(state.x - target) < eps && Math.abs(state.v) < eps * 10;
