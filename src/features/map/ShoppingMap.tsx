import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents, CircleMarker, Circle, Polygon } from "react-leaflet";
import { LocateFixed, MapPinOff } from "lucide-react";
import L from "leaflet";
import type { Basket } from "../../types";
import { money } from "../../utils/format";
import { priceMarkerIds } from "./markerVisibility";

export function markerPrice(basket: Basket) {
  return `${basket.total == null && basket.pricedItems > 0 ? "Partial · " : ""}${basket.estimatedPriceItems ? "~" : ""}${money(basket.total ?? (basket.pricedItems > 0 ? basket.knownSubtotal : null))}`;
}

function StorePriceMarker({ basket, selected, expanded, onSelect }: {
  basket: Basket; selected: boolean; expanded: boolean; onSelect: () => void;
}) {
  const label = markerPrice(basket);
  const icon = useMemo(() => L.divIcon({
    className: `deal-marker ${expanded ? "is-price" : "is-dot"} ${selected ? "is-selected" : ""}`,
    html: expanded ? `<span class="price-marker ${selected ? "selected" : ""}">${label}</span>` : '<span class="price-dot"></span>',
    iconSize: expanded ? [140, 44] : [44, 44], iconAnchor: expanded ? [70, 22] : [22, 22],
  }), [expanded, selected, label]);
  return <Marker position={[basket.store.latitude, basket.store.longitude]} icon={icon}
    title={`${basket.store.name}: ${label}`} zIndexOffset={selected ? 2000 : expanded ? 1000 : 0}
    ref={marker => {
      const el = marker?.getElement();
      if (el) { el.dataset.storeId = String(basket.store.id); el.setAttribute("aria-label", `${basket.store.name}: ${label}`); el.setAttribute("aria-pressed", String(selected)); }
    }} eventHandlers={{
      click: onSelect,
      keydown: e => {
        if (e.originalEvent.key === "Enter" || e.originalEvent.key === " ") {
          L.DomEvent.stop(e.originalEvent); onSelect();
        }
      },
    }} />;
}

// A geodesic ring keeps the mask aligned with Leaflet's metre-based search circle.
function searchBoundary(lat: number, lng: number, radiusKm: number): L.LatLngTuple[] {
  const radians = Math.PI / 180, distance = radiusKm * 1000 / 6371000;
  const latitude = lat * radians, longitude = lng * radians;
  return Array.from({length: 128}, (_, i) => {
    const bearing = i * 2 * Math.PI / 128;
    const y = Math.asin(Math.sin(latitude) * Math.cos(distance) + Math.cos(latitude) * Math.sin(distance) * Math.cos(bearing));
    const x = longitude + Math.atan2(Math.sin(bearing) * Math.sin(distance) * Math.cos(latitude), Math.cos(distance) - Math.sin(latitude) * Math.sin(y));
    return [y / radians, x / radians];
  });
}

function MapContent({ baskets, selectedId, onSelect, center, radiusKm }: {
  baskets: Basket[]; selectedId: number | null; onSelect: (id: number) => void; center: [number, number]; radiusKm: number;
}) {
  const map = useMap();
  const [, refresh] = useState(0);
  useMapEvents({zoomend: () => refresh(v => v + 1), moveend: () => refresh(v => v + 1), resize: () => refresh(v => v + 1)});
  const [lat, lng] = center;
  const boundary = useMemo(() => searchBoundary(lat, lng, radiusKm), [lat, lng, radiusKm]);
  function reset() {
    map.fitBounds(L.latLng(lat, lng).toBounds(radiusKm * 2000), {padding: [32, 32], maxZoom: 15, animate: false});
  }
  useEffect(() => { reset(); }, [map, lat, lng, radiusKm]);
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({pan: false}));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  useEffect(() => {
    const selected = baskets.find(b => b.store.id === selectedId);
    if (selected) map.panInside([selected.store.latitude, selected.store.longitude], {
      padding: [55, 55], animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
  }, [map, baskets, selectedId]);
  const prices = priceMarkerIds(baskets, map.getZoom(), selectedId,
    b => map.latLngToContainerPoint([b.store.latitude, b.store.longitude]),
    b => map.getBounds().contains([b.store.latitude, b.store.longitude]));
  const outer = map.getBounds().pad(1);
  return <>
    <Polygon className="search-radius-mask" interactive={false} smoothFactor={0}
      positions={[[outer.getNorthWest(), outer.getNorthEast(), outer.getSouthEast(), outer.getSouthWest()], boundary]}
      pathOptions={{stroke: false, fillColor: "#163629", fillOpacity: .24, fillRule: "evenodd"}} />
    <Circle className="search-radius" center={center} radius={radiusKm * 1000} interactive={false}
      pathOptions={{color: "#285b46", weight: 1.5, opacity: .5, fill: false, dashArray: "5 7"}} />
    <CircleMarker className="search-center" center={center} radius={6} interactive={false} pathOptions={{color: "#fff", weight: 3, fillColor: "#285b46", fillOpacity: 1}} />
    {baskets.map(b => <StorePriceMarker key={b.store.id} basket={b} expanded={prices.has(b.store.id)} selected={b.store.id === selectedId} onSelect={() => onSelect(b.store.id)}/>)}
    <div className="map-reset-control" ref={el => { if (el) L.DomEvent.disableClickPropagation(el); }}><button type="button" className="icon-button" onClick={e => {e.stopPropagation(); reset();}} aria-label="Show search area" title="Show search area"><LocateFixed size={19}/></button></div>
  </>;
}

export function ShoppingMap({ baskets, selectedId, onSelect, center, radiusKm }: {
  baskets: Basket[]; selectedId: number | null; onSelect: (id: number) => void; center: [number, number]; radiusKm: number;
}) {
  const [tileError, setTileError] = useState(false);
  return <div className="shopping-map" aria-label={`Shop map, ${radiusKm} km search radius`}>
    {tileError && <div className="map-offline" role="status"><MapPinOff size={16}/> Map unavailable · shops still listed</div>}
    <MapContainer center={center} zoom={13} scrollWheelZoom style={{height: "100%", width: "100%"}}>
      <TileLayer url={import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png"}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' eventHandlers={{tileerror: () => setTileError(true)}} />
      <MapContent baskets={baskets} selectedId={selectedId} onSelect={onSelect} center={center} radiusKm={radiusKm}/>
    </MapContainer>
    <div className="map-hint"><span className="hint-pill"/><span>Best deals</span><i/> Zoom for more prices</div>
  </div>;
}
