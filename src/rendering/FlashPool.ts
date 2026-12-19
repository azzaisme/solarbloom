/** Leave room for persistent chain origins and growth markers during cosmetic bursts. */
export class FlashPool<T extends { active: boolean }> {
  peak = 0;
  skipped = 0;
  private warned = false;
  constructor(private slots: T[], private reserved: number) {}

  get live() {
    return this.slots.reduce((n, f) => n + Number(f.active), 0);
  }

  take(marker = false) {
    const live = this.live;
    if (!this.warned && live + 1 >= this.slots.length - this.reserved) {
      console.warn('[TileFx] approaching flash capacity', live, this.slots.length);
      this.warned = true;
    }
    if (live >= this.slots.length - (marker ? 0 : this.reserved)) {
      this.skipped++;
      return undefined;
    }
    this.peak = Math.max(this.peak, live + 1);
    return this.slots.find(f => !f.active);
  }
}
