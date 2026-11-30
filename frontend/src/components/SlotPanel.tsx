import { useMemo, useState } from "react";
import { needsReview, REVIEW_MIN_CONFIDENCE, slotMap } from "../../../shared/slotRules.ts";
import type { Catalog, Visit } from "../../../shared/types.ts";
import { reviewKey, type SlotReview } from "../reviewStore.ts";

export function SlotPanel({
  catalog,
  visit,
  selected,
  reviews,
  onReview,
}: {
  catalog: Catalog;
  visit: Visit;
  selected: { row: number; slot: number } | null;
  reviews: Map<string, SlotReview>;
  onReview: (review: SlotReview | null, key: string) => void;
}) {
  const [query, setQuery] = useState("");
  const observed = selected ? slotMap(visit).get(`${selected.row}:${selected.slot}`) : undefined;
  const key = selected ? reviewKey(visit.visitId, selected.row, selected.slot) : "";
  const review = key ? reviews.get(key) : undefined;
  const open = observed ? needsReview(observed) : false;

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...catalog.products.values()].filter((product) => {
      if (!needle) return true;
      const label = `${product.brand} ${product.variant}`.toLowerCase();
      return (
        label.includes(needle) ||
        product.productId.toLowerCase().includes(needle) ||
        product.manufacturer.toLowerCase().includes(needle)
      );
    });
  }, [catalog, query]);

  if (!selected || !observed) {
    return (
      <aside className="panel">
        <p className="eyebrow">Slot</p>
        <h2>Select a slot</h2>
        <p className="sub">Highlighted slots are under {Math.round(REVIEW_MIN_CONFIDENCE * 100)}% confidence, unreadable, or not in the product master.</p>
      </aside>
    );
  }

  const pos = selected;
  const slot = observed;

  function save(next: SlotReview | null) {
    onReview(next, key);
  }

  return (
    <aside className="panel">
      <p className="eyebrow">Row {pos.row} · slot {pos.slot}</p>
      <h2>{open ? "Needs review" : "Confident read"}</h2>
      <dl className="facts stack">
        <div>
          <dt>Status</dt>
          <dd>{slot.status}</dd>
        </div>
        <div>
          <dt>Confidence</dt>
          <dd>{slot.confidence.toFixed(2)}</dd>
        </div>
        <div>
          <dt>Prediction</dt>
          <dd>{slot.productId ?? slot.rawLabel ?? "none"}</dd>
        </div>
        {review && (
          <div>
            <dt>Your decision</dt>
            <dd>{review.action === "confirm" ? "Confirmed" : review.productId ?? "Unknown"}</dd>
          </div>
        )}
      </dl>

      {open ? (
        <>
          <div className="actions">
            <button
              type="button"
              onClick={() =>
                save({
                  visitId: visit.visitId,
                  row: pos.row,
                  slot: pos.slot,
                  action: "confirm",
                  productId: slot.productId,
                })
              }
            >
              Confirm
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() =>
                save({
                  visitId: visit.visitId,
                  row: pos.row,
                  slot: pos.slot,
                  action: "correct",
                  productId: null,
                })
              }
            >
              Mark unknown
            </button>
            {review && (
              <button type="button" className="ghost" onClick={() => save(null)}>
                Clear
              </button>
            )}
          </div>
          <label className="search">
            Replace with
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Brand, variant, or SKU"
            />
          </label>
          <ul className="products">
            {matches.map((product) => (
              <li key={product.productId}>
                <button
                  type="button"
                  onClick={() =>
                    save({
                      visitId: visit.visitId,
                      row: pos.row,
                      slot: pos.slot,
                      action: "correct",
                      productId: product.productId,
                    })
                  }
                >
                  <span>
                    {product.brand} {product.variant}
                    <small>
                      {product.packSize} · {product.productId}
                      {product.manufacturer === "CLIENT" ? " · CLIENT" : ""}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">Saved in this browser. Export still uses the original recognition.</p>
        </>
      ) : (
        <p className="sub">This slot is at or above {Math.round(REVIEW_MIN_CONFIDENCE * 100)}% and the status is {slot.status}. It is not in the review queue.</p>
      )}
    </aside>
  );
}
