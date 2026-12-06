import { useEffect, useRef } from "react";
import { ArrowUpRight, MapPin, ShoppingBasket, Sparkles } from "lucide-react";
import type { Basket } from "../../types";
import { money } from "../../utils/format";

export function StoreResultCard({ basket, selected, best, onSelect, onDetails }: {
  basket: Basket; selected: boolean; best: boolean; onSelect: () => void; onDetails: () => void;
}) {
  const name = basket.store.name.includes(" · ") ? basket.store.name.split(" · ").slice(1).join(" · ") : basket.store.name;
  return <article className={`store-card ${selected ? "selected" : ""}`} data-testid={`store-${basket.store.id}`}>
    <button className="store-select" onClick={onSelect} aria-pressed={selected} aria-label={`Select ${basket.store.name}`} aria-describedby={`store-summary-${basket.store.id}`}>
      <span className="store-card-top">
        <span className="chain-logo">{basket.store.chain.slice(0, 5)}</span>
        <span className="store-identity"><span className="store-chain">{basket.store.chain}</span><span className="store-name">{name}</span></span>
        {best && <span className="best-pill" title="Top recommendation"><Sparkles size={13}/> Top pick</span>}
      </span>
      <span className="store-price"><strong>{basket.estimatedPriceItems ? "~" : ""}{money(basket.total ?? (basket.pricedItems > 0 ? basket.knownSubtotal : null))}</strong><span>{basket.total == null ? "Known subtotal" : "basket total"}</span></span>
      <span className="store-card-facts">
        <span title="Straight-line distance"><MapPin size={14}/>{basket.store.distanceKm.toFixed(1)} km</span>
        <span aria-label={`${basket.pricedItems}/${basket.itemCount} items priced`} title="Items with a price"><ShoppingBasket size={14}/>{basket.pricedItems}/{basket.itemCount}</span>
        {basket.store.synthetic && <span className="store-demo">Demo</span>}
      </span>
    </button>
    <span id={`store-summary-${basket.store.id}`} className="sr-only">{basket.estimatedPriceItems ? "Estimated " : ""}{basket.total == null ? "Known subtotal " : "Basket total "}{money(basket.total ?? (basket.pricedItems > 0 ? basket.knownSubtotal : null))}. {basket.pricedItems} of {basket.itemCount} items priced. {basket.store.distanceKm.toFixed(1)} km away.</span>
    <button className="store-details icon-button" aria-label={`View basket at ${basket.store.name}`} title={`View basket at ${basket.store.name}`} onClick={() => {onSelect(); onDetails();}}><ArrowUpRight size={20}/></button>
  </article>;
}

export function StoreResultsList({ baskets, selectedId, onSelect, onDetails, viewMode }: {
  viewMode?: "map" | "list"; baskets: Basket[]; selectedId: number | null; onSelect: (id: number) => void; onDetails: (id: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function revealSelection() {
      const list = ref.current, card = list?.querySelector<HTMLElement>(`[data-testid="store-${selectedId}"]`);
      if (!list || !card || !list.clientHeight) return;
      const container = list.getBoundingClientRect(), row = card.getBoundingClientRect();
      const delta = row.top < container.top ? row.top - container.top - 4 : row.bottom > container.bottom ? row.bottom - container.bottom + 4 : 0;
      if (delta) list.scrollBy?.({top: delta, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
    }
    revealSelection();
    if (!ref.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(revealSelection);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [selectedId, baskets, viewMode]);
  let seenPartial = false;
  return <div className="store-results" ref={ref} aria-label="Nearby store results">
    {baskets.map((basket, i) => {
      const divider = basket.total == null && !seenPartial;
      if (divider) seenPartial = true;
      return <div key={basket.store.id}>{divider && <div className="partial-divider">Incomplete baskets</div>}
        <StoreResultCard basket={basket} selected={basket.store.id === selectedId} best={i === 0 && basket.total != null} onSelect={() => onSelect(basket.store.id)} onDetails={() => onDetails(basket.store.id)}/>
      </div>;
    })}
  </div>;
}
