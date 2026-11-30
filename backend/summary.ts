import path from "node:path";
import { fileURLToPath } from "node:url";
import { assignVisits } from "../shared/assignVisits.ts";
import { loadCatalog } from "./loadCatalog.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = loadCatalog(path.join(root, "data"));
const assignments = assignVisits(catalog);

const byStatus: Record<string, number> = {};
for (const assignment of assignments) {
  byStatus[assignment.status] = (byStatus[assignment.status] ?? 0) + 1;
}

console.log("Catalog");
console.log("  products     ", catalog.products.size);
console.log("  machine types", catalog.machineTypes.size);
console.log("  machines     ", catalog.machines.size);
console.log("  visits       ", catalog.visits.length);
console.log("  targets      ", catalog.targets.size);
console.log("Assignments", byStatus);

for (const assignment of assignments) {
  if (assignment.status !== "auto" || assignment.reason !== "gps") {
    console.log(
      `  ${assignment.visitId}  ${assignment.status.padEnd(9)} ${assignment.ttNumber ?? "-"}  ${assignment.reason}`,
    );
  }
}
