import type { Basket } from "../../types";
import { money } from "../../utils/format";
import { CoverageBadge } from "../../components/ui";
import { MapPin, Check } from "lucide-react";
export function StoreResultCard({
  basket,
  selected,
  best,
  onSelect,
  onDetails,
}: {
  basket: Basket;
  selected: boolean;
  best: boolean;
  onSelect: () => void;
  onDetails: () => void;
}) {
  return (
    <article
      className={"store-card " + (selected ? "selected" : "")}
      data-testid={`store-${basket.store.id}`}
      onClick={onSelect}
    >
      <div className="store-card-top">
        <span
          className={"chain-logo chain-" + basket.store.chain.toLowerCase()}
        >
          {basket.store.chain.slice(0, 5)}
        </span>
        <div className="grow">
          <h3>{basket.store.name}</h3>
          <span className="fine">{basket.store.address}</span>
        </div>
        {best && <span className="best-pill">{basket.rankingMode === "match" ? "Best match" : basket.rankingMode === "price" ? "Best price" : basket.rankingMode === "nearest" ? "Closest" : "Best balance"}</span>}
      </div>
      <div className="store-price">
        <div>
          <span className="fine">
            {basket.total == null ? "Known subtotal" : basket.estimatedPriceItems ? "Estimated basket total" : "Verified basket total"}
          </span>
          <strong>{basket.estimatedPriceItems ? "~" : ""}{money(basket.total ?? (basket.pricedItems > 0 ? basket.knownSubtotal : null))}</strong>
        </div>
        <div className="store-coverage">
          <span>
            {basket.pricedItems}/{basket.itemCount} items priced
          </span>
          <div className="coverage-track">
            <span style={{ width: `${basket.coveragePercent}%` }} />
          </div>
        </div>
      </div>
      <CoverageBadge coverage={basket.coverage} />
      {!!basket.assortmentUnconfirmedItems && <p className="fine">{basket.assortmentUnconfirmedItems} suggested items · availability to check</p>}
      <p className="fine">{basket.exactMatches ?? 0} exact · {basket.substituteMatches ?? 0} alternatives · {basket.estimatedPriceItems ?? 0} estimates · {basket.missingItems ?? basket.unmatchedItems} missing</p>
      {!!basket.estimatedPriceItems && basket.priceLow != null && <p className="fine">Expected range {money(basket.priceLow)}–{money(basket.priceHigh)}</p>}
      <div className="store-meta">
        <span>
          <MapPin size={14} />
          {basket.store.distanceKm.toFixed(1)} km straight-line
        </span>
        <span>
          {basket.store.synthetic ? "Synthetic fixture" : basket.planningEstimateItems ? "Observed + estimated prices" : "Source observations"}
        </span>
      </div>
      {basket.savings != null && basket.savings > 0 && (
        <p className="savings-line">
          <Check size={15} />
          Save {money(basket.savings)} vs the comparison baseline
        </p>
      )}
      <div className="store-card-footer">
        <span className="fine">{basket.stockCertainty}</span>
        <button
          className="text-link"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
            onDetails();
          }}
        >
          View basket
        </button>
      </div>
    </article>
  );
}
export function StoreResultsList({
  baskets,
  selectedId,
  onSelect,
  onDetails,
}: {
  baskets: Basket[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onDetails: (id: number) => void;
}) {
  let seenPartial = false;
  return (
    <div className="store-results">
      {baskets.map((b, i) => {
        const divider = b.total == null && !seenPartial;
        if (divider) seenPartial = true;
        return (
          <div key={b.store.id}>
            {divider && (
              <div className="partial-divider">
                <strong>Incomplete baskets</strong>
                <p>These totals can’t be compared with a complete basket.</p>
              </div>
            )}
            <StoreResultCard
              basket={b}
              best={i === 0 && b.total != null}
              selected={selectedId === b.store.id}
              onSelect={() => onSelect(b.store.id)}
              onDetails={() => onDetails(b.store.id)}
            />
          </div>
        );
      })}
    </div>
  );
}
