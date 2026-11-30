export type SlotStatus = "ok" | "sold_out" | "unknown" | "unlisted";

export interface Product {
  productId: string;
  brand: string;
  variant: string;
  packSize: number;
  manufacturer: string;
  category: string;
  priceEur: number;
}

/** Slots per row, top row first. GLASS_5R is not a rectangle. */
export interface MachineType {
  id: string;
  label: string;
  kind: string;
  rows: number[];
}

export interface Machine {
  ttNumber: string;
  machineTypeId: string;
  street: string;
  postcode: string;
  city: string;
  lat: number;
  lon: number;
  operator: string;
}

export interface SlotObservation {
  row: number;
  slot: number;
  productId: string | null;
  confidence: number;
  status: SlotStatus;
  rawLabel: string | null;
}

export interface Visit {
  visitId: string;
  capturedAt: string;
  rep: string;
  gps: { lat: number; lon: number; accuracyM: number };
  machineTypeHint: string | null;
  photo: string;
  slots: SlotObservation[];
}

export interface TargetPlanogram {
  ttNumber: string;
  validFrom: string;
  machineTypeId: string;
  /** 0-based. Row 1 / slot 1 is cells[0][0]. */
  cells: (string | null)[][];
}

export interface Catalog {
  products: Map<string, Product>;
  machineTypes: Map<string, MachineType>;
  machines: Map<string, Machine>;
  visits: Visit[];
  targets: Map<string, TargetPlanogram>;
}

export type AssignmentStatus = "auto" | "manual" | "duplicate";

export interface Assignment {
  visitId: string;
  ttNumber: string | null;
  status: AssignmentStatus;
  reason: string;
}
