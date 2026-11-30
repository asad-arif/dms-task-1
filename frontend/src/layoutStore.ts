import type { MachineType } from "../../shared/types.ts";

const STORAGE_KEY = "planogram-layout-v1";

/** Slots per row. A machine entry wins over the type entry. Absent means the file layout. */
export interface LayoutOverrides {
  types: Record<string, number[]>;
  machines: Record<string, number[]>;
}

export function loadLayouts(): LayoutOverrides {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { types: {}, machines: {} };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return { types: {}, machines: {} };
    const record = parsed as Record<string, unknown>;
    if ("types" in record || "machines" in record) {
      return { types: readRows(record.types), machines: readRows(record.machines) };
    }
    return { types: readRows(record), machines: {} };
  } catch {
    return { types: {}, machines: {} };
  }
}

export function saveLayouts(layouts: LayoutOverrides): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(layouts));
}

export function rowsFor(
  type: MachineType,
  layouts: LayoutOverrides,
  ttNumber?: string | null,
): number[] {
  if (ttNumber && layouts.machines[ttNumber]) return layouts.machines[ttNumber];
  return layouts.types[type.id] ?? type.rows;
}

function readRows(value: unknown): Record<string, number[]> {
  if (!value || typeof value !== "object") return {};
  const clean: Record<string, number[]> = {};
  for (const [key, rows] of Object.entries(value as Record<string, unknown>)) {
    if (Array.isArray(rows) && rows.every((count) => Number.isInteger(count) && count > 0)) {
      clean[key] = rows;
    }
  }
  return clean;
}
