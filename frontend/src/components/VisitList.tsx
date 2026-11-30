import type { Assignment, Catalog, Visit } from "../../../shared/types.ts";

type Filter = "all" | "open" | "manual";

export function VisitList({
  catalog,
  rows,
  openCount,
  filter,
  activeId,
  screen,
  onFilter,
  onKpis,
  onChanges,
  onLayouts,
  onSelect,
}: {
  catalog: Catalog;
  rows: { visit: Visit; assignment: Assignment; pending: number }[];
  openCount: number;
  filter: Filter;
  activeId: string | null;
  screen: "visits" | "kpis" | "changes" | "layouts";
  onFilter: (filter: Filter) => void;
  onKpis: () => void;
  onChanges: () => void;
  onLayouts: () => void;
  onSelect: (visitId: string) => void;
}) {
  return (
    <aside className="list">
      <header className="list-head">
        <p className="eyebrow">Planogram review</p>
        <h1>Visits</h1>
        <div className="filters" role="group" aria-label="Filter visits">
          <FilterButton screen={screen} current={filter} value="all" onFilter={onFilter} label="All" />
          <FilterButton
            screen={screen}
            current={filter}
            value="open"
            onFilter={onFilter}
            label={openCount > 0 ? `To review ${openCount}` : "To review"}
          />
          <FilterButton screen={screen} current={filter} value="manual" onFilter={onFilter} label="Manual" />
          <button
            type="button"
            className={screen === "kpis" ? "chip on" : "chip"}
            onClick={onKpis}
          >
            KPIs
          </button>
          <button
            type="button"
            className={screen === "changes" ? "chip on" : "chip"}
            onClick={onChanges}
          >
            Changes
          </button>
          <button
            type="button"
            className={screen === "layouts" ? "chip on" : "chip"}
            onClick={onLayouts}
          >
            Layouts
          </button>
        </div>
      </header>
      <ul>
        {rows.map(({ visit, assignment, pending }) => {
          const machine = assignment.ttNumber
            ? catalog.machines.get(assignment.ttNumber)
            : undefined;
          const type = machine
            ? catalog.machineTypes.get(machine.machineTypeId)
            : undefined;
          return (
            <li key={visit.visitId}>
              <button
                type="button"
                className={visit.visitId === activeId ? "visit active" : "visit"}
                onClick={() => onSelect(visit.visitId)}
              >
                <span className="visit-id">{visit.visitId}</span>
                <span className="visit-when">
                  {formatWhen(visit.capturedAt)} · {visit.rep}
                </span>
                <span className="visit-where">
                  {assignment.status === "manual"
                    ? "No machine within 30 m"
                    : `${assignment.ttNumber} · ${type?.label ?? machine?.machineTypeId}`}
                </span>
                <span className="visit-meta">
                  {assignment.status === "duplicate" && <em>Duplicate</em>}
                  {pending > 0 ? <strong>{pending} to review</strong> : <span>Reviewed</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function FilterButton({
  screen,
  current,
  value,
  label,
  onFilter,
}: {
  screen: "visits" | "kpis" | "changes" | "layouts";
  current: Filter;
  value: Filter;
  label: string;
  onFilter: (filter: Filter) => void;
}) {
  return (
    <button
      type="button"
      className={screen === "visits" && current === value ? "chip on" : "chip"}
      onClick={() => onFilter(value)}
    >
      {label}
    </button>
  );
}

function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
