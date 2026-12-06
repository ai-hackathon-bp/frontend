import { describe, expect, it } from 'vitest';
import type { Basket } from '../../types';
import { priceMarkerIds } from './markerVisibility';
import { markerPrice } from './ShoppingMap';

const basket = (id: number, total: number | null): Basket => ({
  store: { id, name: `Shop ${id}`, chain: 'Test', address: 'Test', latitude: 47.5, longitude: 19, distanceKm: id / 10, synthetic: true },
  total, knownSubtotal: total ?? 100, confirmedSubtotal: total ?? 100, pricedItems: total == null ? 1 : 3,
  itemCount: 3, estimatedPriceItems: 0, lines: [], coverage: total == null ? 'PARTIAL_OR_UNKNOWN' : 'FULL_MATCH',
  depositTotal: 0, matchedItems: 3, unmatchedItems: 0, uncertainItems: 0, preferenceMatches: 0, coveragePercent: 100,
  stockCertainty: '', priceFreshness: '', savings: null,
});
const separate = (b: Basket) => ({ x: b.store.id * 200, y: 0 });
const visible = () => true;

describe('Map deal prominence', () => {
  it('shows the lowest complete prices at overview, never a cheaper partial subtotal', () => {
    const baskets = [basket(1, null), ...Array.from({ length: 10 }, (_, i) => basket(i + 2, 2000 - i * 100))];
    const original = [...baskets];
    expect([...priceMarkerIds(baskets, 13, 1, separate, visible)]).toEqual([11, 10, 9, 8]);
    expect(baskets).toEqual(original);
  });
  it('reveals more prices on zoom without promoting an expensive selected dot', () => {
    const baskets = Array.from({ length: 12 }, (_, i) => basket(i + 1, 1000 + i * 100));
    expect(priceMarkerIds(baskets, 13, 12, separate, visible).has(12)).toBe(false);
    expect(priceMarkerIds(baskets, 15, 12, separate, visible).has(12)).toBe(true);
  });
  it('avoids overlapping prices and gives an eligible selection collision priority', () => {
    const baskets = [basket(1, 1000), basket(2, 1100), basket(3, 1200)];
    const positions = (b: Basket) => ({ x: b.store.id === 3 ? 250 : 0, y: 0 });
    expect([...priceMarkerIds(baskets, 13, null, positions, visible)]).toEqual([1, 3]);
    expect([...priceMarkerIds(baskets, 13, 2, positions, visible)]).toEqual([2, 3]);
  });
  it('chooses prices in the current viewport', () => {
    expect([...priceMarkerIds([basket(1, 1000), basket(2, 2000)], 13, null, separate, b => b.store.id === 2)]).toEqual([2]);
  });
  it('preserves estimated, partial and unknown price meaning when dots expand', () => {
    expect(markerPrice({ ...basket(1, 1000), estimatedPriceItems: 1 })).toMatch(/^~/);
    expect(markerPrice(basket(1, null))).toMatch(/^Partial · /);
    expect(markerPrice({ ...basket(1, null), pricedItems: 0, knownSubtotal: 0 })).toBe('Price unknown');
  });
});
