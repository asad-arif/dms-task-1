import type { MachineChange } from "../../../shared/changes.ts";
import type { Catalog } from "../../../shared/types.ts";

export function ChangesView({
  catalog,
  report,
  selected,
  onSelect,
}: {
  catalog: Catalog;
  report: Record<string, MachineChange>;
  selected: string | null;
  onSelect: (ttNumber: string) => void;
}) {
  const rows = Object.entries(report);

  return (
    <main className="board kpi">
      <header className="board-head">
        <div>
          <p className="eyebrow">Must</p>
          <h2>Change report</h2>
          <p className="sub">
            {rows.length} machines with at least two visits. Each row is the latest visit against the one just before it.
          </p>
        </div>
      </header>
      <div className="kpi-scroll">
        <table>
          <thead>
            <tr>
              <th>Machine</th>
              <th>Visits</th>
              <th>Added</th>
              <th>Removed</th>
              <th>Moved</th>
              <th>Sold out</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([ttNumber, change]) => {
              const machine = catalog.machines.get(ttNumber);
              return (
                <tr
                  key={ttNumber}
                  className={ttNumber === selected ? "picked" : ""}
                  onClick={() => onSelect(ttNumber)}
                >
                  <td>
                    {ttNumber}
                    <small>{machine ? `${machine.street}, ${machine.city}` : ""}</small>
                  </td>
                  <td>
                    {change.previous_visit} → {change.latest_visit}
                  </td>
                  <td>{change.added.length}</td>
                  <td>{change.removed.length}</td>
                  <td>{change.moved.length}</td>
                  <td>{change.sold_out_changed.length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}

export function ChangePanel({
  catalog,
  ttNumber,
  change,
}: {
  catalog: Catalog;
  ttNumber: string | null;
  change: MachineChange | undefined;
}) {
  if (!ttNumber || !change) {
    return (
      <aside className="panel">
        <p className="eyebrow">How to read these</p>
        <h2>Last two visits</h2>
        <p className="sub">
          Added, removed, and moved ignore empty slots. Sold out compares each position, even when one visit has no product there. Pick a machine to see the products.
        </p>
      </aside>
    );
  }

  return (
    <aside className="panel">
      <p className="eyebrow">{ttNumber}</p>
      <h2>
        {change.previous_visit} → {change.latest_visit}
      </h2>
      <ChangeList title="Added" ids={change.added} catalog={catalog} />
      <ChangeList title="Removed" ids={change.removed} catalog={catalog} />
      <ChangeList title="Moved" ids={change.moved} catalog={catalog} />
      <h3>Sold out changed</h3>
      {change.sold_out_changed.length === 0 ? (
        <p className="sub">None</p>
      ) : (
        <ul className="change-list">
          {change.sold_out_changed.map(([row, slot]) => (
            <li key={`${row}:${slot}`}>
              Row {row}, slot {slot}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

function ChangeList({ title, ids, catalog }: { title: string; ids: string[]; catalog: Catalog }) {
  return (
    <>
      <h3>
        {title} <span>{ids.length}</span>
      </h3>
      {ids.length === 0 ? (
        <p className="sub">None</p>
      ) : (
        <ul className="change-list">
          {ids.map((id) => (
            <li key={id}>
              {productName(catalog, id)}
              <small>{id}</small>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function productName(catalog: Catalog, productId: string): string {
  const product = catalog.products.get(productId);
  return product ? `${product.brand} ${product.variant} ${product.packSize}` : productId;
}
