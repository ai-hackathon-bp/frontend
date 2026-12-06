import { useEffect, useId, useRef, useState } from "react";
import { Ellipsis, Pencil, ReceiptText, SlidersHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import type { ListItem, Product } from "../../types";
import { ErrorState } from "../../components/ui";
import { ProductOffer, ProductOfferDetails } from "../../components/ProductOffer";
import { MapBottomSheet } from "../map/MapBottomSheet";
import "./ProductActions.css";

export function ProductActions({ item, listId, busy, onChoose, onPolicy, policyError }: {
  item: ListItem; listId: string; busy: boolean;
  onChoose: (product: Product) => void; onPolicy: (allowed: boolean) => void; policyError: unknown;
}) {
  const [panel, setPanel] = useState<"edit" | "price" | "preferences" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const alternatives = item.alternatives?.filter(p => p.id !== item.productId) ?? [];
  useEffect(() => {
    if (!menuOpen) return;
    function dismiss(event: Event) {
      if (!root.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); setMenuOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);
  function openPanel(next: "price" | "preferences") {
    trigger.current?.focus();
    setMenuOpen(false); setPanel(next);
  }
  return <div className="product-actions" ref={root}>
    <button type="button" className="icon-button" aria-label={`Edit product for ${item.rawText}`} title="Edit product" aria-haspopup="dialog" disabled={busy}
      onClick={() => { setMenuOpen(false); setPanel("edit"); }}><Pencil size={18}/></button>
    {item.product && <>
      <button type="button" className="icon-button" ref={trigger} aria-label={`More options for ${item.rawText}`} title="More options"
        aria-expanded={menuOpen} aria-controls={menuOpen ? menuId : undefined} onClick={() => setMenuOpen(value => !value)}><Ellipsis size={21}/></button>
      {menuOpen && <div className="product-options" id={menuId} role="group" aria-label="Product options">
        <button type="button" onClick={() => openPanel("price")}><ReceiptText size={17}/>Price details</button>
        <button type="button" onClick={() => openPanel("preferences")}><SlidersHorizontal size={17}/>Matching preferences</button>
      </div>}
    </>}
    {panel && <MapBottomSheet title={panel === "edit" ? "Choose a product" : panel === "price" ? "Price details" : "Matching preferences"} onClose={() => setPanel(null)}>
      {panel === "edit" && <div className="product-alternatives">
        {alternatives.map(product => <div key={product.id} className="priced-alternative">
          <strong>{product.name}</strong>
          <ProductOffer product={product}/>
          <button type="button" className="button secondary small" disabled={busy} onClick={() => { setPanel(null); onChoose(product); }}>Choose this product</button>
        </div>)}
        {!alternatives.length && <p className="fine">No alternatives for this item yet.</p>}
        <Link className="text-link" to={`/shopping/${listId}/review`}>Edit item</Link>
      </div>}
      {panel === "price" && item.product && <ProductOfferDetails product={item.product}/>}
      {panel === "preferences" && <>
        <label className="substitution-toggle"><input type="checkbox" checked={item.substitutionAllowed ?? (!item.brandHint && !item.explicitChoice)} disabled={busy}
          onChange={event => onPolicy(event.target.checked)}/>Allow similar products at each store</label>
        <p className="fine">Your dietary requirements and requested product type always apply.</p>
        {item.explanation && <p className="fine">{item.explanation}</p>}
        {policyError && <ErrorState error={policyError}/>}
      </>}
    </MapBottomSheet>}
  </div>;
}
