import { describe, expect, it } from 'vitest';
import type { Basket } from '../../types';
import { clusterStores, expandedClusterPoints } from './storeClusters';

const basket = (id: number, x: number, y: number, total: number | null): Basket => ({
  store: { id, name: `Shop ${id}`, chain: 'Fixture', address: '', latitude: y, longitude: x, distanceKm: 1, synthetic: true },
  total, knownSubtotal: total ?? 1, confirmedSubtotal: total ?? 1, pricedItems: 1, itemCount: 1, lines: [],
  coverage: total == null ? 'PARTIAL_OR_UNKNOWN' : 'FULL_MATCH', depositTotal: 0, matchedItems: 1,
  unmatchedItems: 0, uncertainItems: 0, preferenceMatches: 0, coveragePercent: 100, stockCertainty: '', priceFreshness: '', savings: null,
});
const points = (b: Basket) => ({ x: b.store.longitude, y: b.store.latitude });

describe('Store clusters', () => {
  it('represents every shop once, groups nearby points and keeps distant shops separate', () => {
    const baskets = [basket(3, 300, 20, 2000), basket(2, 30, 20, 1200), basket(1, 10, 20, 1000)];
    const before = [...baskets];
    const clusters = clusterStores(baskets, 13, points);
    expect(clusters.map(c => c.baskets.map(b => b.store.id))).toEqual([[1, 2], [3]]);
    expect(clusters[0].x).toBe(20);
    expect(baskets).toEqual(before);
    expect(clusterStores([...baskets].reverse(), 13, points)).toEqual(clusters);
  });
  it('splits the same geographical group as world pixels scale with zoom', () => {
    const baskets = [basket(1, 10, 10, 1000), basket(2, 30, 10, 1200), basket(3, 50, 10, 1400)];
    expect(clusterStores(baskets, 12, points)).toHaveLength(1);
    const zoomed = clusterStores(baskets, 14, b => ({ x: points(b).x * 4, y: points(b).y * 4 }));
    expect(zoomed).toHaveLength(3);
    expect(zoomed.flatMap(c => c.baskets.map(b => b.store.id))).toEqual([1, 2, 3]);
  });
  it('uses the cheapest complete basket, excluding apparently cheaper partial subtotals', () => {
    const cluster = clusterStores([basket(1, 10, 10, null), basket(2, 20, 10, 2000), basket(3, 30, 10, 1500)], 13, points)[0];
    expect(cluster.representative.store.id).toBe(3);
    expect(cluster.baskets).toHaveLength(3);
  });
  it('groups points across spatial grid boundaries even at maximum zoom', () => {
    expect(clusterStores([basket(1, 47, 47, 1000), basket(2, 49, 49, 2000)], 19, points)[0].baskets).toHaveLength(2);
  });
  it('gives co-located shops separate, reachable positions when expanded', () => {
    const cluster = clusterStores(Array.from({ length: 12 }, (_, i) => basket(i + 1, 10, 10, 1000)), 19, points)[0];
    const spread = expandedClusterPoints(cluster);
    expect(spread).toHaveLength(12);
    for (let i = 0; i < spread.length; i++) for (let j = i + 1; j < spread.length; j++) {
      expect(Math.max(Math.abs(spread[i].x - spread[j].x), Math.abs(spread[i].y - spread[j].y))).toBeGreaterThanOrEqual(44);
    }
  });
});
