// Scale only while moving. A slow gesture or a short GPU stall must not
// leave a stationary view blurred until the next page load.
export class Resolution {
  constructor(small, capture) {
    this.small = small;
    this.capture = capture;
  }
  resize(width, height, pixelRatio) {
    const dpr = Math.min(pixelRatio, this.small ? 1.5 : 2);
    const budget = this.small ? 1480000 : 3690000;
    this.full = this.capture ? dpr : Math.min(dpr, Math.sqrt(budget / (width * height)));
    this.floor = Math.min(.8, this.full);
    this.sample(0, false);
  }
  sample(seconds, active) {
    if (!active || this.capture) {
      this.slow = this.fast = 0;
      this.moving = this.full;
      return this.full;
    }
    // Ignore pauses between input events. Only consecutive samples can
    // resize the buffer, with a longer recovery interval for stability.
    this.slow = seconds > .04 && seconds < .35 ? this.slow + 1 : 0;
    this.fast = seconds > 0 && seconds < .023 ? this.fast + 1 : 0;
    if (this.slow >= 9) {
      this.moving = Math.max(this.floor, this.moving * .8);
      this.slow = 0;
    } else if (this.fast >= 90) {
      this.moving = Math.min(this.full, this.moving * 1.1);
      this.fast = 0;
    }
    return this.moving;
  }
}
