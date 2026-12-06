import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const VECTOR_ATTRIBUTION = '<a href="https://openfreemap.org/">OpenFreeMap</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> · ' + OSM_ATTRIBUTION;

export function Basemap({ onUnavailable }: { onUnavailable: (value: boolean) => void }) {
  const map = useMap();
  useEffect(() => {
    let disposed = false;
    let raster: L.TileLayer | undefined;
    let vector: L.MaplibreGL | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const tileUrl = import.meta.env.VITE_MAP_TILE_URL || OSM_URL;
    const element = map.getContainer();

    function removeVector() {
      clearTimeout(timeout);
      resizeObserver?.disconnect();
      if (vector) {
        vector.remove();
        vector = undefined;
        map.attributionControl?.removeAttribution(VECTOR_ATTRIBUTION);
      }
    }
    function fallback() {
      if (disposed || raster) return;
      removeVector();
      element.dataset.basemap = 'raster';
      raster = L.tileLayer(tileUrl, { attribution: OSM_ATTRIBUTION, maxZoom: 19 })
        .on('tileerror', () => onUnavailable(true)).addTo(map);
    }
    // Existing custom raster deployments keep their chosen provider. The old
    // default OSM URL is now the fallback for the simplified vector basemap.
    if (tileUrl !== OSM_URL) fallback();
    else {
      element.dataset.basemap = 'loading';
      timeout = setTimeout(fallback, 12000);
      import('./vectorBasemap').then(({ createVectorBasemap }) => {
        if (disposed || raster) return;
        try {
          vector = createVectorBasemap();
          vector.addTo(map);
          map.attributionControl?.addAttribution(VECTOR_ATTRIBUTION);
          const gl = vector.getMaplibreMap();
          // Leaflet resizes the padded layer after the window resize event;
          // MapLibre must resize its canvas to those final dimensions as well.
          resizeObserver = new ResizeObserver(() => gl.resize());
          resizeObserver.observe(vector.getContainer());
          const fail = () => queueMicrotask(fallback);
          gl.on('error', fail);
          gl.on('webglcontextlost', fail);
          gl.once('load', () => {
            if (disposed || raster) return;
            clearTimeout(timeout);
            element.dataset.basemap = 'positron';
            onUnavailable(false);
          });
        } catch { fallback(); }
      }).catch(fallback);
    }
    return () => {
      disposed = true;
      removeVector();
      raster?.remove();
      delete element.dataset.basemap;
    };
  }, [map, onUnavailable]);
  return null;
}
