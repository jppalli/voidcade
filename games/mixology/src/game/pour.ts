/** Tunable pouring feel. Rates are in ml per second. */
export const POUR = {
  /** Flow the moment you press. A quick tap releases roughly 2 ml. */
  minRate: 14,
  /** Flow after holding for `rampTime`. */
  maxRate: 38,
  rampTime: 1.5,
  /** How fast the flow follows the target while held and after release (per second). */
  attack: 30,
  release: 10,
} as const;

/** Target flow after holding for `held` seconds: starts gentle, speeds up the longer you hold. */
export function rateAt(held: number): number {
  const k = Math.min(1, Math.max(0, held / POUR.rampTime));
  const eased = 1 - (1 - k) * (1 - k);
  return POUR.minRate + (POUR.maxRate - POUR.minRate) * eased;
}

/** Smoothed flow of one bottle: holds ramp up, releases taper off with a little drip. */
export class Flow {
  /** Current flow in ml/s. */
  flow = 0;
  held = 0;
  holding = false;

  press(): void {
    if (!this.holding) this.held = 0;
    this.holding = true;
  }

  release(): void {
    this.holding = false;
  }

  /** Stops at once, for example when the glass is full. */
  cut(): void {
    this.holding = false;
    this.flow = 0;
  }

  get active(): boolean {
    return this.holding || this.flow > 0.05;
  }

  /** Advances time and returns the millilitres that left the bottle. */
  step(dt: number): number {
    if (this.holding) this.held += dt;
    const target = this.holding ? rateAt(this.held) : 0;
    const k = target > this.flow ? POUR.attack : POUR.release;
    this.flow += (target - this.flow) * (1 - Math.exp(-k * dt));
    if (!this.holding && this.flow < 0.05) this.flow = 0;
    return this.flow * dt;
  }
}
