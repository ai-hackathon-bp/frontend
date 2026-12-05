import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { ProductPicker } from "../receipts/ReceiptReview";
import { Link } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { api } from "../../api/client";
import type { ShoppingList, ListItem } from "../../types";
import {
  PageTitle,
  Stepper,
  Loading,
  ErrorState,
  Notice,
  ProductIcon,
} from "../../components/ui";
export const editBody = (list: ShoppingList, items: ListItem[]) => ({
  title: list.title,
  version: list.version,
  items: items.map((i) => ({
    ...i,
    confirmed: true,
    productId: i.productId ?? null,
  })),
});
export default function Review() {
  const { id } = useParams();
  const q = useQuery({
    queryKey: ["list", id],
    queryFn: () => api<ShoppingList>(`/shopping-lists/${id}`),
  });
  return q.data ? (
    <Editor key={q.data.version} list={q.data} />
  ) : q.error ? (
    <ErrorState error={q.error} retry={() => q.refetch()} />
  ) : (
    <Loading />
  );
}
export function Editor({ list }: { list: ShoppingList }) {
  const [version, setVersion] = useState(list.version);
  const draftKey = "basket-review-" + list.id + "-" + version;
  const [items, setItems] = useState<ListItem[]>(() => {
    try {
      return (
        JSON.parse(sessionStorage.getItem(draftKey) || "null") || list.items
      );
    } catch {
      return list.items;
    }
  });
  useEffect(() => {
    sessionStorage.setItem(draftKey, JSON.stringify(items));
  }, [items, draftKey]);
  const nav = useNavigate();
  const qc = useQueryClient();
  const location = useLocation();
  const save = useMutation({
    mutationFn: async () => {
      const saved = await api<ShoppingList>(
        `/shopping-lists/${list.id}`,
        "PATCH",
        editBody({ ...list, version }, items),
      );
      sessionStorage.removeItem(draftKey);
      setVersion(saved.version);
      setItems(saved.items);
      return api<ShoppingList>(
        `/shopping-lists/${list.id}/resolve-products`,
        "POST",
      );
    },
    onSuccess: (d) => {
      sessionStorage.removeItem(draftKey);
      qc.setQueryData(["list", String(d.id)], d);
      nav(`/shopping/${d.id}/preferences`);
    },
  });
  function patch(index: number, change: Partial<ListItem>) {
    setItems(items.map((x, i) => (i === index ? { ...x, ...change } : x)));
  }
  return (
    <div className="narrow">
      <Link className="back-link" to="/">
        ← Your shopping list
      </Link>
      <p className="journey-step">01 / YOUR BASKET</p>
      <PageTitle eyebrow="A QUICK DOUBLE-CHECK" title="Your shopping basket">
        Check your items before we find the best prices.
      </PageTitle>
      {(list.extraction?.warning || location.state?.warning) && (
        <Notice>{list.extraction?.warning || location.state.warning}</Notice>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="panel list-editor">
          {items.map((item, index) => (
            <div className="edit-item" key={item.id ?? `new-${index}`}>
              <ProductIcon category={item.categoryId || item.intent} />
              <div className="edit-name">
                <label>
                  Shopping item
                  <input
                    aria-label={`Item ${index + 1}`}
                    value={item.rawText}
                    required
                    onChange={(e) =>
                      patch(index, {
                        rawText: e.target.value,
                        intent: e.target.value,
                        productId: null,
                      })
                    }
                  />
                </label>
                {item.matchType === "PURCHASE_HISTORY" && (
                  <p className="fine">
                    Your usual choice · based on your previous purchases
                  </p>
                )}
                <details>
                  <summary>Edit product & preferences</summary>
                  <ProductPicker
                    value={item.productId}
                    label={`Product ${index + 1}`}
                    onChange={(p) =>
                      patch(index, {
                        productId: p?.id || null,
                        rawText: p?.name || item.rawText,
                      })
                    }
                  />
                  <label>
                    Brand
                    <input
                      value={item.brandHint || ""}
                      placeholder="Any brand"
                      onChange={(e) =>
                        patch(index, {
                          brandHint: e.target.value,
                          productId: null,
                        })
                      }
                    />
                  </label>
                  <label>
                    Requirements
                    <input
                      value={item.dietaryConstraints || ""}
                      placeholder="e.g. sugar-free"
                      onChange={(e) =>
                        patch(index, {
                          dietaryConstraints: e.target.value,
                          productId: null,
                        })
                      }
                    />
                  </label>
                </details>
              </div>
              <label className="quantity">
                Quantity
                <div className="quantity-stepper">
                  <button
                    type="button"
                    aria-label={`Decrease quantity ${index + 1}`}
                    onClick={() =>
                      patch(index, {
                        quantity: Math.max(0.001, item.quantity - 1),
                      })
                    }
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="0.001"
                    max="100000"
                    step="any"
                    required
                    aria-label={`Quantity ${index + 1}`}
                    value={item.quantity}
                    onChange={(e) =>
                      patch(index, { quantity: Number(e.target.value) })
                    }
                  />
                  <button
                    type="button"
                    aria-label={`Increase quantity ${index + 1}`}
                    onClick={() =>
                      patch(index, { quantity: item.quantity + 1 })
                    }
                  >
                    +
                  </button>
                </div>
              </label>
              <label className="unit">
                Unit
                <select
                  aria-label={`Unit ${index + 1}`}
                  value={item.unit}
                  onChange={(e) => patch(index, { unit: e.target.value })}
                >
                  <option value="PIECE">piece</option>
                  <option value="L">L</option>
                  <option value="ML">ml</option>
                  <option value="KG">kg</option>
                  <option value="G">g</option>
                </select>
              </label>
              <button
                className="icon-button"
                type="button"
                aria-label={`Remove ${item.rawText}`}
                onClick={() => setItems(items.filter((_, i) => i !== index))}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="text-link add-item"
            onClick={() =>
              setItems([
                ...items,
                {
                  rawText: "",
                  intent: "",
                  quantity: 1,
                  unit: "PIECE",
                  brandHint: null,
                  dietaryConstraints: "",
                  confirmed: false,
                  productId: null,
                  alternatives: [],
                },
              ])
            }
          >
            <Plus size={18} />
            Add item
          </button>
        </div>
        <div className="sticky-actions">
          <p>{items.length} items in your basket</p>
          <button className="button" disabled={!items.length || save.isPending}>
            {save.isPending ? "Saving…" : "Continue"}
          </button>
        </div>
      </form>
      {save.error && <ErrorState error={save.error} />}
    </div>
  );
}
