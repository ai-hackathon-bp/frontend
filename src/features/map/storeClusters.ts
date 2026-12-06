import type { Basket } from '../../types';

export interface StoreCluster {
  key: string;
  baskets: Basket[];
  representative: Basket;
  x: number;
  y: number;
}

/** Join nearby world-pixel points, including across grid edges. As zoom grows,
 * distances grow and connections disappear, so groups only split. The grid
 * accelerates neighbor lookup; it does not define cluster boundaries. */
export function clusterStores(baskets: Basket[], zoom: number,
  project: (basket: Basket) => { x: number; y: number }): StoreCluster[] {
  const radius = 48;
  const points = [...baskets].sort((a, b) => a.store.id - b.store.id).map(basket => ({ basket, ...project(basket) }));
  const parent = points.map((_, i) => i), grid = new Map<string, number[]>();
  function root(i: number): number {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  }
  points.forEach((point, i) => {
    const gx = Math.floor(point.x / radius), gy = Math.floor(point.y / radius);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const j of grid.get(`${gx + dx}:${gy + dy}`) ?? []) {
        if (Math.hypot(point.x - points[j].x, point.y - points[j].y) < radius) parent[root(i)] = root(j);
      }
    }
    const key = `${gx}:${gy}`;
    grid.set(key, [...(grid.get(key) ?? []), i]);
  });
  const groups = new Map<number, StoreCluster>();
  points.forEach(({ basket, x, y }, i) => {
    const key = root(i), cluster = groups.get(key);
    if (!cluster) groups.set(key, { key: `${Math.floor(zoom)}:${basket.store.id}`, baskets: [basket], representative: basket, x, y });
    else {
      const count = cluster.baskets.length;
      cluster.x = (cluster.x * count + x) / (count + 1);
      cluster.y = (cluster.y * count + y) / (count + 1);
      cluster.baskets.push(basket);
      // A low partial subtotal must never advertise a cheap complete basket.
      if ((basket.total ?? Infinity) < (cluster.representative.total ?? Infinity)) cluster.representative = basket;
    }
  });
  return [...groups.values()];
}

/** Expand co-located shops with non-overlapping 44 px hit targets. Larger
 * groups use a compact grid instead of an ever-growing circle. */
export function expandedClusterPoints(cluster: StoreCluster) {
  const count = cluster.baskets.length, columns = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / columns);
  return cluster.baskets.map((basket, i) => {
    if (count > 8) return { basket, x: cluster.x + (i % columns - (columns - 1) / 2) * 52, y: cluster.y + (Math.floor(i / columns) - (rows - 1) / 2) * 52 };
    const radius = Math.max(60, count * 68 / (2 * Math.PI)), angle = 2 * Math.PI * i / count - Math.PI / 2;
    return { basket, x: cluster.x + Math.cos(angle) * radius, y: cluster.y + Math.sin(angle) * radius };
  });
}
