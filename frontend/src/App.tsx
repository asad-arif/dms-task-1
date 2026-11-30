import { useEffect, useMemo, useState } from "react";
import type { Assignment, Catalog, Visit } from "../../shared/types.ts";
import { computeChanges } from "../../shared/changes.ts";
import { computeKpiDetails } from "../../shared/kpis.ts";
import { REVIEW_MIN_CONFIDENCE } from "../../shared/slotRules.ts";
import { ChangePanel, ChangesView } from "./components/ChangesView.tsx";
import { KpiView } from "./components/KpiView.tsx";
import { LayoutView } from "./components/LayoutView.tsx";
import { PlanogramGrid } from "./components/PlanogramGrid.tsx";
import { SlotPanel } from "./components/SlotPanel.tsx";
import { VisitList } from "./components/VisitList.tsx";
import { loadLayouts, saveLayouts, type LayoutOverrides } from "./layoutStore.ts";
import { loadReviews, reviewKey, reviewSettled, saveReviews, type SlotReview } from "./reviewStore.ts";
import { needsReview } from "../../shared/slotRules.ts";

type Filter = "all" | "open" | "manual";

export function App({
  catalog,
  assignmentByVisit,
}: {
  catalog: Catalog;
  assignmentByVisit: Map<string, Assignment>;
}) {
  const [reviews, setReviews] = useState<Map<string, SlotReview>>(() => loadReviews());
  const [filter, setFilter] = useState<Filter>("all");
  const [visitId, setVisitId] = useState<string | null>(null);
  const [selected, setSelected] = useState<{ row: number; slot: number } | null>(null);
  const [screen, setScreen] = useState<"visits" | "kpis" | "changes" | "layouts">("visits");
  const [changeMachine, setChangeMachine] = useState<string | null>(null);
  const [layouts, setLayouts] = useState<LayoutOverrides>(() => loadLayouts());

  const rows = useMemo(() => {
    return catalog.visits
      .map((visit) => {
        const assignment = assignmentByVisit.get(visit.visitId);
        if (!assignment) return null;
        const pending = visit.slots.filter(
          (slot) =>
            needsReview(slot) &&
            !reviewSettled(reviews.get(reviewKey(visit.visitId, slot.row, slot.slot))),
        ).length;
        return { visit, assignment, pending };
      })
      .filter((row): row is { visit: Visit; assignment: Assignment; pending: number } => row !== null)
      .sort(
        (a, b) =>
          b.pending - a.pending || b.visit.capturedAt.localeCompare(a.visit.capturedAt),
      );
  }, [catalog, assignmentByVisit, reviews]);

  const visible = rows.filter((row) => {
    if (filter === "open") return row.pending > 0;
    if (filter === "manual") return row.assignment.status === "manual";
    return true;
  });

  useEffect(() => {
    if (!visitId && rows[0]) setVisitId(rows[0].visit.visitId);
  }, [visitId, rows]);

  const active =
    rows.find((row) => row.visit.visitId === visitId) ??
    visible[0] ??
    null;
  const activeId = active?.visit.visitId ?? null;
  const changes = useMemo(
    () => computeChanges(catalog, [...assignmentByVisit.values()]),
    [catalog, assignmentByVisit],
  );
  const kpiDetails = useMemo(
    () => computeKpiDetails(catalog, [...assignmentByVisit.values()]),
    [catalog, assignmentByVisit],
  );

  function writeLayout(target: { scope: "type" | "machine"; id: string }, rows: number[] | null) {
    const next = {
      types: { ...layouts.types },
      machines: { ...layouts.machines },
    };
    const bucket = target.scope === "type" ? next.types : next.machines;
    if (rows) bucket[target.id] = rows;
    else delete bucket[target.id];
    saveLayouts(next);
    setLayouts(next);
  }

  function writeReview(review: SlotReview | null, key: string) {
    const next = new Map(reviews);
    if (review) next.set(key, review);
    else next.delete(key);
    saveReviews(next);
    setReviews(next);
  }

  return (
    <div className={screen === "layouts" || screen === "changes" ? `app screen-${screen}` : "app"}>
      <VisitList
        catalog={catalog}
        rows={visible}
        openCount={rows.filter((row) => row.pending > 0).length}
        filter={filter}
        activeId={activeId}
        screen={screen}
        onFilter={(next) => {
          setFilter(next);
          setScreen("visits");
        }}
        onKpis={() => setScreen("kpis")}
        onChanges={() => setScreen("changes")}
        onLayouts={() => setScreen("layouts")}
        onSelect={(id) => {
          setVisitId(id);
          setSelected(null);
          setScreen("visits");
        }}
      />
      {screen === "kpis" ? (
        <KpiView catalog={catalog} details={kpiDetails} />
      ) : screen === "changes" ? (
        <ChangesView
          catalog={catalog}
          report={changes}
          selected={changeMachine}
          onSelect={setChangeMachine}
        />
      ) : screen === "layouts" ? (
        <LayoutView catalog={catalog} layouts={layouts} onChange={writeLayout} />
      ) : active ? (
        <PlanogramGrid
          catalog={catalog}
          visit={active.visit}
          assignment={active.assignment}
          reviews={reviews}
          layouts={layouts}
          selected={selected}
          onSelect={setSelected}
        />
      ) : (
        <main className="board">
          <p className="empty">No visits in this filter.</p>
        </main>
      )}
      {screen === "layouts" ? null : screen === "changes" ? (
        <ChangePanel catalog={catalog} change={changeMachine ? changes[changeMachine] : undefined} ttNumber={changeMachine} />
      ) : screen === "kpis" ? (
        <aside className="panel">
          <p className="eyebrow">How to read these</p>
          <h2>Latest visit only</h2>
          <p className="sub">
            {kpiDetails.machineCount} machines are in these figures. Listing rate is machines with the SKU, out of {kpiDetails.machineCount}. Client share skips slots with no product. Accuracy uses only machines that have a target planogram. A confident slot is at least {Math.round(REVIEW_MIN_CONFIDENCE * 100)}%.
          </p>
        </aside>
      ) : active ? (
        <SlotPanel
          catalog={catalog}
          visit={active.visit}
          selected={selected}
          reviews={reviews}
          onReview={writeReview}
        />
      ) : (
        <aside className="panel" />
      )}
    </div>
  );
}
