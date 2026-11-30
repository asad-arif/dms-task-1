import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Catalog } from "../shared/types.ts";
import { loadCatalog } from "./loadCatalog.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = loadCatalog(path.join(root, "data"));
const schema = readFileSync(path.join(root, "backend", "schema.sql"), "utf8");
const sql = `${schema.trim()}\n\n${inserts(catalog)}`;

const outDir = path.join(root, "output");
const outFile = path.join(outDir, "import.sql");
mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, sql, "utf8");

const slotCount = catalog.visits.reduce((sum, visit) => sum + visit.slots.length, 0);
console.log(
  `Wrote output/import.sql (${catalog.products.size} products, ${catalog.machineTypes.size} types, ${catalog.machines.size} machines, ${catalog.visits.length} visits, ${slotCount} slots, ${catalog.targets.size} targets).`,
);

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.log("DATABASE_URL is not set, so nothing was loaded. Run: psql \"$DATABASE_URL\" -f output/import.sql");
} else {
  const loaded = spawnSync("psql", [databaseUrl, "-v", "ON_ERROR_STOP=1", "-f", outFile], { stdio: "inherit" });
  if (loaded.error) {
    console.error("psql was not found. Install the Postgres client, then run the file above.");
    process.exitCode = 1;
  } else if (loaded.status !== 0) {
    process.exitCode = loaded.status ?? 1;
  } else {
    console.log("Loaded output/import.sql into DATABASE_URL.");
  }
}

function inserts(catalog: Catalog): string {
  const productIds = new Set(catalog.products.keys());
  const typeIds = new Set(catalog.machineTypes.keys());
  const lines: string[] = ["BEGIN;", ""];

  lines.push(
    insert(
      "products",
      ["product_id", "brand", "variant", "pack_size", "manufacturer", "category", "price_eur"],
      [...catalog.products.values()].map((product) => [
        q(product.productId),
        q(product.brand),
        q(product.variant),
        String(product.packSize),
        q(product.manufacturer),
        q(product.category),
        String(product.priceEur),
      ]),
    ),
  );

  lines.push(
    insert(
      "machine_types",
      ["id", "label", "kind", "rows"],
      [...catalog.machineTypes.values()].map((type) => [
        q(type.id),
        q(type.label),
        q(type.kind),
        `ARRAY[${type.rows.join(",")}]`,
      ]),
    ),
  );

  lines.push(
    insert(
      "machines",
      ["tt_number", "machine_type_id", "street", "postcode", "city", "lat", "lon", "operator"],
      [...catalog.machines.values()].map((machine) => [
        q(machine.ttNumber),
        q(machine.machineTypeId),
        q(machine.street),
        q(machine.postcode),
        q(machine.city),
        String(machine.lat),
        String(machine.lon),
        q(machine.operator),
      ]),
    ),
  );

  lines.push(
    insert(
      "visits",
      ["visit_id", "captured_at", "rep", "lat", "lon", "accuracy_m", "machine_type_hint", "photo"],
      catalog.visits.map((visit) => [
        q(visit.visitId),
        q(visit.capturedAt),
        q(visit.rep),
        String(visit.gps.lat),
        String(visit.gps.lon),
        String(visit.gps.accuracyM),
        visit.machineTypeHint && typeIds.has(visit.machineTypeHint) ? q(visit.machineTypeHint) : "NULL",
        q(visit.photo),
      ]),
    ),
  );

  lines.push(
    insert(
      "visit_slots",
      ["visit_id", "row_no", "slot_no", "product_id", "confidence", "status", "raw_label"],
      catalog.visits.flatMap((visit) =>
        visit.slots.map((slot) => [
          q(visit.visitId),
          String(slot.row),
          String(slot.slot),
          slot.productId && productIds.has(slot.productId) ? q(slot.productId) : "NULL",
          String(slot.confidence),
          q(slot.status),
          slot.rawLabel ? q(slot.rawLabel) : "NULL",
        ]),
      ),
    ),
  );

  lines.push(
    insert(
      "target_planograms",
      ["tt_number", "valid_from", "machine_type_id"],
      [...catalog.targets.values()].map((target) => [
        q(target.ttNumber),
        q(target.validFrom),
        q(target.machineTypeId),
      ]),
    ),
  );

  lines.push(
    insert(
      "target_cells",
      ["tt_number", "row_no", "slot_no", "product_id"],
      [...catalog.targets.values()].flatMap((target) =>
        target.cells.flatMap((row, rowIndex) =>
          row.map((productId, slotIndex) => [
            q(target.ttNumber),
            String(rowIndex + 1),
            String(slotIndex + 1),
            productId && productIds.has(productId) ? q(productId) : "NULL",
          ]),
        ),
      ),
    ),
  );

  lines.push("COMMIT;", "");
  return lines.join("\n");
}

function insert(table: string, columns: string[], rows: string[][]): string {
  if (rows.length === 0) return "";
  const chunks: string[] = [];
  for (let index = 0; index < rows.length; index += 200) {
    const values = rows
      .slice(index, index + 200)
      .map((row) => `  (${row.join(", ")})`)
      .join(",\n");
    chunks.push(`INSERT INTO ${table} (${columns.join(", ")}) VALUES\n${values};`);
  }
  return chunks.join("\n\n");
}

function q(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}
