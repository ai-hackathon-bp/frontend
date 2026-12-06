import { Fragment, useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, useMap, useMapEvents, CircleMarker, Circle, Polygon, Polyline } from "react-leaflet";
import { LocateFixed, MapPinOff } from "lucide-react";
import L from "leaflet";
import type { Basket } from "../../types";
import { money } from "../../utils/format";
import { priceMarkerIds } from "./markerVisibility";
import { Basemap } from "./Basemap";
import { clusterStores, expandedClusterPoints, type StoreCluster } from "./storeClusters";

export function markerPrice(basket: Basket) {
  return `${basket.total == null && basket.pricedItems > 0 ? "Partial · " : ""}${basket.estimatedPriceItems ? "~" : ""}${money(basket.total ?? (basket.pricedItems > 0 ? basket.knownSubtotal : null))}`;
}

function StorePriceMarker({ basket, selected, expanded, onSelect, position }: {
  position?: L.LatLngExpression; basket: Basket; selected: boolean; expanded: boolean; onSelect: () => void;
}) {
  const label = markerPrice(basket);
  const icon = useMemo(() => L.divIcon({
    className: `deal-marker ${expanded ? "is-price" : "is-dot"} ${selected ? "is-selected" : ""}`,
    html: expanded ? `<span class="price-marker ${selected ? "selected" : ""}">${label}</span>` : '<span class="price-dot"></span>',
    iconSize: expanded ? [140, 44] : [44, 44], iconAnchor: expanded ? [70, 22] : [22, 22],
  }), [expanded, selected, label]);
  function describeMarker(marker: L.Marker | null) {
    const el = marker?.getElement();
    if (el) { el.dataset.storeId = String(basket.store.id); el.setAttribute("aria-label", `${basket.store.name}: ${label}`); el.setAttribute("aria-pressed", String(selected)); }
  }
  return <Marker position={position ?? [basket.store.latitude, basket.store.longitude]} icon={icon}
    title={`${basket.store.name}: ${label}`} zIndexOffset={selected ? 2000 : expanded ? 1000 : 0}
    ref={describeMarker} eventHandlers={{
      add: e => describeMarker(e.target),
      click: onSelect,
      keydown: e => {
        if (e.originalEvent.key === "Enter" || e.originalEvent.key === " ") {
          L.DomEvent.stop(e.originalEvent); onSelect();
        }
      },
    }} />;
}

