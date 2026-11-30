import type { Assignment, Catalog, SlotObservation, Visit } from "./types.ts";

export interface MachineChange {
  previous_visit: string;
  latest_visit: string;
  added: string[];
  removed: string[];
  moved: string[];
  sold_out_changed: [number, number][];
}

/**
 * Latest visit against the one immediately before it.
 * Duplicates and unassigned visits are left out. Slots with no product id
 * are ignored for added, removed, and moved.
 */
export function computeChanges(
  catalog: Catalog,
  assignments: Assignment[],
): Record<string, MachineChange> {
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

  const report: Record<string, MachineChange> = {};
  for (const ttNumber of [...grouped.keys()].sort()) {
    const visits = grouped.get(ttNumber) ?? [];
    if (visits.length < 2) continue;
    visits.sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt) || a.visitId.localeCompare(b.visitId));
    const previous = visits[visits.length - 2];
    const latest = visits[visits.length - 1];
    if (!previous || !latest) continue;
    report[ttNumber] = compareVisits(previous, latest);
  }
  return report;
}

function compareVisits(previous: Visit, latest: Visit): MachineChange {
  const before = positionsByProduct(previous);
  const after = positionsByProduct(latest);
  const added: string[] = [];
  const removed: string[] = [];
  const moved: string[] = [];

  for (const productId of after.keys()) {
    if (!before.has(productId)) added.push(productId);
  }
  for (const productId of before.keys()) {
    if (!after.has(productId)) removed.push(productId);
    else if (!samePositions(before.get(productId)!, after.get(productId)!)) moved.push(productId);
  }

  const soldOutBefore = soldOutPositions(previous);
  const soldOutAfter = soldOutPositions(latest);
  const positions = new Set<string>([...soldOutBefore.keys(), ...soldOutAfter.keys(), ...allPositions(previous), ...allPositions(latest)]);
  const sold_out_changed: [number, number][] = [];
  for (const key of positions) {
    if ((soldOutBefore.get(key) ?? false) !== (soldOutAfter.get(key) ?? false)) {
      const [row, slot] = key.split(":").map(Number);
      if (row !== undefined && slot !== undefined) sold_out_changed.push([row, slot]);
    }
  }
  sold_out_changed.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  return {
    previous_visit: previous.visitId,
    latest_visit: latest.visitId,
    added: added.sort(),
    removed: removed.sort(),
    moved: moved.sort(),
    sold_out_changed,
  };
}

function positionsByProduct(visit: Visit): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const slot of visit.slots) {
    if (!slot.productId) continue;
    const positions = map.get(slot.productId) ?? new Set<string>();
    positions.add(`${slot.row}:${slot.slot}`);
    map.set(slot.productId, positions);
  }
  return map;
}

function samePositions(left: Set<string>, right: Set<string>): boolean {
  if (left.size !== right.size) return false;
  for (const position of left) {
    if (!right.has(position)) return false;
  }
  return true;
}

function soldOutPositions(visit: Visit): Map<string, boolean> {
  const map = new Map<string, boolean>();
  for (const slot of visit.slots) map.set(positionKey(slot), slot.status === "sold_out");
  return map;
}

function allPositions(visit: Visit): string[] {
  return visit.slots.map(positionKey);
}

function positionKey(slot: SlotObservation): string {
  return `${slot.row}:${slot.slot}`;
}
