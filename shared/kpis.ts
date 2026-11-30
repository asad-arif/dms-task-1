import { REVIEW_MIN_CONFIDENCE } from "./slotRules.ts";
import type { Assignment, Catalog, Machine, Visit } from "./types.ts";

export interface KpiReport {
  listing_rate: Record<string, number>;
  client_share_by_type: Record<string, number>;
  oos_rate: number;
  recognition_accuracy: Record<string, { all: number; confident: number }>;
}

export interface KpiDetails {
  machineCount: number;
  soldOutSlots: number;
  allSlots: number;
  listing: { productId: string; machines: number }[];
  clientShare: { typeId: string; clientSlots: number; productSlots: number }[];
  accuracy: { typeId: string; matched: number; slots: number; confidentMatched: number; confidentSlots: number }[];
}

/** Latest non-duplicate visit of each assigned machine. */
export function latestVisits(
  catalog: Catalog,
  assignments: Assignment[],
): { machine: Machine; visit: Visit }[] {
  const byId = new Map(assignments.map((assignment) => [assignment.visitId, assignment]));
  const grouped = new Map<string, Visit[]>();

  for (const visit of catalog.visits) {
    const assignment = byId.get(visit.visitId);
    if (!assignment?.ttNumber || assignment.status === "duplicate" || assignment.status === "manual") {
      continue;
    }
    const list = grouped.get(assignment.ttNumber) ?? [];
    list.push(visit);
    grouped.set(assignment.ttNumber, list);
  }

  const latest: { machine: Machine; visit: Visit }[] = [];
  for (const [ttNumber, visits] of grouped) {
    const machine = catalog.machines.get(ttNumber);
    if (!machine) continue;
    visits.sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt));
    const visit = visits[visits.length - 1];
    if (visit) latest.push({ machine, visit });
  }
  return latest;
}

/**
 * KPIs from the latest visit of each machine.
 * Shares are 0..1. Review corrections are not included.
 */
export function computeKpiDetails(catalog: Catalog, assignments: Assignment[]): KpiDetails {
  const latest = latestVisits(catalog, assignments);
  const listed = new Map<string, number>();
  for (const product of catalog.products.values()) listed.set(product.productId, 0);
  for (const { visit } of latest) {
    const seen = new Set<string>();
    for (const slot of visit.slots) {
      if (slot.productId) seen.add(slot.productId);
    }
    for (const productId of seen) listed.set(productId, (listed.get(productId) ?? 0) + 1);
  }

  const clientBuckets = new Map<string, { clientSlots: number; productSlots: number }>();
  let soldOutSlots = 0;
  let allSlots = 0;
  for (const { machine, visit } of latest) {
    const bucket = clientBuckets.get(machine.machineTypeId) ?? { clientSlots: 0, productSlots: 0 };
    for (const slot of visit.slots) {
      allSlots += 1;
      if (slot.status === "sold_out") soldOutSlots += 1;
      if (!slot.productId) continue;
      bucket.productSlots += 1;
      if (catalog.products.get(slot.productId)?.manufacturer === "CLIENT") bucket.clientSlots += 1;
    }
    clientBuckets.set(machine.machineTypeId, bucket);
  }

  const accuracyBuckets = new Map<string, KpiDetails["accuracy"][number]>();
  for (const { machine, visit } of latest) {
    const target = catalog.targets.get(machine.ttNumber);
    if (!target) continue;
    const observed = new Map(visit.slots.map((slot) => [`${slot.row}:${slot.slot}`, slot]));
    const bucket = accuracyBuckets.get(machine.machineTypeId) ?? {
      typeId: machine.machineTypeId,
      matched: 0,
      slots: 0,
      confidentMatched: 0,
      confidentSlots: 0,
    };
    target.cells.forEach((row, rowIndex) => {
      row.forEach((expected, slotIndex) => {
        const slot = observed.get(`${rowIndex + 1}:${slotIndex + 1}`);
        bucket.slots += 1;
        if (slot?.productId === expected) bucket.matched += 1;
        if (
          slot &&
          slot.confidence >= REVIEW_MIN_CONFIDENCE &&
          (slot.status === "ok" || slot.status === "sold_out")
        ) {
          bucket.confidentSlots += 1;
          if (slot.productId === expected) bucket.confidentMatched += 1;
        }
      });
    });
    accuracyBuckets.set(machine.machineTypeId, bucket);
  }

  const typeOrder = [...catalog.machineTypes.keys()];
  const byType = (typeId: string) => typeOrder.indexOf(typeId);

  return {
    machineCount: latest.length,
    soldOutSlots,
    allSlots,
    listing: [...listed.entries()].map(([productId, machines]) => ({ productId, machines })),
    clientShare: [...clientBuckets.entries()]
      .map(([typeId, bucket]) => ({ typeId, ...bucket }))
      .sort((a, b) => byType(a.typeId) - byType(b.typeId)),
    accuracy: [...accuracyBuckets.values()].sort((a, b) => byType(a.typeId) - byType(b.typeId)),
  };
}

/** Shape required in output/kpis.json. Shares are 0..1. */
export function computeKpis(catalog: Catalog, assignments: Assignment[]): KpiReport {
  const details = computeKpiDetails(catalog, assignments);
  const listing_rate: Record<string, number> = {};
  for (const row of details.listing) {
    listing_rate[row.productId] = share(row.machines, details.machineCount);
  }
  const client_share_by_type: Record<string, number> = {};
  for (const row of details.clientShare) {
    client_share_by_type[row.typeId] = share(row.clientSlots, row.productSlots);
  }
  const recognition_accuracy: KpiReport["recognition_accuracy"] = {};
  for (const row of details.accuracy) {
    recognition_accuracy[row.typeId] = {
      all: share(row.matched, row.slots),
      confident: share(row.confidentMatched, row.confidentSlots),
    };
  }
  return {
    listing_rate,
    client_share_by_type,
    oos_rate: share(details.soldOutSlots, details.allSlots),
    recognition_accuracy,
  };
}

function share(numerator: number, denominator: number): number {
  if (denominator === 0) return 0;
  return numerator / denominator;
}
