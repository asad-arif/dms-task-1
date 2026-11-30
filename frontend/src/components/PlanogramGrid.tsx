import type { Assignment, Catalog, SlotObservation, Visit } from "../../../shared/types.ts";
import { layoutFor, needsReview, slotMap } from "../../../shared/slotRules.ts";
import { rowsFor, type LayoutOverrides } from "../layoutStore.ts";
import type { SlotReview } from "../reviewStore.ts";
import { reviewKey, reviewSettled } from "../reviewStore.ts";
import { productText } from "./productText.ts";

export function PlanogramGrid({
  catalog,
  visit,
  assignment,
  reviews,
  layouts,
  selected,
  onSelect,
}: {
  catalog: Catalog;
  visit: Visit;
  assignment: Assignment;
  reviews: Map<string, SlotReview>;
  layouts: LayoutOverrides;
  selected: { row: number; slot: number } | null;
  onSelect: (pos: { row: number; slot: number }) => void;
}) {
  const machine = assignment.ttNumber ? catalog.machines.get(assignment.ttNumber) : undefined;
  const { type, note } = layoutFor(visit, assignment, catalog);
  const rows = type ? rowsFor(type, layouts, assignment.ttNumber) : [];
  const machineEdit = Boolean(machine && layouts.machines[machine.ttNumber]);
  const typeEdit = Boolean(type && layouts.types[type.id]);
  const byPos = slotMap(visit);
  const next = nextPending(rows, byPos, reviews, visit.visitId);

  return (
    <main className="board">
      <header className="board-head">
        <div>
          <p className="eyebrow">{assignment.status === "manual" ? "Manual" : assignment.ttNumber}</p>
          <h2>{type?.label ?? "Unknown layout"}</h2>
          <p className="sub">
            {machine
              ? `${machine.street}, ${machine.postcode} ${machine.city}`
              : note}
          </p>
        </div>
        <dl className="facts">
          <div>
            <dt>Visit</dt>
            <dd>{visit.visitId}</dd>
          </div>
          <div>
            <dt>Reason</dt>
            <dd>{reasonText(assignment.reason)}</dd>
          </div>
          <div>
            <dt>Hint</dt>
            <dd>{visit.machineTypeHint ?? "none"}</dd>
          </div>
        </dl>
      </header>
      {assignment.status === "manual" && <p className="banner">{note}</p>}
      {type && machineEdit && (
        <p className="banner">Row widths for this machine are a local edit. Assignment still uses the file layout.</p>
      )}
      {type && !machineEdit && typeEdit && (
        <p className="banner">Row widths for every {type.label} are a local edit. Assignment still uses the file layout.</p>
      )}
      {next && (
        <div className="actions board-actions">
          <button type="button" onClick={() => onSelect(next)}>
            Next slot to review
          </button>
        </div>
      )}
      {type ? (
        <div className="grid" aria-label="Slot grid">
          {rows.map((count, rowIndex) => {
            const row = rowIndex + 1;
            return (
              <div
                key={row}
                className="grid-row"
                style={{ gridTemplateColumns: `2rem repeat(${count}, minmax(0, 1fr))` }}
              >
                <span className="row-index">{row}</span>
                {Array.from({ length: count }, (_, slotIndex) => {
                  const slotNo = slotIndex + 1;
                  const observed = byPos.get(`${row}:${slotNo}`);
                  const review = reviews.get(reviewKey(visit.visitId, row, slotNo));
                  const settled = reviewSettled(review);
                  const replaced = review?.action === "correct" && Boolean(review.productId);
                  const pending = observed ? needsReview(observed) && !settled : false;
                  const isSelected = selected?.row === row && selected.slot === slotNo;
                  const shown = observed ? productText(observed, review, catalog) : null;
                  const classes = [
                    "slot",
                    observed ? `status-${observed.status}` : "",
                    pending ? "pending" : "",
                    settled ? "done" : "",
                    isSelected ? "selected" : "",
                    !observed ? "missing" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <button
                      key={slotNo}
                      type="button"
                      className={classes}
                      onClick={() => onSelect({ row, slot: slotNo })}
                    >
                      <span className="slot-pos">{slotNo}</span>
                      {shown?.client && <span className="client-mark">Client</span>}
                      <span className="slot-name">{shown?.title ?? "Empty"}</span>
                      <span className="slot-sub">{shown?.detail ?? "No read"}</span>
                      {!replaced && observed?.status === "sold_out" && <span className="flag sold">Sold out</span>}
                      {!replaced && observed?.status === "unknown" && <span className="flag unknown">Unreadable</span>}
                      {!replaced && observed?.status === "unlisted" && <span className="flag unlisted">Unlisted</span>}
                      {pending && observed?.status === "ok" && <span className="flag review">Low confidence</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="empty">{note}</p>
      )}
      <p className="legend">
        <span><i className="swatch pending" /> Low confidence</span>
        <span><i className="swatch unknown" /> Unreadable</span>
        <span><i className="swatch unlisted" /> Not in master</span>
        <span><i className="swatch sold" /> Sold out</span>
        <span><i className="swatch done" /> Reviewed</span>
        <span><i className="swatch client" /> Client</span>
      </p>
    </main>
  );
}

function nextPending(
  rows: number[],
  byPos: Map<string, SlotObservation>,
  reviews: Map<string, SlotReview>,
  visitId: string,
): { row: number; slot: number } | null {
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const count = rows[rowIndex] ?? 0;
    for (let slot = 1; slot <= count; slot += 1) {
      const row = rowIndex + 1;
      const observed = byPos.get(`${row}:${slot}`);
      if (observed && needsReview(observed) && !reviewSettled(reviews.get(reviewKey(visitId, row, slot)))) {
        return { row, slot };
      }
    }
  }
  return null;
}

function reasonText(reason: string): string {
  switch (reason) {
    case "gps":
      return "Only machine within 30 m";
    case "type_hint":
      return "Type hint";
    case "slot_layout":
      return "Slot shape";
    case "identical_upload":
      return "Duplicate photo";
    case "no_candidate_within_30m":
      return "Nothing within 30 m";
    case "type_hint_conflict":
      return "Hint matched no candidate";
    default:
      return "Ambiguous";
  }
}
