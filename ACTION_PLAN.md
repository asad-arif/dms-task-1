# Action plan

Time box from the briefing: about 2 hours. Do the blocks in order. Commit at the end of each block. A working Must part is the goal. Should starts only after `assignments.csv` and `changes.json` are correct.

## Must

### 1. Import (about 15 min)

Load `data/` into one catalog:

- products, keyed by `product_id`
- machine types, keyed by id, layout kept as `rows: number[]` (slots per row, top row first)
- machines, keyed by `tt_number`
- visits, as a list (a visit has no machine id yet)
- target planograms, keyed by `tt_number`

Check: 50 products, 4 types, 25 machines, 55 visits, 14 targets.

Why first: every later step joins on these ids. A wrong id here breaks the grid, the change report, and the KPIs at the same time.

### 2. Assign visits, export `output/assignments.csv` (about 30 min)

For each visit:

1. Identical copy of another upload → `duplicate` (keep the lower `visit_id`).
2. No machine within 30 m → `manual`, empty `tt_number`. Do not widen the radius with `accuracy_m`.
3. One machine within 30 m → `auto`, reason `gps`.
4. Several machines, type hint matches exactly one → `auto`, reason `type_hint`.
5. No hint, slot shape matches exactly one candidate → `auto`, reason `slot_layout`.
6. Anything still unclear → `manual`. Do not guess.

Known cases this must get right: V5248 and V5251 (hint picks the spiral machine), V5048 (no hint, shape picks the machine), V5142 (nearest machine is kilometres away → manual), V5219 / V5262 (same photo twice).

### 3. Planogram view and review (about 30 min)

Select a visit and draw the grid from the assigned machine’s `rows`. Each cell shows brand and variant.

- Needs review: confidence &lt; 0.75, or status `unknown` or `unlisted`.
- Sold out is visible on its own, even when the slot does not need review.
- Reviewer can confirm, pick a product from a search list, or mark the slot unknown.
- Corrections live in `localStorage` and survive reload.
- Export reads the original slots, never the corrections.

### 4. Change report, export `output/changes.json` (about 20 min)

Machines with at least two assigned visits that are not duplicates. Compare the latest visit with the one immediately before it.

- **added** — product id in the latest set only
- **removed** — product id in the previous set only
- **moved** — product id in both, set of `(row, slot)` differs
- **sold_out_changed** — a position whose sold-out flag differs
- Ignore slots with no `product_id` for added, removed, and moved

## Should (about 15 min, after Must exports)

KPIs from the latest visit of each machine, written to `output/kpis.json`:

- listing rate per SKU
- CLIENT share per machine type
- out-of-stock rate
- recognition accuracy per machine type (all slots, and confident slots only)

## Could (only with time left)

- PostgreSQL schema and import script
- Edit slots-per-row for a machine type in the UI
- A “still needs review” filter, because that is what the reviewer actually does

## Hand-in (last 10 min)

`DEVLOG.md` (start and end time, approach, data issues, assumptions), 2–3 screenshots, one fresh `npm run export`.