function ClusterMarker({ cluster, position, selected, showPrice, maxZoom, onExpand }: {
  cluster: StoreCluster; position: L.LatLngExpression; selected: boolean; showPrice: boolean; maxZoom: boolean; onExpand: () => void;
}) {
  const count = cluster.baskets.length;
  const price = cluster.representative.total != null ? markerPrice(cluster.representative) : null;
  const label = `${count} shops${price ? ` · From ${price}` : ""}. ${maxZoom ? "Separate overlapping shops" : "Zoom in to see shops"}`;
  const icon = useMemo(() => L.divIcon({
    className: `deal-cluster ${showPrice ? "has-price" : ""} ${selected ? "is-selected" : ""}`,
    html: showPrice && price ? `<span class="cluster-price"><span><small>from</small>${price}</span><b>${count}</b></span>` : `<span class="cluster-count">${count}</span>`,
    iconSize: showPrice ? [140, 44] : [44, 44], iconAnchor: showPrice ? [70, 22] : [22, 22],
  }), [showPrice, price, selected, count]);
  function describeMarker(marker: L.Marker | null) {
    const el = marker?.getElement();
    if (el) {
      el.dataset.clusterKey = cluster.key; el.dataset.count = String(count);
      el.dataset.storeIds = cluster.baskets.map(b => b.store.id).join(' ');
      el.setAttribute('aria-label', label); el.setAttribute('aria-pressed', String(selected));
    }
  }
  return <Marker position={position} icon={icon} title={label} zIndexOffset={selected ? 2000 : 500}
    ref={describeMarker} eventHandlers={{ add: e => describeMarker(e.target), click: onExpand, keydown: e => {
      if (e.originalEvent.key === "Enter" || e.originalEvent.key === " ") { L.DomEvent.stop(e.originalEvent); onExpand(); }
    }}}/>;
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
  const [expandedCluster, setExpandedCluster] = useState<string | null>(null);
  useMapEvents({zoomstart: () => setExpandedCluster(null), click: () => setExpandedCluster(null), zoomend: () => refresh(v => v + 1), moveend: () => refresh(v => v + 1), resize: () => refresh(v => v + 1)});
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
  const zoom = Math.floor(map.getZoom());
  const clusters = clusterStores(baskets, zoom, b => map.project([b.store.latitude, b.store.longitude], zoom));
  const positions = new Map(clusters.map(c => [c.representative.store.id, map.unproject([c.x, c.y], zoom)]));
  const selectedCluster = clusters.find(c => c.baskets.some(b => b.store.id === selectedId));
  const prices = priceMarkerIds(clusters.map(c => c.representative), zoom, selectedCluster?.representative.store.id ?? null,
    b => map.latLngToContainerPoint(positions.get(b.store.id)!), b => map.getBounds().contains(positions.get(b.store.id)!));
  function expand(cluster: StoreCluster) {
    if (zoom >= map.getMaxZoom()) { setExpandedCluster(cluster.key); return; }
    const bounds = L.latLngBounds(cluster.baskets.map(b => [b.store.latitude, b.store.longitude]));
    const nextZoom = Math.min(map.getMaxZoom(), Math.max(zoom + 1, map.getBoundsZoom(bounds, false, L.point(120, 120))));
    map.setView(bounds.getCenter(), nextZoom, {animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches});
  }
  const outer = map.getBounds().pad(1);
  return <>
    <Polygon className="search-radius-mask" interactive={false} smoothFactor={0}
      positions={[[outer.getNorthWest(), outer.getNorthEast(), outer.getSouthEast(), outer.getSouthWest()], boundary]}
      pathOptions={{stroke: false, fillColor: "#132d52", fillOpacity: .24, fillRule: "evenodd"}} />
    <Circle className="search-radius" center={center} radius={radiusKm * 1000} interactive={false}
      pathOptions={{color: "#2563eb", weight: 1.5, opacity: .5, fill: false, dashArray: "5 7"}} />
    <CircleMarker className="search-center" center={center} radius={6} interactive={false} pathOptions={{color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1}} />
    {clusters.map(cluster => {
      const position = positions.get(cluster.representative.store.id)!;
      if (cluster.baskets.length === 1) {
        const b = cluster.representative;
        return <StorePriceMarker key={`shop-${b.store.id}`} basket={b} expanded={prices.has(b.store.id)} selected={b.store.id === selectedId} onSelect={() => onSelect(b.store.id)}/>;
      }
      if (cluster.key === expandedCluster && zoom >= map.getMaxZoom()) return <Fragment key={cluster.key}>
        {expandedClusterPoints(cluster).map(({basket: b, x, y}) => {
          const point = map.unproject([x, y], zoom);
          return <Fragment key={b.store.id}>
            <Polyline positions={[[b.store.latitude, b.store.longitude], point]} interactive={false} pathOptions={{color: '#2563eb', weight: 1, opacity: .5}}/>
            <StorePriceMarker basket={b} position={point} expanded={false} selected={b.store.id === selectedId} onSelect={() => onSelect(b.store.id)}/>
          </Fragment>;
        })}
      </Fragment>;
      return <ClusterMarker key={cluster.key} cluster={cluster} position={position} selected={cluster.baskets.some(b => b.store.id === selectedId)}
        showPrice={cluster.representative.total != null && prices.has(cluster.representative.store.id)} maxZoom={zoom >= map.getMaxZoom()} onExpand={() => expand(cluster)}/>;
    })}
    <div className="map-reset-control" ref={el => { if (el) L.DomEvent.disableClickPropagation(el); }}><button type="button" className="icon-button" onClick={e => {e.stopPropagation(); reset();}} aria-label="Show search area" title="Show search area"><LocateFixed size={19}/></button></div>
  </>;
}

export function ShoppingMap({ baskets, selectedId, onSelect, center, radiusKm }: {
  baskets: Basket[]; selectedId: number | null; onSelect: (id: number) => void; center: [number, number]; radiusKm: number;
}) {
  const [tileError, setTileError] = useState(false);
  return <div className="shopping-map" aria-label={`Shop map, ${radiusKm} km search radius`}>
    {tileError && <div className="map-offline" role="status"><MapPinOff size={16}/> Map unavailable · shops still listed</div>}
    <MapContainer center={center} zoom={13} minZoom={2} maxZoom={19} maxBounds={[[-85, -Infinity], [85, Infinity]]} maxBoundsViscosity={1} scrollWheelZoom style={{height: "100%", width: "100%"}}>
      <Basemap onUnavailable={setTileError}/>
      <MapContent baskets={baskets} selectedId={selectedId} onSelect={onSelect} center={center} radiusKm={radiusKm}/>
    </MapContainer>
    <div className="map-hint"><span className="hint-pill"/><span>Best deals</span><i/> Zoom to explore</div>
  </div>;
}
