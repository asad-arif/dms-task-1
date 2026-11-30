# Run the prototype

```bash
npm install
npm run dev
```

Open http://localhost:5173. Pick a visit, review a highlighted slot, reload the page: the correction is still there.

`npm run export` rewrites `output/assignments.csv`, `output/changes.json`, and `output/kpis.json` from `data/` and does not read reviewer corrections.

`npm run import-sql` writes `output/import.sql` (schema plus rows) from the same files. Load it with `psql "$DATABASE_URL" -f output/import.sql` when Postgres is available. Layout edits in the browser are not part of that file.

---

# Task 1 – Planogram Visit Review & Change Report

**Time box:** 90–120 minutes of work. Please note your start and end time.
**Stack:** Node.js + TypeScript (or JavaScript). Frontend framework is up to you. PostgreSQL is optional.
**AI tools:** Encouraged. Use any coding assistant you like.
**Afterwards:** a 15-minute call in which you demo your app and talk us through your decisions.

---

## 1. Context

We are building a **planogram scanner** for vending machines. Field sales reps take a photo of a machine on site. A recognition engine (already built, **out of scope** for this task) detects the slot grid and predicts which product sits in each slot. It also returns a confidence score for each slot.

Recognition is never 100% correct, so an internal team reviews the uncertain results. The field team also wants to know above all **what has changed since the last visit** to a machine.

Your job is to build a first prototype of this review module, using the demo data in `data/`.

A short briefing deck (`Task1_Briefing.pptx`) explains the background with pictures. Everything you need is also in this README.

### Background & glossary

| Term | Meaning |
|---|---|
| **Vending machine** | A cigarette vending machine at a kiosk or petrol station. Its front shows products in a grid of slots. |
| **Slot** | One position in the grid, identified by `row` and `slot` as printed on the machine (both start at 1, row 1 is the top). Each slot holds one product. The same product can sit in several slots. |
| **Planogram** | The full assignment "which product sits in which slot" for one machine at one point in time. |
| **Machine type** | The model of the machine. It defines how many rows there are and how many slots each row has. Four types exist in the data: touchscreen, push-button, glass front with keypad, spiral. |
| **TT number** | The unique ID of a machine (`tt_number`). |
| **SKU / product_id** | One product variant from the product master, e.g. "Aurora Red, 20 pack" = `ZAS-100111`. |
| **Visit** | One photo upload by a field rep at a machine, plus the recognition result for every slot. A machine is usually visited every 2–3 weeks. |
| **CLIENT** | Our client, a manufacturer. All other manufacturers are competitors. `operator = CLIENT_VENDING` marks machines run by the client; only for these machines is the target planogram known. |
| **Target planogram** | The planogram the operator portal says the machine should have. For client machines it is valid as of the latest visit. |
| **Listed** | A product is "listed" in a machine if it appears in at least one slot. |
| **Sold out / out-of-stock** | The slot shows a "sold out" banner. The product is still recognized and still listed. |
| **Review** | An internal reviewer checks uncertain slots and confirms or corrects them. |

**Where `machine_type_hint` comes from:** the field rep picks the machine type in the app before taking the photo. It is optional, so it is missing for some visits. When it is present, treat it as reliable.

**GPS:** `gps.accuracy_m` is the accuracy the phone reports, for information only. Use the 30 m rule from section 3 as written.

**Example visit** (shortened to 3 slots):

```json
{
  "visit_id": "V5216",
  "captured_at": "2026-10-28T10:52:00+01:00",
  "rep": "rep_03",
  "gps": { "lat": 48.209606, "lon": 16.390124, "accuracy_m": 5 },
  "machine_type_hint": "BUTTON_35",
  "photo": "photos/V5216.jpg",
  "slots": [
    { "row": 1, "slot": 1, "product_id": "ZAS-101136", "confidence": 0.881, "status": "ok",       "raw_label": null },
    { "row": 1, "slot": 2, "product_id": "ZAS-100869", "confidence": 0.62,  "status": "ok",       "raw_label": null },
    { "row": 1, "slot": 3, "product_id": null,         "confidence": 0.0,   "status": "unknown",  "raw_label": null }
  ]
}
```

Here slot 1/2 needs review (confidence below 0.75), and so does slot 1/3 (unreadable).

## 2. The data (`data/`)

| File | Content |
|---|---|
| `products.csv` | Product master data, one row per SKU. `manufacturer = CLIENT` marks our client's products. |
| `machine_types.json` | Grid layout per machine type. `rows` = number of slots per row, top row first. Not every type is a regular rectangle. |
| `machines.csv` | Known machines with ID (`tt_number`), type, address, GPS position, operator. |
| `visits.json` | Recognition output: one entry per photo upload, with GPS, timestamp, an optional `machine_type_hint`, and one entry per slot. |
| `target_planograms.json` | For client-operated machines, the exact planogram is known from the operator portal. It is valid as of the latest visit. `planogram[r][s]` uses **0-based** array indices. |

