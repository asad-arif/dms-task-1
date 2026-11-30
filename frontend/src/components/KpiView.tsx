import { useMemo, useState } from "react";
import type { Catalog } from "../../../shared/types.ts";
import type { KpiDetails } from "../../../shared/kpis.ts";
import { REVIEW_MIN_CONFIDENCE } from "../../../shared/slotRules.ts";

type Section = "overview" | "listing";

export function KpiView({ catalog, details }: { catalog: Catalog; details: KpiDetails }) {
  const [section, setSection] = useState<Section>("overview");
  const listing = useMemo(
    () =>
      details.listing
        .map((row) => {
          const product = catalog.products.get(row.productId);
          return {
            ...row,
            name: product ? `${product.brand} ${product.variant} ${product.packSize}` : row.productId,
          };
        })
        .sort((a, b) => b.machines - a.machines || a.name.localeCompare(b.name)),
    [catalog, details.listing],
  );

  return (
    <main className="board kpi">
      <header className="board-head">
        <div>
          <p className="eyebrow">Should</p>
          <h2>KPIs from the latest visit</h2>
          <p className="sub">
            {details.machineCount} machines with a latest visit. Each share is the count shown divided by that total.
          </p>
        </div>
        <dl className="facts">
          <div>
            <dt>Out of stock</dt>
            <dd>
              {fraction(details.soldOutSlots, details.allSlots)}
              <small>{percent(details.soldOutSlots, details.allSlots)}</small>
            </dd>
          </div>
        </dl>
      </header>
      <div className="filters kpi-tabs" role="tablist">
        <button
          type="button"
          className={section === "overview" ? "chip on" : "chip"}
          onClick={() => setSection("overview")}
        >
          By machine type
        </button>
        <button
          type="button"
          className={section === "listing" ? "chip on" : "chip"}
          onClick={() => setSection("listing")}
        >
          Listing rate
        </button>
      </div>
      {section === "overview" ? (
        <div className="kpi-split">
          <section>
            <h3>Client share</h3>
            <p className="sub">Client slots divided by slots that have a product.</p>
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Client / filled</th>
                </tr>
              </thead>
              <tbody>
                {details.clientShare.map((row) => (
                  <tr key={row.typeId}>
                    <td>{catalog.machineTypes.get(row.typeId)?.label ?? row.typeId}</td>
                    <td>
                      {fraction(row.clientSlots, row.productSlots)}
                      <small>{percent(row.clientSlots, row.productSlots)}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h3>Recognition accuracy</h3>
            <p className="sub">
              Match with the target. Confident means at least {Math.round(REVIEW_MIN_CONFIDENCE * 100)}% and status ok or sold out.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>All</th>
                  <th>Confident</th>
                </tr>
              </thead>
              <tbody>
                {details.accuracy.map((row) => (
                  <tr key={row.typeId}>
                    <td>{catalog.machineTypes.get(row.typeId)?.label ?? row.typeId}</td>
                    <td>
                      {fraction(row.matched, row.slots)}
                      <small>{percent(row.matched, row.slots)}</small>
                    </td>
                    <td>
                      {fraction(row.confidentMatched, row.confidentSlots)}
                      <small>{percent(row.confidentMatched, row.confidentSlots)}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      ) : (
        <section className="kpi-listing">
          <h3>Listing rate</h3>
          <p className="sub">
            Machines where the SKU appears at least once, out of {details.machineCount}.
          </p>
          <div className="kpi-scroll">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Machines</th>
                </tr>
              </thead>
              <tbody>
                {listing.map((row) => (
                  <tr key={row.productId}>
                    <td>
                      {row.name}
                      <small>{row.productId}</small>
                    </td>
                    <td>
                      {fraction(row.machines, details.machineCount)}
                      <small>{percent(row.machines, details.machineCount)}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}

function fraction(part: number, whole: number): string {
  return `${part} / ${whole}`;
}

function percent(part: number, whole: number): string {
  if (whole === 0) return "0.0%";
  return `${((part / whole) * 100).toFixed(1)}%`;
}
