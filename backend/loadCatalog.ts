import { readFileSync } from "node:fs";
import path from "node:path";
import { catalogFromSources } from "../shared/parseCatalog.ts";
import type { Catalog } from "../shared/types.ts";

export function loadCatalog(dataDir: string): Catalog {
  return catalogFromSources({
    productsCsv: readFileSync(path.join(dataDir, "products.csv"), "utf8"),
    machineTypesJson: readFileSync(path.join(dataDir, "machine_types.json"), "utf8"),
    machinesCsv: readFileSync(path.join(dataDir, "machines.csv"), "utf8"),
    visitsJson: readFileSync(path.join(dataDir, "visits.json"), "utf8"),
    targetsJson: readFileSync(path.join(dataDir, "target_planograms.json"), "utf8"),
  });
}