**Slot fields in `visits.json`:**
- `row`, `slot`: position as printed on the machine. Numbering **starts at 1**, so row 1 / slot 1 is `planogram[0][0]`.
- `product_id`: the predicted SKU, or `null`
- `confidence`: a value from 0 to 1
- `status`: one of
  - `ok`
  - `sold_out` (the product is recognized, but the slot shows a "sold out" banner)
  - `unknown` (the slot was unreadable; `product_id` is `null`)
  - `unlisted` (a product was detected that is not in the product master; `product_id` is `null`, the detected name is in `raw_label`)

There are no photos. The `photo` field is a placeholder.

As with any real upload stream, the data is not perfectly clean. If something looks odd, handle it sensibly and note it in your DEVLOG.

## 3. What to build

Work through the list in order. **You are not expected to finish everything.** A working Must part with clear notes is better than a half-working everything.

### Must

1. **Import:** Load all files into a sensible internal data model.
2. **Visit → machine assignment:** Uploads carry no machine ID, so you need to assign each visit to a machine.
   - A machine is a candidate if it is within **30 m** of the visit's GPS position.
   - If there is more than one candidate, use any other information in the data to decide.
   - If you still cannot decide with confidence, mark the visit as `manual`. **Do not guess.**
3. **Planogram view:** For a selected visit, render the slot grid according to its machine type. Each slot shows brand and variant.
   - Highlight slots that need review: `confidence < 0.75`, `unknown`, or `unlisted`.
   - Make sold-out slots visible.
4. **Review:** A reviewer can confirm or correct a slot that needs review.
   - Correcting means picking a product from a searchable product list, or marking the slot as unknown.
   - Corrections must survive a page reload.
5. **Change report:** For every machine with at least two visits, compare the latest visit with the previous one. Use these definitions:
   - **added**: a `product_id` that is in the latest visit but not in the previous one
   - **removed**: a `product_id` that is in the previous visit but not in the latest one
   - **moved**: a `product_id` that is in both visits, but its set of slot positions differs
   - **sold_out_changed**: a slot position whose sold-out status differs between the two visits
   - Ignore slots without a `product_id` for added, removed and moved.

### Should

6. **KPIs**, based on the latest visit of each machine:
   - **listing rate per SKU:** the share of machines where the SKU appears at least once
   - **CLIENT share per machine type:** CLIENT slots ÷ slots with a `product_id`
   - **out-of-stock rate:** sold-out slots ÷ all slots
   - **recognition accuracy per machine type:** for machines with a target planogram, compare the latest visit with the target. Report two values: all slots, and only slots with confidence ≥ 0.75 and status `ok` or `sold_out`.

### Could

7. A PostgreSQL schema plus an import script.
8. Let the user adjust the number of slots per row for a machine type in the UI. (Real case: some glass-front machines differ from the standard layout.)
9. Anything you think adds real value for a reviewer. Tell us why.

## 4. What to hand in

Send us a zip file or a link to a Git repository. **Commit regularly** (for example every 20–30 minutes), so we can follow how you worked.

1. **Code**, with a `README.md` that explains how to start the app in under 2 minutes.
2. **An export command** (for example `npm run export`) that writes these files from the original data, **without reviewer corrections**:

   | File | Content |
   |---|---|
   | `output/assignments.csv` | Columns `visit_id, tt_number, status, reason`. `status` is `auto`, `manual` or `duplicate`. `tt_number` is empty for `manual`. `reason` is a short text, e.g. `gps`, `type_hint`. |
   | `output/changes.json` | `{ "<tt_number>": { "previous_visit", "latest_visit", "added": [product_id], "removed": [product_id], "moved": [product_id], "sold_out_changed": [[row, slot]] } }` |
   | `output/kpis.json` *(Should)* | `{ "listing_rate": {product_id: share}, "client_share_by_type": {type: share}, "oos_rate": share, "recognition_accuracy": {type: {"all": share, "confident": share}} }`. Shares are values from 0 to 1. |

   Please run the export once and include the `output/` folder.
3. **`DEVLOG.md`**, half a page, bullet points are fine:
   - start and end time
   - your approach, and what you did first
   - data issues you found, and how you handled them
   - the assumptions you made
   - where the AI tool helped and where it misled you, with 2–3 example prompts
   - what you would do next with one more day
4. **Screenshots** of the planogram view and the review step (2–3 images).

## 5. How we evaluate

| Area | What we look for |
|---|---|
| Correctness | Assignments, change report and KPIs follow the rules above |
| Understanding | Sensible assumptions, written down; no guessing when the data is ambiguous |
| Approach | Priorities, incremental progress (visible in the commits) |
| Code & UX | Readable structure; a UI a reviewer could actually work with |
| AI usage | Effective prompting, critical review of generated code |
| Communication | DEVLOG and call: clear, honest, to the point |

Questions are welcome at any time. Email us, just as you would ask a product owner.

Good luck!
