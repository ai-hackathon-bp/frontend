import type { Basket } from "../../types";

/** Price prominence uses complete basket cost, never a partial subtotal. */
export function priceMarkerIds(baskets: Basket[], zoom: number, selectedId: number | null,
  project: (basket: Basket) => { x: number; y: number }, visible: (basket: Basket) => boolean): Set<number> {
  const budget = zoom < 14 ? 4 : zoom < 15 ? 8 : zoom < 16 ? 16 : zoom < 17 ? 32 : zoom < 18 ? 64 : Infinity;
  const ranked = baskets.filter(visible).filter(b => zoom >= 15 || b.total != null)
    .sort((a, b) => (a.total ?? Infinity) - (b.total ?? Infinity) || a.store.distanceKm - b.store.distanceKm || a.store.id - b.store.id).slice(0, budget);
  // Selection wins collisions only inside its zoom tier.
  ranked.sort((a, b) => Number(b.store.id === selectedId) - Number(a.store.id === selectedId));
  const positions: {x: number; y: number}[] = [], result = new Set<number>();
  for (const basket of ranked) {
    const p = project(basket);
    if (positions.some(q => Math.abs(p.x - q.x) < 144 && Math.abs(p.y - q.y) < 48)) continue;
    positions.push(p); result.add(basket.store.id);
  }
  return result;
}
