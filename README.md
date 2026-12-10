# BC Visual Composer

**See what Microsoft Dynamics 365 Business Central actually does when you press Post.**

BC Visual Composer is an interactive, visual explorer for Business Central processes. Pick a process such as
*Post Sales Order*, *Post Item Charge (Freight)* or *Post Payment Journal* and you get a diagram of every table, codeunit and page involved.
Then you step through it, or press play, and watch the posting happen:

- **Which objects run, in order.** Sales-Post → Sales Post Invoice → Gen. Jnl.-Post Line, and so on, with animated arrows.
- **Which tables are touched and how.** Each box gets **R**ead / **I**nsert / **M**odify / **D**elete badges as the posting goes.
- **What the data looks like.** Sample item ledger entries, value entries, customer ledger entries and G/L entries (debits
  and credits that balance) for each step.
- **Where you can hook in.** The integration events raised at each step, with the real AL signature and a one-click
  `[EventSubscriber]` stub.
- **What depends on setup.** Conditional steps (e.g. *only if Automatic Cost Posting is on*) are drawn dashed amber.

It is meant for consultants, developers and power users who think visually: to learn how posting works, to explain it
to others, or to find the right table or event before writing an extension.

![BC Visual Composer showing Post Sales Order step 10 with the Microsoft Learn panel open](docs/screenshot.png)

### Verified against Microsoft Learn

