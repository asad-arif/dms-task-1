# What we implement

A small TypeScript app. Pure functions do the rules. A thin UI does the review. Review edits never feed the export.

## Layout

```
shared/               rules used by both sides, no filesystem, no React
  types.ts            domain types
  geo.ts              distance in metres
  parseCatalog.ts     parse the five files
  assignVisits.ts     visit → machine
  slotRules.ts        which slots need review, which layout to draw
backend/              Node only
  loadCatalog.ts      read data/ from disk
  summary.ts          npm run summary
  export.ts           npm run export
frontend/             React + Vite
  index.html
  src/main.tsx        entry
  src/App.tsx         visit list, grid, review panel
  src/reviewStore.ts  localStorage overlay
output/               generated, no reviewer corrections
```

`npm run export` always starts from the files in `data/`. It does not read `localStorage`.

## Domain model

Three layers, kept apart on purpose.

**Catalog (read-only).** `Map`s for products, machine types, machines, and targets, because the app looks them up by id. Visits stay a list until assignment attaches a machine.

**Assignment (derived).** One row per visit: `visit_id`, `tt_number`, `status` (`auto` | `manual` | `duplicate`), `reason`. This is `output/assignments.csv`. A manual row has an empty `tt_number`.

**Review overlay (the only editable state).** Key `${visitId}:${row}:${slot}`. Value is confirm, a replacement `product_id`, or unknown (`product_id` null). Stored in the browser. The change report ignores it.

Positions stay 1-based everywhere in the app. Subtract 1 only when indexing a target planogram: row 1 / slot 1 is `planogram[0][0]`.

Machine layout is `rows: number[]`, not a width and a height. `GLASS_5R` is 8, 8, 8, 7, 6.

## Assignment rules

Distance is haversine, Earth radius 6,371,000 m. A machine is a candidate at **30 m or closer**. `gps.accuracy_m` is not part of the radius. The briefing says to apply the 30 m rule as written. V5142 has a 65 m accuracy and its nearest machine is about 11 km away, so it is `manual` with reason `no_candidate_within_30m`.

When several machines are inside 30 m:

- A `machine_type_hint` is reliable. If it matches exactly one candidate, assign that machine, reason `type_hint`. If it matches none, do not fall back to a different type. Mark `manual`, reason `type_hint_conflict`.
- With no hint, compare the visit’s per-row slot counts with each candidate’s layout. Exactly one match → `auto`, reason `slot_layout`.
- Zero or several matches → `manual`, reason `ambiguous`.

Duplicates: same `captured_at`, same GPS, same slots. Keep the lowest `visit_id` and run the rules above. The other row is `duplicate`, reason `identical_upload`, with the same `tt_number` when the keeper was assigned. In this data that pair is V5219 (kept) and V5262 (duplicate).

## Planogram and review

The grid for a visit is the layout of the **assigned machine**. A manual visit is still drawn, using the type hint only, and the page says it is not assigned. Drawing it is not an assignment. The export still leaves `tt_number` empty.

`npm run dev` opens a React page (Vite). The list is sorted so visits with slots still to review come first. Corrections are stored in `localStorage` under `planogram-review-v1`. React does not own the rules: it calls the same `assignVisits` and `needsReview` functions as the export.

A slot needs review when `confidence < 0.75`, or `status` is `unknown` or `unlisted`. Sold out stays a product and stays listed. It is drawn with a banner. It also needs review when its confidence is under 0.75.

Correcting a slot means choosing a product from the master (search by id, brand, variant) or setting it to unknown. Confirm means “the prediction is right”.

## Change report

Group assigned, non-duplicate visits by `tt_number`. Sort by `captured_at`. Need at least two. Compare only the last two. A machine with one visit is absent from `changes.json`. A machine with three visits does not use the oldest one.

For added, removed, and moved, build a set of `product_id` and, for each id, the set of `(row, slot)`. Skip slots whose `product_id` is null.

`sold_out_changed` is a list of `[row, slot]` where one visit has `status === "sold_out"` and the other does not. Positions are compared even when one side has no product.

`npm run export` writes this as `output/changes.json`. The Changes screen shows the same numbers. Review corrections are not included.

## KPIs (Should, same latest-visit set)

Denominator for listing rate: machines that have a latest assigned visit.

- **listing rate** — machines where the SKU appears in at least one slot, divided by that denominator
- **CLIENT share by type** — slots whose product manufacturer is `CLIENT`, divided by slots that have a `product_id`, grouped by machine type
- **out-of-stock rate** — one number: sold-out slots divided by all slots
- **recognition accuracy by type** — only machines with a target. A slot matches when the visit `product_id` equals the target cell. Report `all` (every slot) and `confident` (confidence ≥ 0.75 and status `ok` or `sold_out`)

## Could

**Postgres.** `backend/schema.sql` is the table shape: products, machine types (rows as an integer array), machines, visits, visit slots, targets, target cells. `npm run import-sql` reads `data/` through the same catalog parser and writes `output/import.sql`. If `DATABASE_URL` is set and `psql` is installed, it loads that file. Reviewer corrections and layout edits are not in it.

**Slots per row.** The Layouts screen can change every machine of a type, or one machine. A machine edit wins over the type edit. Both stay in `localStorage` (`planogram-layout-v1`). The grid uses them. Assignment and `npm run export` keep the file layout, because one glass-front machine can differ without changing the scored files.

**Still to review.** The visit list chip **To review** shows how many visits still have an open slot, and hides the ones that are done. On a visit, **Next slot to review** jumps to the next open slot. That is the reviewer’s actual queue.

## Assumptions to defend

- 30 m is a hard cutoff. Phone accuracy does not expand it.
- Type hint beats a slightly closer machine of another type.
- With no hint, the recognized grid shape is fair evidence, because the four layouts have different shapes.
- The second identical upload is a duplicate, not a second visit.
- “Previous visit” means the visit immediately before the latest, not the first visit on record.
- Review corrections are a display layer. The scored export uses raw recognition.
