import type {
  Catalog,
  Machine,
  MachineType,
  Product,
  SlotObservation,
  SlotStatus,
  TargetPlanogram,
  Visit,
} from "./types.ts";

const SLOT_STATUSES: SlotStatus[] = ["ok", "sold_out", "unknown", "unlisted"];

/** Shared by the export script and the React page. No filesystem access. */
export function catalogFromSources(sources: {
  productsCsv: string;
  machineTypesJson: string;
  machinesCsv: string;
  visitsJson: string;
  targetsJson: string;
}): Catalog {
  return {
    products: parseProducts(sources.productsCsv),
    machineTypes: parseMachineTypes(sources.machineTypesJson),
    machines: parseMachines(sources.machinesCsv),
    visits: parseVisits(sources.visitsJson),
    targets: parseTargets(sources.targetsJson),
  };
}

function parseProducts(csv: string): Map<string, Product> {
  const lines = csv.trim().split(/\r?\n/).slice(1);
  const products = new Map<string, Product>();
  for (const line of lines) {
    if (!line.trim()) continue;
    const [productId, brand, variant, packSize, manufacturer, category, priceEur] =
      line.split(",");
    products.set(productId, {
      productId,
      brand,
      variant,
      packSize: Number(packSize),
      manufacturer,
      category,
      priceEur: Number(priceEur),
    });
  }
  return products;
}

function parseMachineTypes(json: string): Map<string, MachineType> {
  const raw = JSON.parse(json) as {
    types: Record<string, { label: string; kind: string; rows: number[] }>;
  };
  const types = new Map<string, MachineType>();
  for (const [id, type] of Object.entries(raw.types)) {
    types.set(id, { id, label: type.label, kind: type.kind, rows: type.rows });
  }
  return types;
}

function parseMachines(csv: string): Map<string, Machine> {
  const lines = csv.trim().split(/\r?\n/).slice(1);
  const machines = new Map<string, Machine>();
  for (const line of lines) {
    if (!line.trim()) continue;
    const [ttNumber, machineTypeId, street, postcode, city, lat, lon, operator] =
      line.split(",");
    machines.set(ttNumber, {
      ttNumber,
      machineTypeId,
      street,
      postcode,
      city,
      lat: Number(lat),
      lon: Number(lon),
      operator,
    });
  }
  return machines;
}

function parseVisits(json: string): Visit[] {
  const raw = JSON.parse(json) as {
    visits: Array<{
      visit_id: string;
      captured_at: string;
      rep: string;
      gps: { lat: number; lon: number; accuracy_m: number };
      machine_type_hint?: string | null;
      photo: string;
      slots: Array<{
        row: number;
        slot: number;
        product_id: string | null;
        confidence: number;
        status: string;
        raw_label: string | null;
      }>;
    }>;
  };

  return raw.visits.map((visit) => ({
    visitId: visit.visit_id,
    capturedAt: visit.captured_at,
    rep: visit.rep,
    gps: {
      lat: visit.gps.lat,
      lon: visit.gps.lon,
      accuracyM: visit.gps.accuracy_m,
    },
    machineTypeHint: visit.machine_type_hint ?? null,
    photo: visit.photo,
    slots: visit.slots.map(toSlot),
  }));
}

function toSlot(slot: {
  row: number;
  slot: number;
  product_id: string | null;
  confidence: number;
  status: string;
  raw_label: string | null;
}): SlotObservation {
  if (!SLOT_STATUSES.includes(slot.status as SlotStatus)) {
    throw new Error(`Unknown slot status: ${slot.status}`);
  }
  return {
    row: slot.row,
    slot: slot.slot,
    productId: slot.product_id,
    confidence: slot.confidence,
    status: slot.status as SlotStatus,
    rawLabel: slot.raw_label,
  };
}

function parseTargets(json: string): Map<string, TargetPlanogram> {
  const raw = JSON.parse(json) as {
    targets: Record<
      string,
      { valid_from: string; machine_type: string; planogram: (string | null)[][] }
    >;
  };
  const targets = new Map<string, TargetPlanogram>();
  for (const [ttNumber, target] of Object.entries(raw.targets)) {
    targets.set(ttNumber, {
      ttNumber,
      validFrom: target.valid_from,
      machineTypeId: target.machine_type,
      cells: target.planogram,
    });
  }
  return targets;
}
