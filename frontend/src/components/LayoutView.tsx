import { useState } from "react";
import type { Catalog } from "../../../shared/types.ts";
import type { LayoutOverrides } from "../layoutStore.ts";

export function LayoutView({
  catalog,
  layouts,
  onChange,
}: {
  catalog: Catalog;
  layouts: LayoutOverrides;
  onChange: (target: { scope: "type" | "machine"; id: string }, rows: number[] | null) => void;
}) {
  const types = [...catalog.machineTypes.values()];
  const [typeId, setTypeId] = useState(types[0]?.id ?? "");
  const [machineId, setMachineId] = useState("");
  const type = catalog.machineTypes.get(typeId) ?? types[0];
  if (!type) {
    return (
      <main className="board">
        <p className="empty">No machine types in the catalog.</p>
      </main>
    );
  }

  const machines = [...catalog.machines.values()]
    .filter((machine) => machine.machineTypeId === type.id)
    .sort((a, b) => a.ttNumber.localeCompare(b.ttNumber));
  const machine = machines.find((item) => item.ttNumber === machineId) ?? null;
  const inherited = layouts.types[type.id] ?? type.rows;
  const rows = machine ? (layouts.machines[machine.ttNumber] ?? inherited) : inherited;
  const edited = machine ? layouts.machines[machine.ttNumber] != null : layouts.types[type.id] != null;
  const target = machine
    ? { scope: "machine" as const, id: machine.ttNumber }
    : { scope: "type" as const, id: type.id };

  function update(next: number[]) {
    const baseline = machine ? inherited : type.rows;
    const same =
      next.length === baseline.length && next.every((count, index) => count === baseline[index]);
    onChange(target, same ? null : next);
  }

  function setCount(index: number, count: number) {
    const next = [...rows];
    next[index] = Math.min(20, Math.max(1, count));
    update(next);
  }

  return (
    <main className="board layout">
      <header className="board-head">
        <div>
          <p className="eyebrow">Could</p>
          <h2>Slots per row</h2>
          <p className="sub">
            One glass-front machine can differ from the others. Saved in this browser. Assignment and export keep the file.
          </p>
        </div>
      </header>
      <div className="layout-types" role="tablist">
        {types.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === type.id ? "chip on" : "chip"}
            onClick={() => {
              setTypeId(item.id);
              setMachineId("");
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <label className="layout-scope">
        Applies to
        <select value={machine?.ttNumber ?? ""} onChange={(event) => setMachineId(event.target.value)}>
          <option value="">Every {type.label}</option>
          {machines.map((item) => (
            <option key={item.ttNumber} value={item.ttNumber}>
              {item.ttNumber} · {item.street}
            </option>
          ))}
        </select>
      </label>
      <div className="layout-work">
        <section className="layout-card">
          <div className="layout-card-head">
            <h3>{machine ? machine.ttNumber : type.label}</h3>
            <p className="sub">
              File layout {type.rows.join(" · ")}
              {machine ? ` · ${machine.street}` : ` · ${machines.length} machines`}
            </p>
          </div>
          <div className="shape" aria-hidden="true">
            {rows.map((count, index) => (
              <div
                key={index}
                className="shape-row"
                style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: count }, (_, slot) => (
                  <i key={slot} />
                ))}
              </div>
            ))}
          </div>
          <p className="layout-note">{scopeNote(edited, Boolean(machine), layouts.types[type.id] != null)}</p>
        </section>
        <section className="layout-card">
          <div className="layout-card-head">
            <h3>Rows</h3>
            <p className="sub">Top row is row 1.</p>
          </div>
          <ol className="row-edits">
            {rows.map((count, index) => (
              <li key={index}>
                <span>Row {index + 1}</span>
                <span className="stepper">
                  <button type="button" aria-label={`Fewer slots in row ${index + 1}`} onClick={() => setCount(index, count - 1)}>
                    −
                  </button>
                  <strong>{count}</strong>
                  <button type="button" aria-label={`More slots in row ${index + 1}`} onClick={() => setCount(index, count + 1)}>
                    +
                  </button>
                </span>
              </li>
            ))}
          </ol>
          <div className="actions layout-actions">
            <button type="button" onClick={() => update([...rows, rows[rows.length - 1] ?? 1])}>
              Add row
            </button>
            <button type="button" disabled={rows.length <= 1} onClick={() => update(rows.slice(0, -1))}>
              Remove last row
            </button>
            <button type="button" disabled={!edited} onClick={() => onChange(target, null)}>
              {machine ? "Reset this machine" : "Reset type"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

function scopeNote(edited: boolean, machine: boolean, typeEdited: boolean): string {
  if (machine && edited) return "This machine only. The other machines of this type are unchanged.";
  if (machine && typeEdited) return "This machine follows the type edit. Change a row to override just this machine.";
  if (machine) return "This machine follows the file. Change a row to override just this machine.";
  if (edited) return "Every machine of this type, unless a machine has its own edit.";
  return "File layout. A change here applies to every machine of this type.";
}
