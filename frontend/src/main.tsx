import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import machinesCsv from "../../data/machines.csv?raw";
import machineTypesJson from "../../data/machine_types.json?raw";
import productsCsv from "../../data/products.csv?raw";
import targetsJson from "../../data/target_planograms.json?raw";
import visitsJson from "../../data/visits.json?raw";
import { assignVisits } from "../../shared/assignVisits.ts";
import { catalogFromSources } from "../../shared/parseCatalog.ts";
import { App } from "./App.tsx";
import "./styles.css";

const catalog = catalogFromSources({
  productsCsv,
  machineTypesJson,
  machinesCsv,
  visitsJson,
  targetsJson,
});

const assignmentByVisit = new Map(
  assignVisits(catalog).map((assignment) => [assignment.visitId, assignment]),
);

createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <App catalog={catalog} assignmentByVisit={assignmentByVisit} />
  </StrictMode>,
);
