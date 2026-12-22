// Keeps the game smooth: if frames come late the picture gets a little softer, if there is time to spare it sharpens.
export class Quality {
  constructor(apply, start = 1) {
    this.apply = apply;
    this.k = start;
    this.sum = 0;
    this.n = 0;
    this.calm = 0;
  }

  sample(dt) {
    if (dt > 0.2) return; // came back from another tab
    this.sum += dt;
    if (++this.n < 45) return;
    const ms = (this.sum / this.n) * 1000;
    this.sum = this.n = 0;
    if (ms > 21 && this.k > 0.5) {
      this.calm = 0;
      this.k = Math.max(0.5, this.k * (ms > 34 ? 0.78 : 0.88));
      this.apply(this.k);
    } else if (ms < 17.2 && this.k < 1) {
      if (++this.calm > 7) {
        this.calm = 0;
        this.k = Math.min(1, this.k * 1.08);
        this.apply(this.k);
      }
    } else this.calm = 0;
  }
}
