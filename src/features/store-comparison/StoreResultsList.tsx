import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { ArrowUpRight, MapPin, ShoppingBasket, Sparkles, ChevronDown } from "lucide-react";
import { StoreListSkeleton } from "../../components/LoadingSkeleton";
import type { Basket } from "../../types";
import { ProductIcon } from "../../components/ui";
import { money, packageLabel } from "../../utils/format";

export function StoreResultCard({ basket, selected, best, onSelect, onDetails }: {
  basket: Basket; selected: boolean; best: boolean; onSelect: () => void; onDetails: () => void;
}) {
  const name = basket.store.name.includes(" · ") ? basket.store.name.split(" · ").slice(1).join(" · ") : basket.store.name;
  return <article className={`store-card ${selected ? "selected" : ""}`} data-testid={`store-${basket.store.id}`}>
    <div className="store-card-summary">
    <button className="store-select" onClick={onSelect} aria-pressed={selected} aria-expanded={selected} aria-controls={selected ? `store-items-${basket.store.id}` : undefined} aria-label={`Select ${basket.store.name}`} aria-describedby={`store-summary-${basket.store.id}`}>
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
        <ChevronDown className="store-chevron" size={16} aria-hidden="true"/>
      </span>
    </button>
    <span id={`store-summary-${basket.store.id}`} className="sr-only">{basket.estimatedPriceItems ? "Estimated " : ""}{basket.total == null ? "Known subtotal " : "Basket total "}{money(basket.total ?? (basket.pricedItems > 0 ? basket.knownSubtotal : null))}. {basket.pricedItems} of {basket.itemCount} items priced. {basket.store.distanceKm.toFixed(1)} km away.</span>
    <button className="store-details icon-button" aria-label={`View basket at ${basket.store.name}`} title={`View basket at ${basket.store.name}`} onClick={() => {onSelect(); onDetails();}}><ArrowUpRight size={20}/></button>
    </div>
    {selected && <section id={`store-items-${basket.store.id}`} className="store-items" aria-label={`Basket items at ${basket.store.name}`}>
      <div className="store-items-heading"><ShoppingBasket size={14}/><span>Basket items</span><span>{basket.lines.length}</span></div>
      {basket.lines.length ? <ul className="store-item-list" tabIndex={0} aria-label={`Items and prices at ${basket.store.name}`}>
        {basket.lines.map(line => <li key={line.itemId}>
          <ProductIcon category={line.product?.categoryId || "other"}/>
          <span className="store-item-name"><strong>{line.product?.name || line.rawText || line.intent}</strong>
            <small>{line.product ? (line.variableWeight ? `${line.packages} ${line.product.packageUnit.toLowerCase()}` : `${line.packages || "?"} × ${packageLabel(line.product)}`) : "No product match"}</small>
          </span>
          <span className="store-item-price" aria-label={`${line.priceStatus === "ESTIMATED" ? "Estimated " : ""}${money(line.lineTotal)}`}>
            {line.priceStatus === "ESTIMATED" && line.lineTotal != null ? "~" : ""}{line.lineTotal == null ? "Unknown" : money(line.lineTotal)}
          </span>
        </li>)}
      </ul> : <p className="store-items-empty">Item details unavailable.</p>}
    </section>}
  </article>;
}

export function StoreResultsList({ baskets, selectedId, onSelect, onDetails, viewMode, selectionChange, loading = false }: {
  loading?: boolean; selectionChange?: number; viewMode?: "map" | "list"; baskets: Basket[]; selectedId: number | null; onSelect: (id: number) => void; onDetails: (id: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const next = new Map<string, number>();
    list.querySelectorAll<HTMLElement>('[data-result-id]').forEach(row => {
      const id = row.dataset.resultId!, top = row.offsetTop, previous = positions.current.get(id);
      if (previous != null && previous !== top && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        row.animate?.([{transform: `translateY(${previous - top}px)`}, {transform: 'translateY(0)'}], {duration: 260, easing: 'ease-out'});
      next.set(id, top);
    });
    positions.current = next;
  }, [baskets]);
  useEffect(() => {
    function revealSelection() {
      const list = ref.current, card = list?.querySelector<HTMLElement>(`[data-testid="store-${selectedId}"]`);
      if (!list || !card || !list.clientHeight) return;
      const container = list.getBoundingClientRect(), row = card.getBoundingClientRect();
      const delta = row.height > container.height - 8 || row.top < container.top + 4 ? row.top - container.top - 4 : row.bottom > container.bottom - 4 ? row.bottom - container.bottom + 4 : 0;
      if (delta) list.scrollBy?.({top: delta, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
    }
    revealSelection();
    if (!ref.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(revealSelection);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [selectedId, viewMode, selectionChange]);
  let seenPartial = false;
  return <div className="store-results" ref={ref} aria-label="Nearby store results">
    {baskets.map((basket, i) => {
      const divider = basket.total == null && !seenPartial;
      if (divider) seenPartial = true;
      return <div key={basket.store.id} className="store-result-entry" data-result-id={basket.store.id} style={{"--arrival-delay": `${Math.min(i, 6) * 25}ms`} as CSSProperties}>{divider && <div className="partial-divider">Incomplete baskets</div>}
        <StoreResultCard basket={basket} selected={basket.store.id === selectedId} best={i === 0 && basket.total != null} onSelect={() => onSelect(basket.store.id)} onDetails={() => onDetails(basket.store.id)}/>
      </div>;
    })}
    {loading && <StoreListSkeleton count={baskets.length ? 1 : 3}/>}
  </div>;
}
