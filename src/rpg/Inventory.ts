import { ITEM_LIST, type ItemId } from './items';

export type InventorySnapshot = ReadonlyMap<ItemId, number>;

export class Inventory {
  private counts = new Map<ItemId, number>();

  clear(): void {
    this.counts.clear();
  }

  count(id: ItemId): number {
    return this.counts.get(id) ?? 0;
  }

  add(id: ItemId, n = 1): void {
    this.counts.set(id, this.count(id) + n);
  }

  /** Removes one if available. */
  take(id: ItemId): boolean {
    const n = this.count(id);
    if (n <= 0) return false;
    this.counts.set(id, n - 1);
    return true;
  }

  snapshot(): InventorySnapshot {
    return new Map(this.counts);
  }

  restore(s: InventorySnapshot): void {
    this.counts = new Map(s);
  }

  entries(): { id: ItemId; count: number }[] {
    return ITEM_LIST.map((d) => ({ id: d.id, count: this.count(d.id) }));
  }
}
