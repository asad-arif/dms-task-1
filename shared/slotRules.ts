import type { Assignment, Catalog, MachineType, SlotObservation, Visit } from "./types.ts";

/** Slots below this confidence need review. Same cutoff as the confident KPI. */
export const REVIEW_MIN_CONFIDENCE = 0.75;

export function needsReview(slot: SlotObservation): boolean {
  return slot.confidence < REVIEW_MIN_CONFIDENCE || slot.status === "unknown" || slot.status === "unlisted";
}

export function slotMap(visit: Visit): Map<string, SlotObservation> {
  const map = new Map<string, SlotObservation>();
  for (const slot of visit.slots) map.set(`${slot.row}:${slot.slot}`, slot);
  return map;
}

/** Assigned machine layout, or the type hint when the visit is manual. */
export function layoutFor(
  visit: Visit,
  assignment: Assignment,
  catalog: Catalog,
): { type: MachineType | null; note: string } {
  if (assignment.ttNumber) {
    const machine = catalog.machines.get(assignment.ttNumber);
    const type = machine ? catalog.machineTypes.get(machine.machineTypeId) ?? null : null;
    return { type, note: "Layout from the assigned machine." };
  }
  if (visit.machineTypeHint) {
    return {
      type: catalog.machineTypes.get(visit.machineTypeHint) ?? null,
      note: "Not assigned to a machine. The grid follows the type hint only.",
    };
  }
  const shape = shapeOf(visit);
  for (const type of catalog.machineTypes.values()) {
    if (sameShape(shape, type.rows)) {
      return { type, note: "Not assigned to a machine. The grid follows the recognized shape." };
    }
  }
  return { type: null, note: "Not assigned, and the slot shape matches no machine type." };
}

function shapeOf(visit: Visit): number[] {
  const counts = new Map<number, number>();
  for (const slot of visit.slots) counts.set(slot.row, (counts.get(slot.row) ?? 0) + 1);
  return [...counts.keys()].sort((a, b) => a - b).map((row) => counts.get(row)!);
}

function sameShape(actual: number[], expected: number[]): boolean {
  return actual.length === expected.length && actual.every((count, index) => count === expected[index]);
}
