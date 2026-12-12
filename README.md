# BC Visual Composer

**See what Microsoft Dynamics 365 Business Central actually does when you press Post.**

**Try it: [bcvisualcomposer.lennoxfamily.net](https://bcvisualcomposer.lennoxfamily.net)** · version 1.1

BC Visual Composer is an interactive, visual explorer for Business Central processes. Pick a process such as
*Post Sales Order*, *Post Item Charge (Freight)* or *Post Payment Journal* and you get a diagram of every table,
codeunit and page involved. Then you step through it, or press play, and watch the posting happen:

- **Which objects run, in order.** Sales-Post → Sales Post Invoice → Gen. Jnl.-Post Line, and so on, with animated arrows.
  The diagram zooms to each step as you go.
- **Which tables are touched and how.** Each box gets **R**ead / **I**nsert / **M**odify / **D**elete badges as the posting goes.
- **What the data looks like.** Sample item ledger entries, value entries, customer ledger entries and G/L entries (debits
  and credits that balance) for each step.
- **Where you can hook in.** The integration events raised at each step, with the real AL signature, a one-click
  `[EventSubscriber]` stub, and the exact line in Microsoft's source where the event is raised.
- **What depends on setup.** Conditional steps and conditions (e.g. *only if Status = Open*) are marked in amber with a ◆.
- **How your own extension fits in.** Load an extension's AL source to see where it hooks into the standard processes
  and step through its code. It stays in your browser.

It is meant for consultants, developers and power users who think visually: to learn how posting works, to explain it
to others, or to find the right table or event before writing an extension.

![Post Sales Order, step 7: the diagram zoomed to the item movements, the step explained below, and Item Ledger Entry's details, source link and Microsoft Learn data on the right](docs/screenshot.png)

> Not affiliated with or endorsed by Microsoft. Business Central is a trademark of Microsoft. The process flows and sample
> data are a teaching model. Always confirm behaviour in your own environment and version.

## What you can do

### Find where something is used

Search for a table, codeunit, page or integration event by name or ID (`37`, `cu80`, `Cust. Ledger`, `OnBeforePostSalesDoc`)
to see every process and step that uses it, and what each step does to it. Click a step to jump straight there. Press
`/` to search from anywhere.

![Searching for "cust. ledger" lists Cust. Ledger Entry in eight processes, with the steps that insert, modify or read it](docs/images/search.png)

### Read Microsoft's source without leaving the page

Every standard object and event links to Microsoft's published AL source in
[microsoft/BCApps](https://github.com/microsoft/BCApps). **View source**, **raised here** and **declared** open an in-app
viewer that fetches the file from GitHub, highlights the AL, scrolls to the line and marks it. It has find-in-file and
an **Open on GitHub** link, and a small **GitHub ↗** link sits next to each one for anyone who'd rather go straight there.

![The source viewer showing OnBeforePostSalesDoc declared on line 9008 of SalesPost.Codeunit.al, with jump buttons for "declared" and "raised here"](docs/images/source-viewer.png)

### Load your own extension

Under **Your extensions**, choose **Load folder…** and pick an extension's source folder (the one with `app.json`), or
use **Zip / files…** for a `.zip`, or drag either onto the page. The AL is read in your browser and kept in its local
storage. **Nothing is uploaded**, and other people using the site never see it.

Where the extension subscribes to an event the standard processes use, that step gets an **EXT** marker and a note
saying what the subscriber does: when it exits early, what it writes, and any error that can stop the posting.

![Post Sales Order step 3 with the sample Credit Hold extension loaded: an EXT box in an Extensions lane, and a note listing its early exits, the table it writes and the error it can raise](docs/images/extension-hook.png)

Each entry point also gets its own walkthrough. The **Sequence** view shows the calls between objects in order, one row
at a time, with early exits, record reads and writes, and errors.

Code that standard BC never calls directly, such as your own posting codeunits, can be walked through too: click one of
your objects and press **▶ walk through** next to a procedure. The walkthrough follows its calls into your other
codeunits (including `Codeunit.Run`) and into procedures on your tables and table extensions.

![The walkthrough of the Credit Hold subscriber in the Sequence view: calls between Sales-Post, the extension's codeunits and the tables, with row 9 highlighted](docs/images/extension-sequence.png)

To try it, load the made-up sample in [`examples/credit-hold`](examples/credit-hold): a small extension that blocks
posting for customers over their credit limit.

### Use it in VS Code

The same app runs in a VS Code panel beside your AL, reading the extension in your open workspace.
[Download the extension](https://bcvisualcomposer.lennoxfamily.net/downloads/bc-visual-composer.vsix) (also linked
from the welcome screen and the footer), then in VS Code open **Extensions**, choose **…** > **Install from VSIX…** and
pick the file, or run `code --install-extension bc-visual-composer.vsix`. Then run **BC Visual Composer: Open**, or
right-click a procedure in an `.al` file and choose **Walk Through from Here**. See
[`vscode-extension/`](vscode-extension) for details. The download is rebuilt with every deploy of the site.

### First time here?

The welcome screen explains what the app does and offers a short **tour**. The tour spotlights each part of the app in
turn, then plays *Post Sales Order (Ship & Invoice)* from start to finish. Open it again any time from the logo.

| Welcome screen | The tour |
|---|---|
| ![Welcome screen with a short explanation, an about section, a feedback email and Take the tour](docs/images/welcome.png) | ![A tour stop spotlighting the step explanation, with the tour card explaining it](docs/images/tour.png) |

## Verified against Microsoft Learn, every week

Every object ID and name, and every event name used in the app, is checked automatically against Microsoft's
[Business Central application reference](https://learn.microsoft.com/en-us/dynamics365/business-central/application/)
(see [docs/learn-verification.md](docs/learn-verification.md)), and every object and event is found in Microsoft's source.
Clicking any object shows Microsoft's description, its namespace and app, the tables a codeunit is declared to
read/insert/modify/delete, and its full searchable event list.

A [GitHub Actions workflow](.github/workflows/docs-check.yml) repeats these checks every Monday. If everything still
matches it refreshes the data and redeploys; if Microsoft has renamed or removed something, it opens an issue instead.
The footer shows the date of the last successful check.

## Processes so far

20 processes and 168 steps, covering 96 BC objects and 110 event references, all verified on Microsoft Learn.

| Area | Processes |
|---|---|
| **Sales** | Post Sales Order (Ship & Invoice), Ship only, Invoice a Shipped Order, Prepayment Invoice, Sales Invoice, Credit Memo, Return Order, Cash Receipt Journal (applied), Apply Posted Customer Entries |
| **Purchase** | Post Purchase Order (Receive & Invoice), Receive only, Invoice a Received Order, Prepayment Invoice, Purchase Invoice, Credit Memo, Return Order, Item Charge (Freight), Payment Journal (applied), Apply Posted Vendor Entries |
| **Finance** | Post Purchase Journal |

The data is static today (a modelled scenario with sample records). A live mode that reads a real BC sandbox is on the roadmap.

## Feedback

Found a bug, or a process that looks wrong, or one you'd like added? Email
[iain@lennoxfamily.net](mailto:iain@lennoxfamily.net?subject=BC%20Visual%20Composer%20feedback) or
[open an issue](https://github.com/iainlennox/-BC-Visual-Composer/issues). Built by Iain Lennox
([notes.lennoxfamily.net](https://notes.lennoxfamily.net)).

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run check      # validate process data (unknown objects, layout overlaps, G/L balance)
npm run learn      # verify every object ID/name and event name against Microsoft Learn, refresh official metadata
npm run source     # find every object and event in Microsoft's AL source (microsoft/BCApps) for the source links
npm run ext-check -- examples/credit-hold --verbose   # what the app generates from an extension
python3 -I scripts/weekly_check.py                   # the weekly check, as the workflow runs it
```

The URL links to a specific step, and to an object on it: `#sales-order-post/7/ILE`.

### Keyboard shortcuts

| Keys | What |
|---|---|
| `→` `←` | Next / previous step (one call at a time in the Sequence view) |
| `↓` `↑` | Next / previous call (Sequence view) |
| `Space` | Play / pause |
| `F` | Focus: hide, fade or show the boxes the current step doesn't touch |
| `/` | Search tables, codeunits and events across all processes |
| `Esc` | Close the details panel, search, source viewer or tour |
| `?` | Show the shortcut list |

Drag a panel's edge to resize it, and double-click the edge to hide it. **↺ Reset** in the top bar clears everything the
app remembers in your browser (loaded extensions, panel sizes, settings) and starts fresh.

## How it's built

React 18, TypeScript and Vite, with [React Flow](https://reactflow.dev) for the diagrams. It is a static site, hosted on
Azure Static Web Apps and deployed on every push to `main`.

| Path | What |
|---|---|
| `src/model.ts` | Types: `Process`, `Step`, `Touch` (object + op R/I/M/D/C), `Flow` (edge), `RecordSample`, `Sequence` |
| `src/data/catalog.ts` | Shared catalog of BC objects (table/codeunit ID, name, category, description, key fields) |
| `src/data/processes/<area>/*.ts` | One file per process: lane layout + ordered steps |
| `src/data/processes/{sales,purchase}/common.ts` | Shared lanes and sample G/L accounts so scenarios stay consistent (and reference each other) |
| `src/data/validate.ts` | Data checks (also logged to the browser console in dev) |
| `src/data/learn.ts`, `learn.generated.json` | Microsoft Learn metadata (generated by `npm run learn`) |
| `src/data/source.ts`, `source.generated.json` | Where each object and event is in BCApps (generated by `npm run source`) |
| `src/ext/` | Loaded extensions: AL reader (`parseAL.ts`), file/zip loading (`load.ts`), generated processes and overlays (`build.ts`), local storage (`store.ts`) |
| `src/state.ts` | Works out node and edge state (future / active / done) for the current step |
| `src/components/` | Diagram (`FlowCanvas`, `BCNode`, `FlowEdge`), `SequenceView`, `StepPanel`, `ProcessList`, `NodeDetail` + `LearnPanel`, `SourceViewer`, `GlobalSearch`, `Legend`, `Welcome`, `Tour`, `ShortcutHelp`, `ExtensionPanel`, `Splitter` |
| `scripts/` | `check.ts`, `ext-check.ts`, `learn_sync.py`, `learn_lookup.py`, `source_sync.py`, `weekly_check.py` |
| `examples/credit-hold/` | The sample extension |
| `.github/workflows/` | Deploy to Azure Static Web Apps, and the weekly docs check |

### Adding a process

1. Add any missing objects to `catalog.ts`.
2. Create `src/data/processes/<area>/<name>.ts` exporting a `Process` (set `area` and `group` for the sidebar). In `layout`, give each object a `lane` (column) and `row`.
   Each `step` lists its `touches` and its `flows`. The diagram's edges are built from all the flows.
3. Register it in `src/data/processes/index.ts` (and remove it from `PLANNED`).
4. Run `npm run check`, then `npm run learn` and `npm run source` to verify and link any new objects and events. Steps
   with a `condition` show dashed amber on the diagram.

## Loading extensions: details

- **Extension map.** One step for each place where standard BC hands control to the extension (each event subscriber, and
  each trigger in a page or table extension), showing what it calls and which tables it reads and writes.
- **Walkthroughs.** For each entry point there is a step-by-step process that follows the code's calls in order. It shows
  early-exit guards, record reads and writes (temporary records are called out), calls into standard code, messages, and
  errors that can stop the transaction. The Sequence view steps through it one call at a time.
- **Hooks on standard processes.** Where an extension subscribes to an event the built-in processes use (for example
  `Sales-Post` `OnBeforePostSalesDoc`), that step gets an **EXT** marker. The subscriber appears in an *Extensions* lane,
  with a link to its walkthrough. You can turn this off with **Show hooks on standard processes**.

The diagrams come from a lightweight static reading of the AL, not a compiler. They show what the code *can* do, not
which branches run, and procedures that only return a value are folded into their caller. A compiled `.app` only works if
it was built with source included, so load the source folder where you can. `.alpackages` and other dependency folders are
skipped.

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

What is *not* verified by Learn: the step order, which codeunit calls which, and the sample data. These are a teaching model
built from how Base Application posting works. The declared permissions on each codeunit, and the source links, are a
useful cross-check.

## Links to Microsoft's source

Microsoft publishes the Base Application, Business Foundation and System Application source in
[microsoft/BCApps](https://github.com/microsoft/BCApps). `npm run source` (`scripts/source_sync.py`, standard library
plus `git`) takes a shallow, sparse clone of just those folders into `.cache/bcapps` (about 250 MB), then:

- finds each catalog object's `.al` file by its `codeunit 81 "…"` header and checks the name matches;
- finds the line where each referenced event is declared and the first line where it is raised;
- writes `src/data/source.generated.json` (bundled) and `public/source/<key>.json` (the line of every event an
  object declares, lazy-loaded), and exits non-zero if anything can't be found.

Links are pinned to the commit the clone is at, so line numbers stay right as Microsoft changes the code. Use
`--refresh` to move to the latest `main`, then re-run `npm run check`. The in-app viewer
(`src/components/SourceViewer.tsx`) fetches files from `raw.githubusercontent.com`: GitHub's own pages can't be shown
inside another site, but the raw files can be fetched from one.

## Weekly check

`.github/workflows/docs-check.yml` runs every Monday at 06:00 UTC (and on demand from the Actions tab). It runs
`scripts/weekly_check.py`, which re-reads Microsoft Learn and the BCApps source and runs `npm run check`:

- **Everything still matches:** the refreshed data (the footer's "verified" date, descriptions, event lists, source
  line numbers) is committed to `main` and deployed.
- **Something changed at Microsoft** (an object renamed, an event removed): nothing is committed and an issue labelled
  `docs-drift` lists what to fix, with Learn's "did you mean" suggestions. The next passing run closes it.
- **The check couldn't run** (network, a crash): nothing is committed and the issue says so.

Run the same check locally with `python3 -I scripts/weekly_check.py` (report in `.cache/weekly-report.md`).

## Roadmap

- **Sales:** done.
- **Purchase:** done (incl. item charges / landed cost and the payment journal).
- **Next:** general journal, reverse a transaction, item journal, adjust cost, transfer orders.
- **Live sandbox mode:** add a `DataSource` interface with `static` and `live` implementations. Live mode would:
  - authenticate with Entra ID (MSAL, device code or SPA) against a BC sandbox;
  - read the entries a real posting created through API v2.0 (`generalLedgerEntries`, `customerLedgerEntries`,
    `itemLedgerEntries`, `salesInvoices`, …), filtered by document number;
  - optionally use a small AL extension with custom API pages for tables v2.0 doesn't expose (Value Entry, VAT Entry,
    Item Application Entry, G/L Register). Event subscribers could record the actual call sequence during a posting.
- **Compare mode:** diff two postings (for example Ship only vs Ship & Invoice, or Automatic Cost Posting on vs off).

## License

[MIT](LICENSE), for this project's own code, including the VS Code extension. Business Central, Microsoft Learn and
the BCApps source belong to Microsoft: the descriptions taken from Learn, and the source shown from
[microsoft/BCApps](https://github.com/microsoft/BCApps), stay under Microsoft's own terms.
