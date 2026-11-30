import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assignVisits } from "../shared/assignVisits.ts";
import { computeChanges } from "../shared/changes.ts";
import { computeKpis } from "../shared/kpis.ts";
import type { Assignment } from "../shared/types.ts";
import { loadCatalog } from "./loadCatalog.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = loadCatalog(path.join(root, "data"));
const assignments = assignVisits(catalog);

const outDir = path.join(root, "output");
mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, "assignments.csv"), toCsv(assignments), "utf8");
const changes = computeChanges(catalog, assignments);
writeFileSync(
  path.join(outDir, "changes.json"),
  JSON.stringify(changes, null, 2) + "\n",
  "utf8",
);
writeFileSync(
  path.join(outDir, "kpis.json"),
  JSON.stringify(computeKpis(catalog, assignments), null, 2) + "\n",
  "utf8",
);

console.log(`Wrote ${assignments.length} rows to output/assignments.csv`);
console.log(`Wrote output/changes.json (${Object.keys(changes).length} machines)`);
console.log("Wrote output/kpis.json");

function toCsv(rows: Assignment[]): string {
  const lines = ["visit_id,tt_number,status,reason"];
  for (const row of rows) {
    lines.push(
      [row.visitId, row.ttNumber ?? "", row.status, row.reason].join(","),
    );
  }
  return lines.join("\n") + "\n";
}
