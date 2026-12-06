import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type L from 'leaflet';

setWorkerUrl(workerUrl);

export function createVectorBasemap() {
  const layer = maplibreGL({
    style: 'https://tiles.openfreemap.org/styles/positron',
    attributionControl: false,
    interactive: false,
  });
  // The adapter can be attached before WebGL initialization throws. Let Leaflet
  // remove that incomplete layer normally so fallback and later navigation work.
  const remove = layer.onRemove.bind(layer);
  layer.onRemove = (map: L.Map) => {
    if (layer.getMaplibreMap()) return remove(map);
    layer.getContainer()?.remove();
    return layer;
  };
  return layer;
}
