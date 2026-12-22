// Keeps the game smooth: if frames come late the picture gets a little softer, if there is time to spare it sharpens.
// Phones saving their battery only draw 30 pictures a second whatever we do; that is noticed and left alone.
const BATCH = 45;

export class Quality {
  constructor(apply, start = 1) {
    this.apply = apply;
    this.k = this.start = start;
    this.rest();
    this.calm = 0;
    this.useless = 0;
    this.before = 0;
    this.capped = false;
  }

  // Ignore the next moment: something is loading.
  rest(frames = 90) {
    this.skip = frames;
    this.sum = this.n = 0;
  }

  set(k) {
    this.k = k;
    this.apply(k);
    this.rest(6);
  }

  sample(dt) {
    if (dt > 0.2) return; // came back from another tab
    if (this.skip > 0) {
      this.skip--;
      return;
    }
    this.sum += dt;
    if (++this.n < BATCH) return;
    const ms = (this.sum / this.n) * 1000;
    this.sum = this.n = 0;
    if (this.capped && ms < 36) return;
    if (ms > 21 && this.k > 0.5) {
      this.calm = 0;
      if (this.before && ms > this.before * 0.93) this.useless++;
      else this.useless = 0;
      this.before = ms;
      if (this.useless >= 2 && ms > 31 && ms < 36) {
        this.capped = true; // softer pictures did not help: this is a speed limit, not a struggle
        this.set(this.start);
        return;
      }
      this.set(Math.max(0.5, this.k * (ms > 34 ? 0.78 : 0.88)));
    } else if (ms < 17.2 && this.k < 1) {
      this.before = 0;
      if (++this.calm > 5) {
        this.calm = 0;
        this.set(Math.min(1, this.k * 1.08));
      }
    } else {
      this.calm = 0;
      this.before = 0;
    }
  }
}
