import { distanceMeters } from "./geo.ts";
import type { Assignment, Catalog, Machine, Visit } from "./types.ts";

const MATCH_RADIUS_M = 30;

/**
 * Attach every visit to a machine, or mark it manual / duplicate.
 * See WHAT_WE_IMPLEMENT.md for the decision order.
 */
export function assignVisits(catalog: Catalog): Assignment[] {
  const copies = duplicateVisitIds(catalog.visits);
  return catalog.visits
    .map((visit) => {
      const decision = decide(visit, catalog);
      if (!copies.has(visit.visitId)) return decision;
      return {
        ...decision,
        status: "duplicate" as const,
        reason: "identical_upload",
      };
    })
    .sort((a, b) => a.visitId.localeCompare(b.visitId));
}

function decide(visit: Visit, catalog: Catalog): Assignment {
  const candidates = [...catalog.machines.values()].filter(
    (machine) => distanceMeters(visit.gps, machine) <= MATCH_RADIUS_M,
  );

  if (candidates.length === 0) {
    return manual(visit.visitId, "no_candidate_within_30m");
  }
  if (candidates.length === 1) {
    return auto(visit.visitId, candidates[0].ttNumber, "gps");
  }

  if (visit.machineTypeHint) {
    const hinted = candidates.filter(
      (machine) => machine.machineTypeId === visit.machineTypeHint,
    );
    if (hinted.length === 1) return auto(visit.visitId, hinted[0].ttNumber, "type_hint");
    if (hinted.length === 0) return manual(visit.visitId, "type_hint_conflict");
    return manual(visit.visitId, "ambiguous");
  }

  const shaped = candidates.filter((machine) =>
    layoutMatches(visit, machine, catalog),
  );
  if (shaped.length === 1) return auto(visit.visitId, shaped[0].ttNumber, "slot_layout");
  return manual(visit.visitId, "ambiguous");
}

function layoutMatches(visit: Visit, machine: Machine, catalog: Catalog): boolean {
  const type = catalog.machineTypes.get(machine.machineTypeId);
  if (!type) return false;
  const actual = shapeOf(visit);
  return (
    actual.length === type.rows.length &&
    actual.every((count, index) => count === type.rows[index])
  );
}

function shapeOf(visit: Visit): number[] {
  const counts = new Map<number, number>();
  for (const slot of visit.slots) {
    counts.set(slot.row, (counts.get(slot.row) ?? 0) + 1);
  }
  return [...counts.keys()].sort((a, b) => a - b).map((row) => counts.get(row)!);
}

/** Same timestamp, GPS, and slots. The lowest visit id is the one we keep. */
function duplicateVisitIds(visits: Visit[]): Set<string> {
  const groups = new Map<string, Visit[]>();
  for (const visit of visits) {
    const key = fingerprint(visit);
    const group = groups.get(key);
    if (group) group.push(visit);
    else groups.set(key, [visit]);
  }

  const copies = new Set<string>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const [keeper, ...rest] = [...group].sort((a, b) =>
      a.visitId.localeCompare(b.visitId),
    );
    void keeper;
    for (const copy of rest) copies.add(copy.visitId);
  }
  return copies;
}

function fingerprint(visit: Visit): string {
  const slots = [...visit.slots]
    .sort((a, b) => a.row - b.row || a.slot - b.slot)
    .map(
      (slot) =>
        `${slot.row},${slot.slot},${slot.productId ?? ""},${slot.status},${slot.confidence}`,
    )
    .join("|");
  return `${visit.capturedAt}|${visit.gps.lat}|${visit.gps.lon}|${slots}`;
}

function auto(visitId: string, ttNumber: string, reason: string): Assignment {
  return { visitId, ttNumber, status: "auto", reason };
}

function manual(visitId: string, reason: string): Assignment {
  return { visitId, ttNumber: null, status: "manual", reason };
}