Every object ID and name, and every event name used in the app, is checked automatically against Microsoft's
[Business Central application reference](https://learn.microsoft.com/en-us/dynamics365/business-central/application/)
(see [docs/learn-verification.md](docs/learn-verification.md)). Clicking any object shows Microsoft's description, its
namespace and app, the tables a codeunit is declared to read/insert/modify/delete, and its full searchable event list.

### Processes so far

20 processes and 168 steps, covering 96 BC objects and 110 event references, all verified on Microsoft Learn.

| Area | Processes |
|---|---|
| **Sales** | Post Sales Order (Ship & Invoice), Ship only, Invoice a Shipped Order, Prepayment Invoice, Sales Invoice, Credit Memo, Return Order, Cash Receipt Journal (applied), Apply Posted Customer Entries |
| **Purchase** | Post Purchase Order (Receive & Invoice), Receive only, Invoice a Received Order, Prepayment Invoice, Purchase Invoice, Credit Memo, Return Order, Item Charge (Freight), Payment Journal (applied), Apply Posted Vendor Entries |
| **Finance** | Post Purchase Journal |

The data is static today (a modelled scenario with sample records). A live mode that reads a real BC sandbox is on the roadmap.

> Not affiliated with or endorsed by Microsoft. Business Central is a trademark of Microsoft. The process flows and sample
> data are a teaching model. Always confirm behaviour in your own environment and version.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run check    # validate process data (unknown objects, layout overlaps, G/L balance)
npm run learn    # verify every object ID/name and event name against Microsoft Learn, refresh official metadata
npm run source   # find every object and event in Microsoft's AL source (microsoft/BCApps) for "View source" links
```

Keys: `←` `→` step, `Space` play/pause, `Esc` closes the detail panel. The URL (`#sales-order-post/7`) links to a specific step.

## How it's built

| Path | What |
|---|---|
| `src/model.ts` | Types: `Process`, `Step`, `Touch` (object + op R/I/M/D/C), `Flow` (edge), `RecordSample` |
| `src/data/catalog.ts` | Shared catalog of BC objects (table/codeunit ID, name, category, description, key fields) |
| `src/data/processes/<area>/*.ts` | One file per process: lane layout + ordered steps |
| `src/data/processes/{sales,purchase}/common.ts` | Shared lanes and sample G/L accounts so scenarios stay consistent (and reference each other) |
| `src/data/validate.ts` | Data checks (also logged to the browser console in dev) |
| `src/ext/` | Loaded extensions: AL reader (`parseAL.ts`), file/zip loading (`load.ts`), generated processes and overlays (`build.ts`), local storage (`store.ts`) |
| `src/state.ts` | Works out node and edge state (future / active / done) for the current step |
| `src/components/` | React Flow canvas, step panel, process list, object detail drawer |

## Load your own extension

You can see how a custom extension plugs into Business Central without adding it to this app. In the sidebar, under
**Your extensions**, choose **Load folder…** and pick the extension's folder (the one with `app.json`). You can also choose
**Zip / files…** for a `.zip` of the source, or drag either onto the page.

- **It stays on your machine.** The AL source is read in your browser and kept in its local storage, so it is still there
  next time. Nothing is uploaded. Click **×** to remove it. Other people using the site never see it.
- **Extension map.** One step for each place where standard BC hands control to the extension (each event subscriber, and
  each trigger in a page or table extension), showing what it calls and which tables it reads and writes.
- **Walkthroughs.** For each entry point there is a step-by-step process that follows the code's calls in order. It shows
  early-exit guards, record reads and writes (temporary records are called out), calls into standard code, messages, and
  errors that can stop the transaction.
- **Hooks on standard processes.** Where an extension subscribes to an event the built-in processes use (for example
  `Sales-Post` `OnBeforePostSalesDoc`), that step gets an **EXT** marker. The subscriber appears in an *Extensions* lane,
  with a link to its walkthrough. You can turn this off.

The diagrams come from a lightweight static reading of the AL, not a compiler. They show what the code *can* do, not
which branches run, and procedures that only return a value are folded into their caller. A compiled `.app` only works if
it was built with source included, so load the source folder where you can. `.alpackages` and other dependency folders are
skipped.

To check what gets generated from the command line:

```bash
npm run ext-check -- ../my-extension --verbose
```

### Adding a process

1. Add any missing objects to `catalog.ts`.
2. Create `src/data/processes/<area>/<name>.ts` exporting a `Process` (set `area` and `group` for the sidebar). In `layout`, give each object a `lane` (column) and `row`.
   Each `step` lists its `touches` and its `flows`. The diagram's edges are built from all the flows.
3. Register it in `src/data/processes/index.ts` (and remove it from `PLANNED`).
4. Run `npm run check`. Steps with a `condition` show dashed amber on the diagram.

## Accuracy & Microsoft Learn verification

`npm run learn` (`scripts/learn_sync.py`, standard library only) reads Microsoft Learn's
[Business Central application reference](https://learn.microsoft.com/en-us/dynamics365/business-central/application/)
for the Base Application and Business Foundation apps, then:

- checks every catalog object's **ID and name** against its Learn page;
- checks every **event** referenced in a step exists on that codeunit;
- writes `src/data/learn.generated.json` (namespace, official description, declared table permissions) and
  `public/learn/<key>.json` (full event list with descriptions and AL signatures, lazy-loaded);
- writes the report to `docs/learn-verification.md`, and exits non-zero on any mismatch.

Pages are cached in `.cache/learn`. Use `--refresh` to re-download. `python3 scripts/learn_lookup.py search "post invoice"`
and `python3 scripts/learn_lookup.py codeunit "Sales Post Invoice" --events` help when modelling new processes.

In the app, every object's detail panel shows the Learn data, and each event has a **Copy subscriber** button that
generates an `[EventSubscriber]` stub from the real signature.

## Weekly check

`.github/workflows/docs-check.yml` runs every Monday at 06:00 UTC (and on demand from the Actions tab). It runs
`scripts/weekly_check.py`, which re-reads Microsoft Learn and the BCApps source and runs `npm run check`:

- **Everything still matches:** the refreshed data (the footer's "verified" date, descriptions, event lists, source
  line numbers) is committed to `main` and deployed.
- **Something changed at Microsoft** (an object renamed, an event removed): nothing is committed and an issue labelled
  `docs-drift` lists what to fix, with Learn's "did you mean" suggestions. The next passing run closes it.
- **The check couldn't run** (network, a crash): nothing is committed and the issue says so.

Run the same check locally with `python3 -I scripts/weekly_check.py` (report in `.cache/weekly-report.md`).

## Links to Microsoft's source

Microsoft publishes the Base Application, Business Foundation and System Application source in
[microsoft/BCApps](https://github.com/microsoft/BCApps). `npm run source` (`scripts/source_sync.py`, standard library
plus `git`) takes a shallow, sparse clone of just those folders into `.cache/bcapps` (about 250 MB), then:

- finds each catalog object's `.al` file by its `codeunit 81 "…"` header and checks the name matches;
- finds the line where each referenced event is declared and the first line where it is raised;
- writes `src/data/source.generated.json` (bundled) and `public/source/<key>.json` (the line of every event an
  object declares, lazy-loaded), and exits non-zero if anything can't be found.

Links are pinned to the commit the clone is at, so line numbers stay right as Microsoft changes the code. Use
`--refresh` to move to the latest `main`, then re-run `npm run check`. In the app, the detail panel has
**View source**, a step's integration events have **raised here** and **declared**, and each event in the Learn list
has **Source, line N**. These open an in-app viewer (`src/components/SourceViewer.tsx`) that fetches the file from
`raw.githubusercontent.com` (GitHub pages can't be framed; the raw files allow cross-origin fetches), highlights AL,
scrolls to and marks the lines, and has find-in-file and **Open on GitHub**. A small **GitHub ↗** link sits next to
each one for anyone who'd rather go straight there.

What is *not* verified by Learn: the step order, which codeunit calls which, and the sample data. These are a teaching model
built from how Base Application posting works. The declared permissions on each codeunit are a useful cross-check.

## Roadmap

- **Sales:** done.
- **Purchase:** done (incl. item charges / landed cost and the payment journal).
- **Next:** general journal, reverse a transaction, item journal, adjust cost, transfer orders.
- **Later:** general journal, reversal, item journal, adjust cost, transfers.
- **Live sandbox mode:** add a `DataSource` interface with `static` and `live` implementations. Live mode would:
  - authenticate with Entra ID (MSAL, device code or SPA) against a BC sandbox;
  - read the entries a real posting created through API v2.0 (`generalLedgerEntries`, `customerLedgerEntries`,
    `itemLedgerEntries`, `salesInvoices`, …), filtered by document number;
  - optionally use a small AL extension with custom API pages for tables v2.0 doesn't expose (Value Entry, VAT Entry,
    Item Application Entry, G/L Register). Event subscribers could record the actual call sequence during a posting.
- **Compare mode:** diff two postings (for example Ship only vs Ship & Invoice, or Automatic Cost Posting on vs off).
