import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  CircleMarker,
} from "react-leaflet";
import L from "leaflet";
import type { Basket } from "../../types";
import { money } from "../../utils/format";
import { CoverageBadge } from "../../components/ui";
function FollowSelection({ basket }: { basket: Basket | undefined }) {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (map.getContainer().clientWidth) {
        map.invalidateSize();
        if (basket)
          map.panTo([basket.store.latitude, basket.store.longitude], {
            animate: false,
          });
      }
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, basket]);
  useEffect(() => {
    if (basket)
      map.panTo([basket.store.latitude, basket.store.longitude], {
        animate: true,
        duration: 0.3,
      });
  }, [basket, map]);
  return null;
}
export function StoreMarkerPopup({
  basket,
  onDetails,
}: {
  basket: Basket;
  onDetails: () => void;
}) {
  return (
    <div className="marker-popup">
      <strong>{basket.store.name}</strong>
      <p>
        {basket.total == null && basket.pricedItems > 0 ? "Known subtotal: " : ""}
        {basket.estimatedPriceItems ? "~" : ""}{money(basket.total ?? (basket.pricedItems > 0 ? basket.knownSubtotal : null))}
      </p>
      <CoverageBadge coverage={basket.coverage} />
      <p>Stock not verified.</p>
      {!!basket.assortmentUnconfirmedItems && <p>Includes suggested products with unconfirmed shop availability.</p>}
      <button className="button small" onClick={onDetails}>
        View basket
      </button>
    </div>
  );
}
export function StorePriceMarker({
  basket,
  selected,
  onSelect,
  onDetails,
}: {
  basket: Basket;
  selected: boolean;
  onSelect: () => void;
  onDetails: () => void;
}) {
  const icon = L.divIcon({
    className: "price-marker-wrap",
    html: `<span class="price-marker ${basket.coverage.toLowerCase()} ${selected ? "selected" : ""}">${basket.total == null && basket.pricedItems > 0 ? "Partial · " : ""}${basket.estimatedPriceItems ? "~" : ""}${money(basket.total ?? (basket.pricedItems > 0 ? basket.knownSubtotal : null))}</span>`,
    iconSize: [144, 38],
    iconAnchor: [72, 19],
  });
  return (
    <Marker
      position={[basket.store.latitude, basket.store.longitude]}
      icon={icon}
      title={`${basket.store.name}: ${basket.coverage}`}
      eventHandlers={{ click: onSelect }}
    >
      <Popup>
        <StoreMarkerPopup basket={basket} onDetails={onDetails} />
      </Popup>
    </Marker>
  );
}
export function ShoppingMap({
  baskets,
  selectedId,
  onSelect,
  onDetails,
  center,
}: {
  baskets: Basket[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onDetails: () => void;
  center: [number, number];
}) {
  const [tileError, setTileError] = useState(false);
  const selected = baskets.find((b) => b.store.id === selectedId);
  return (
    <div className="shopping-map">
      {tileError && (
        <div className="map-offline" role="status">
          Map tiles are unavailable. All baskets remain available in the list.
        </div>
      )}
      <MapContainer
        center={center}
        zoom={14}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          url={
            import.meta.env.VITE_MAP_TILE_URL ||
            "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          }
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{ tileerror: () => setTileError(true) }}
        />
        <CircleMarker
          center={center}
          radius={7}
          pathOptions={{
            color: "#fff",
            weight: 3,
            fillColor: "#3461b5",
            fillOpacity: 1,
          }}
        >
          <Popup>Your search location</Popup>
        </CircleMarker>
        {baskets.map((b) => (
          <StorePriceMarker
            key={b.store.id}
            basket={b}
            selected={b.store.id === selectedId}
            onSelect={() => onSelect(b.store.id)}
            onDetails={onDetails}
          />
        ))}
        <FollowSelection basket={selected} />
      </MapContainer>
      <div className="map-legend">
        <span>
          <i className="green" />
          Complete prices
        </span>
        <span>
          <i className="yellow" />
          Estimated / partial
        </span>
        <span>
          <i className="red" />
          Confirmed missing
        </span>
      </div>
    </div>
  );
}
