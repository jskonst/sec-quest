/** A deliberate single-pointer tap: no navigation until the pointer lifts.
 * Coordinates are CSS pixels, independent of canvas resolution or camera. */
export class TouchTap {
  private contacts = new Set<number>();
  private candidate: { id: number; x: number; y: number } | null = null;
  private readonly tolerance: number;
  constructor(tolerance = 10) { this.tolerance = tolerance; }
  begin(id: number, x: number, y: number): void {
    this.contacts.add(id);
    this.candidate = this.contacts.size === 1 ? { id, x, y } : null;
  }
  move(id: number, x: number, y: number): void {
    const c = this.candidate;
    if (c?.id === id && Math.hypot(x - c.x, y - c.y) > this.tolerance) this.candidate = null;
  }
  end(id: number, x: number, y: number): boolean {
    this.move(id, x, y);
    const tap = this.contacts.size === 1 && this.contacts.has(id) && this.candidate?.id === id;
    this.contacts.delete(id);
    if (this.candidate?.id === id) this.candidate = null;
    return tap;
  }
  cancel(id: number): void {
    if (this.contacts.delete(id)) this.candidate = null;
  }
  reset(): void {
    this.contacts.clear();
    this.candidate = null;
  }
}
