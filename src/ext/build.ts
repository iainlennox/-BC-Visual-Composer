// Turns a parsed extension into things the visualiser already understands: catalog objects,
// generated processes (one walkthrough per entry point, plus an extension map) and overlays that
// mark where the extension hooks into the built-in standard processes.

import type { BCObject, Category, Fact, Flow, LayoutNode, ObjectKind, Op, Process, SeqMessage, Sequence, Step, StepNote, Touch } from '../model';
import { CATALOG } from '../data/catalog';
import { parseEventRef } from '../data/learn';
import type { ALObject, Action, ParsedExtension, Procedure } from './parseAL';
import type { GitHubOrigin } from './github';

export interface LoadedExtension {
  /** Unique slug, used in object keys and process ids. */
  slug: string;
  parsed: ParsedExtension;
  /** Set when loaded from GitHub. */
  github?: GitHubOrigin;
  /** Set when read from the open VS Code workspace: the app's folder there (see ext/load). */
  workspace?: string;
}

const KIND_OF: Record<string, ObjectKind | undefined> = {
  table: 'table',
  tableextension: 'table',
  codeunit: 'codeunit',
  page: 'page',
  pageextension: 'page',
  report: 'report',
  reportextension: 'report',
};
const KEY_SHORT: Record<string, string> = {
  table: 'T',
  tableextension: 'TE',
  codeunit: 'CU',
  page: 'P',
  pageextension: 'PE',
  report: 'R',
  reportextension: 'RE',
};

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'ext';

const OP_VERB: Record<Op, string> = { R: 'Reads', I: 'Inserts into', M: 'Modifies', D: 'Deletes from', C: 'Runs' };
const TABLE_EVENT_OP: [RegExp, Op][] = [
  [/Insert/i, 'I'],
  [/Modify|Validate|Rename/i, 'M'],
  [/Delete/i, 'D'],
];

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const uniq = <T,>(xs: T[]) => [...new Set(xs)];
/** End a sentence without doubling the full stop of names like "Cycle Mgt." */
const end = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);
const procIn = (method: string, obj: string) => `${method} (${obj})`;

interface TraceStep {
  o: ALObject;
  p: Procedure;
  depth: number;
  caller?: { o: ALObject; p: Procedure };
}

interface Entry {
  o: ALObject;
  p: Procedure;
  /** Standard object raising the event / running the trigger, if any. */
  sourceKey?: string;
  sourceLabel: string;
  event: string;
  processId: string;
  processName: string;
  trace: TraceStep[];
}

class ExtContext {
  readonly objects = new Map<string, BCObject>();
  private readonly byName = new Map<string, ALObject>();
  private readonly keyOf = new Map<ALObject, string>();

  constructor(
    readonly ext: LoadedExtension,
    private readonly shared: Map<string, BCObject>,
  ) {
    const name = ext.parsed.manifest.name;
    for (const o of ext.parsed.objects) {
      const kind = KIND_OF[o.kind];
      this.byName.set(`${o.kind}:${o.name.toLowerCase()}`, o);
      if (!kind) continue;
      const key = `x-${ext.slug}-${KEY_SHORT[o.kind]}${o.id || slugify(o.name)}`;
      this.keyOf.set(o, key);
      const category: Category = kind === 'table' ? 'custom' : kind === 'page' ? 'ui' : 'logic';
      const extendsText = o.extends ? `Extends ${o.kind.replace('extension', '')} "${o.extends}".` : '';
      const description = [o.caption, o.description, extendsText].filter(Boolean).join(' ') || `${o.kind} from ${name}.`;
      this.objects.set(key, {
        key,
        kind,
        id: o.id,
        name: o.name,
        category,
        description,
        ext: {
          extension: name,
          slug: ext.slug,
          file: o.file,
          line: o.line,
          alKind: o.kind,
          extends: o.extends,
          procedures: o.procedures.map((p) => ({
            name: p.name,
            access: p.type === 'trigger' ? 'trigger' : p.access,
            subscribes: p.subscribes ? `${p.subscribes.objectType} "${p.subscribes.objectName}": ${p.subscribes.event}` : undefined,
            publishes: p.publishes,
            line: p.line,
          })),
        },
      });
    }
  }

  key(o: ALObject) {
    return this.keyOf.get(o);
  }

  find(kind: string, name: string) {
    return this.byName.get(`${kind.toLowerCase()}:${name.toLowerCase()}`);
  }

  /** Catalog key for an object referenced by name: the extension's own, the built-in catalog, or a placeholder. */
  resolve(kind: ObjectKind, name: string): string {
    const own = this.find(kind, name);
    if (own && this.key(own)) return this.key(own)!;
    const lower = name.toLowerCase();
    const std = Object.values(CATALOG).find((o) => !o.ext && !o.unmodelled && o.kind === kind && o.name.toLowerCase() === lower);
    if (std) return std.key;
    const key = `std-${kind}-${slugify(name)}`;
    if (!this.shared.has(key)) {
      this.shared.set(key, {
        key,
        kind,
        id: 0,
        name,
        category: kind === 'table' ? 'other' : kind === 'page' ? 'ui' : 'logic',
        description: 'A standard (or other app’s) object that a loaded extension uses. BC Visual Composer does not model it yet, so its ID is not shown.',
        unmodelled: true,
      });
    }
    return key;
  }

  obj(key: string): BCObject {
    return this.objects.get(key) ?? this.shared.get(key) ?? CATALOG[key];
  }

  proc(o: ALObject, name: string) {
    const lower = name.toLowerCase();
    return o.procedures.find((p) => p.name.toLowerCase() === lower);
  }

  /**
   * The extension's own procedure a call runs, if any: Codeunit.Run → OnRun; a method on a record → a
   * procedure of the extension's table, or of a table extension that extends it.
   */
  callee(a: Extract<Action, { kind: 'call' }>): { o: ALObject; p: Procedure } | undefined {
    if (a.method === 'OnRun') {
      const t = this.find(a.objKind, a.target);
      const p = t?.procedures.find((x) => x.type === 'trigger' && /^onrun$/i.test(x.name));
      return t && p ? { o: t, p } : undefined;
    }
    const lower = a.target.toLowerCase();
    const candidates =
      a.objKind === 'table'
        ? this.ext.parsed.objects.filter((o) => (o.kind === 'table' && o.name.toLowerCase() === lower) || (o.kind === 'tableextension' && o.extends?.toLowerCase() === lower))
        : [this.find(a.objKind, a.target)].filter((o): o is ALObject => !!o);
    for (const o of candidates) {
      const p = this.proc(o, a.method);
      if (p) return { o, p };
    }
    return undefined;
  }

  trace(o: ALObject, p: Procedure): TraceStep[] {
    const out: TraceStep[] = [];
    const seen = new Set<string>();
    const visit = (o: ALObject, p: Procedure, depth: number, caller?: TraceStep['caller']) => {
      const id = `${o.kind}:${o.name}:${p.name}`.toLowerCase();
      if (seen.has(id) || out.length > 60) return;
      seen.add(id);
      out.push({ o, p, depth, caller });
      for (const a of p.actions) {
        if (a.kind === 'local') {
          const q = this.proc(o, a.method);
          if (q) visit(o, q, depth, { o, p });
        } else if (a.kind === 'call') {
          const c = this.callee(a);
          if (c) visit(c.o, c.p, depth + 1, { o, p });
        }
      }
    };
    visit(o, p, 0);
    return out;
  }
}

const ROW_GAP = 1.5;

/** Collects lane/row positions while steps are built. */
class Layout {
  private lane = new Map<string, number>();
  private order: string[] = [];
  place(key: string, lane: number) {
    const cur = this.lane.get(key);
    if (cur === undefined) {
      this.order.push(key);
      this.lane.set(key, lane);
    } else if (lane < cur) this.lane.set(key, lane);
  }
  /**
   * Lanes left to right; within a lane, nodes are ordered by the average row of the nodes they connect
   * to in earlier lanes (fewer crossings). Every other lane is shifted down half a row, so a line that
   * skips over a lane runs through the gap between its boxes instead of through a box.
   */
  build(labels: string[], flows: Flow[] = []): { lanes: string[]; layout: LayoutNode[] } {
    const used = uniq([...this.lane.values()]).sort((a, b) => a - b);
    const laneOf = (k: string) => used.indexOf(this.lane.get(k)!);
    const neighbours = new Map<string, Set<string>>();
    for (const f of flows) {
      if (!this.lane.has(f.from) || !this.lane.has(f.to)) continue;
      if (!neighbours.has(f.from)) neighbours.set(f.from, new Set());
      if (!neighbours.has(f.to)) neighbours.set(f.to, new Set());
      neighbours.get(f.from)!.add(f.to);
      neighbours.get(f.to)!.add(f.from);
    }
    const row = new Map<string, number>();
    const nodes: LayoutNode[] = [];
    used.forEach((_, l) => {
      const keys = this.order.filter((k) => laneOf(k) === l);
      const bary = new Map<string, number>();
      keys.forEach((k, i) => {
        const placed = [...(neighbours.get(k) ?? [])].filter((n) => laneOf(n) < l && row.has(n)).map((n) => row.get(n)!);
        bary.set(k, placed.length ? placed.reduce((a, b) => a + b, 0) / placed.length : i * ROW_GAP);
      });
      keys.sort((a, b) => bary.get(a)! - bary.get(b)!);
      const offset = l % 2 ? ROW_GAP / 2 : 0;
      keys.forEach((k, i) => {
        const r = i * ROW_GAP + offset;
        row.set(k, r);
        nodes.push({ obj: k, lane: l, row: r });
      });
    });
    return { lanes: used.map((u) => labels[u]), layout: nodes };
  }
}

const LANES = ['Standard BC', 'Entry point', 'Extension logic', 'Extension logic (deeper)', 'Standard code called', 'Tables'];
const laneForDepth = (d: number) => Math.min(1 + d, 3);

class StepBuilder {
  touches: Touch[] = [];
  flows: Flow[] = [];
  add(obj: string, op: Op, detail?: string) {
    const t = this.touches.find((x) => x.obj === obj && x.op === op);
    if (!t) this.touches.push({ obj, op, detail });
    else if (detail && !(t.detail ?? '').split(', ').includes(detail)) t.detail = t.detail ? `${t.detail}, ${detail}` : detail;
  }
  flow(from: string, to: string, label?: string) {
    if (from === to || this.flows.some((f) => f.from === from && f.to === to)) return;
    this.flows.push({ from, to, label });
  }
}

function describeTrace(ctx: ExtContext, entry: Entry) {
  const writes: string[] = [];
  const errors: string[] = [];
  const messages: string[] = [];
  for (const t of entry.trace)
    for (const a of t.p.actions) {
      if (a.kind === 'record' && !a.temporary && a.op !== 'R') writes.push(`${OP_VERB[a.op].toLowerCase()} ${a.table}`);
      if (a.kind === 'error') errors.push(a.text);
      if (a.kind === 'message') messages.push(a.text);
    }
  const objs = uniq(entry.trace.map((t) => t.o.name));
  // One sentence that says what matters most; the rest goes in labelled facts.
  let lead = errors.length
    ? 'Can stop the transaction with an error.'
    : writes.length
      ? end(`Changes data: it ${list(uniq(writes))}`)
      : 'Doesn’t write to any tables itself.';
  if (messages.length) lead += ` Shows ${messages.length} message${messages.length === 1 ? '' : 's'} to the user.`;
  const facts: Fact[] = [];
  if (entry.p.guards.length) facts.push({ label: 'Exits early if', text: entry.p.guards.join(' · ') });
  if (writes.length) facts.push({ label: 'Writes', text: cap(list(uniq(writes))) });
  if (errors.length) facts.push({ label: 'Error', text: `“${errors[0]}”`, tone: 'error' });
  if (messages.length) facts.push({ label: 'Messages', text: messages.map((m) => `“${m}”`).join(' '), tone: 'warn' });
  facts.push({ label: 'Runs', text: `${entry.trace.length} procedure${entry.trace.length === 1 ? '' : 's'} in ${list(objs)}` });
  return { lead, facts, blocks: errors.length > 0 };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function stepFor(ctx: ExtContext, t: TraceStep, layout: Layout, isEntry: boolean): Step | null {
  const selfKey = ctx.key(t.o);
  if (!selfKey) return null;
  const sb = new StepBuilder();
  const reads: string[] = [];
  const writes: string[] = [];
  const temps: string[] = [];
  const calls: string[] = [];
  const errors: string[] = [];
  const messages: string[] = [];

  sb.add(selfKey, 'C', t.p.name);
  layout.place(selfKey, laneForDepth(t.depth));

  for (const a of t.p.actions) {
    if (a.kind === 'record') {
      if (a.temporary) {
        temps.push(a.table);
        continue;
      }
      const k = ctx.resolve('table', a.table);
      layout.place(k, 5);
      sb.add(k, a.op, a.method);
      if (a.op === 'R') {
        reads.push(a.table);
        sb.flow(k, selfKey);
      } else {
        writes.push(`${OP_VERB[a.op].toLowerCase()} ${a.table}`);
        sb.flow(selfKey, k, a.method);
      }
    } else if (a.kind === 'call') {
      const callee = ctx.callee(a);
      // A method on a record that isn't one of the extension's own procedures: a built-in, already shown as an operation.
      if (a.objKind === 'table' && !callee) continue;
      const own = callee?.o ?? ctx.find(a.objKind, a.target);
      const kind = a.objKind as ObjectKind;
      const k = (callee && ctx.key(callee.o)) || ctx.resolve(kind, a.target);
      if (!own) layout.place(k, 4);
      else layout.place(k, laneForDepth(t.depth + 1));
      if (k === selfKey) continue;
      sb.add(k, 'C', a.method);
      sb.flow(selfKey, k, a.method);
      calls.push(procIn(a.method, a.target));
    } else if (a.kind === 'local') {
      calls.push(a.method);
    } else if (a.kind === 'error') errors.push(a.text);
    else if (a.kind === 'message') messages.push(a.text);
  }

  const substantial = isEntry || reads.length || writes.length || errors.length || messages.length || sb.touches.some((x) => x.obj !== selfKey);
  if (!substantial) return null;

  // Narrative: who wrote it (the code's own comments) and where we came from. The rest are facts.
  const n: string[] = [];
  if (isEntry && t.o.description) n.push(t.o.description);
  if (t.p.comment) n.push(t.p.comment);
  if (t.caller && !isEntry) n.push(`Called from ${t.caller.o === t.o ? t.caller.p.name : procIn(t.caller.p.name, t.caller.o.name)}.`);
  const facts: Fact[] = [];
  if (t.p.guards.length) facts.push({ label: 'Exits early if', text: t.p.guards.join(' · ') });
  if (reads.length) facts.push({ label: 'Reads', text: list(uniq(reads)) });
  if (writes.length) facts.push({ label: 'Writes', text: cap(list(uniq(writes))) });
  if (temps.length) facts.push({ label: 'Temporary', text: `${list(uniq(temps))} (in memory only, not saved)` });
  if (calls.length) facts.push({ label: 'Calls', text: list(uniq(calls)) });
  if (messages.length) facts.push({ label: 'Message', text: messages.map((m) => `“${m}”`).join(' '), tone: 'warn' });
  if (errors.length) facts.push({ label: 'Error', text: `“${errors[0]}”`, tone: 'error' });

  return {
    title: `${t.p.name} (${t.o.name})`,
    narrative: n.join(' ') || `${t.p.name} runs.`,
    facts,
    touches: sb.touches,
    flows: sb.flows,
    condition: errors.length ? 'Can stop the transaction with an error (it is rolled back)' : undefined,
  };
}

const procId = (o: ALObject, p: Procedure) => `${o.kind}:${o.name}:${p.name}`.toLowerCase();
const MAX_SEQ = 400;

/**
 * The calls in the order they happen: walks each procedure's actions in source order and expands each
 * extension procedure in place the first time it is called (later calls are marked as repeats).
 */
function buildSequence(ctx: ExtContext, e: Entry, stepOf: Map<string, number>): Sequence {
  const msgs: SeqMessage[] = [];
  const expanded = new Set<string>();
  const entryKey = ctx.key(e.o)!;
  if (e.sourceKey) msgs.push({ kind: 'event', from: e.sourceKey, to: entryKey, label: e.event, step: 0 });

  const run = (o: ALObject, p: Procedure, depth: number, inherited: number) => {
    const id = procId(o, p);
    expanded.add(id);
    const self = ctx.key(o);
    if (!self) return;
    const step = stepOf.get(id) ?? inherited;
    for (const a of p.actions) {
      if (msgs.length >= MAX_SEQ) return;
      if (a.kind === 'record') {
        if (!a.temporary) msgs.push({ kind: 'record', from: self, to: ctx.resolve('table', a.table), label: a.method, op: a.op, step });
      } else if (a.kind === 'guard') msgs.push({ kind: 'guard', from: self, label: `exits if ${a.text}`, step });
      else if (a.kind === 'error') msgs.push({ kind: 'error', from: self, label: a.text, step });
      else if (a.kind === 'message') msgs.push({ kind: 'message', from: self, label: a.text, step });
      else if (a.kind === 'local' || a.kind === 'call') {
        const c = a.kind === 'local' ? { o, p: ctx.proc(o, a.method) } : ctx.callee(a);
        const target = c?.o;
        const q = c?.p;
        if (!target || !q) {
          if (a.kind === 'call' && a.objKind !== 'table') msgs.push({ kind: 'std', from: self, to: ctx.resolve(a.objKind as ObjectKind, a.target), label: a.method, step });
          continue;
        }
        const qid = procId(target, q);
        const repeat = expanded.has(qid);
        // Calls to procedures that do nothing visible would only add noise.
        if (!q.actions.length) continue;
        msgs.push({ kind: 'call', from: self, to: ctx.key(target) ?? self, label: a.method, repeat, step });
        if (!repeat && depth < 15) run(target, q, depth + 1, step);
      }
    }
  };
  run(e.o, e.p, 0, stepOf.get(procId(e.o, e.p)) ?? 0);

  // Columns: where the event comes from, then the extension's objects, then standard code, then tables.
  const seen: string[] = [];
  for (const m of msgs) for (const k of [m.from, m.to]) if (k && !seen.includes(k)) seen.push(k);
  const rank = (k: string) => {
    if (k === e.sourceKey) return 0;
    const o = ctx.obj(k);
    if (o.kind === 'table') return 3;
    return o.ext ? 1 : 2;
  };
  const participants = [...seen].sort((a, b) => rank(a) - rank(b) || seen.indexOf(a) - seen.indexOf(b));
  return { participants, messages: msgs };
}

const entryId = (slug: string, o: ALObject, p: Procedure) => `ext-${slug}-${slugify(`${KEY_SHORT[o.kind]}${o.id || slugify(o.name)}-${p.name}`)}`;

/** A walkthrough someone asked for: from one procedure or trigger of a loaded extension. */
export interface WalkRequest {
  slug: string;
  /** The file, as the extension's files are named (ExtObjectInfo.file). */
  file: string;
  /** A line in the procedure: its declaration, or anywhere in its body (e.g. the editor's cursor). */
  line: number;
}

/** The procedure or trigger a line of a file falls in: the last one declared at or above it. */
export function procedureAt(parsed: ParsedExtension, file: string, line: number): { o: ALObject; p: Procedure } | undefined {
  const objs = parsed.objects.filter((o) => o.file === file && o.line <= line).sort((a, b) => b.line - a.line);
  const o = objs[0];
  if (!o) return undefined;
  const p = o.procedures.filter((q) => q.line <= line).sort((a, b) => b.line - a.line)[0];
  return p && { o, p };
}

/** Id of the process that walks through a procedure (the same as its entry point's, if it is one). */
export function walkProcessId(slug: string, o: ALObject, p: Procedure) {
  return entryId(slug, o, p);
}

/** Walk from any procedure: nothing outside the extension starts it here, so there is no first "raises" step. */
function walkEntry(ctx: ExtContext, o: ALObject, p: Procedure): Entry {
  return { o, p, sourceLabel: o.name, event: p.name, processId: entryId(ctx.ext.slug, o, p), processName: `${o.name} › ${p.name}`, trace: ctx.trace(o, p) };
}

function findEntries(ctx: ExtContext): Entry[] {
  const out: Entry[] = [];
  const { slug } = ctx.ext;
  for (const o of ctx.ext.parsed.objects) {
    const key = ctx.key(o);
    if (!key) continue;
    for (const p of o.procedures) {
      let sourceKey: string | undefined;
      let sourceLabel: string;
      let event: string;
      if (p.subscribes) {
        const kind = p.subscribes.objectType.toLowerCase() as ObjectKind;
        sourceKey = KIND_OF[kind] ? ctx.resolve(kind, p.subscribes.objectName) : undefined;
        sourceLabel = p.subscribes.objectName;
        event = p.subscribes.event;
      } else if (p.type === 'trigger') {
        sourceLabel = o.extends ?? o.name;
        event = p.name;
        if (o.extends && KIND_OF[o.kind]) sourceKey = ctx.resolve(KIND_OF[o.kind]!, o.extends);
      } else continue;
      const trace = ctx.trace(o, p);
      if (!trace.some((t) => t.p.actions.length)) continue;
      out.push({
        o,
        p,
        sourceKey,
        sourceLabel,
        event,
        processId: entryId(slug, o, p),
        processName: `${sourceLabel} › ${event}`,
        trace,
      });
    }
  }
  return out;
}

interface Placement {
  entry: Entry;
  ext: string;
  processId: string;
  processName: string;
  step: number;
}

/** Where in the built-in processes does this entry point fire? */
function placeHooks(base: Process[], e: Entry): { processId: string; processName: string; step: number }[] {
  if (!e.sourceKey || !e.p.subscribes) return [];
  const kind = CATALOG[e.sourceKey]?.kind;
  const found: { processId: string; processName: string; step: number }[] = [];
  for (const proc of base) {
    let idx = proc.steps.findIndex((s) =>
      (s.events ?? []).some((ev) => {
        const r = parseEventRef(ev);
        return r && r.key === e.sourceKey && r.event.toLowerCase() === e.event.toLowerCase();
      }),
    );
    if (idx < 0) {
      const op: Op = kind === 'table' ? (TABLE_EVENT_OP.find(([re]) => re.test(e.event))?.[1] ?? 'R') : 'C';
      const hits = proc.steps.map((s, i) => (s.touches.some((t) => t.obj === e.sourceKey && t.op === op) ? i : -1)).filter((i) => i >= 0);
      if (hits.length) idx = /^OnAfter/i.test(e.event) ? hits[hits.length - 1] : hits[0];
    }
    if (idx >= 0) found.push({ processId: proc.id, processName: proc.name, step: idx });
  }
  return found;
}

function eventRef(ctx: ExtContext, e: Entry): string {
  const o = e.sourceKey ? ctx.obj(e.sourceKey) : undefined;
  const type = e.p.subscribes?.objectType ?? (o ? o.kind[0].toUpperCase() + o.kind.slice(1) : 'Object');
  return o && o.id && !o.ext ? `${type} ${o.id} "${o.name}": ${e.event}` : `${type} "${e.sourceLabel}": ${e.event}`;
}

function entryProcess(ctx: ExtContext, e: Entry, hooks: ReturnType<typeof placeHooks>): Process {
  const layout = new Layout();
  const steps: Step[] = [];
  const subKey = ctx.key(e.o)!;
  const name = ctx.ext.parsed.manifest.name;
  const summary = describeTrace(ctx, e);

  const notes: StepNote[] = hooks.length
    ? [
        {
          title: 'Where this runs in standard BC',
          text: 'These built-in processes reach this point, so this extension code runs during them:',
          links: hooks.map((h) => ({ label: `${h.processName}, step ${h.step + 1}`, processId: h.processId, step: h.step })),
        },
      ]
    : [];

  if (e.sourceKey) {
    layout.place(e.sourceKey, 0);
    layout.place(subKey, 1);
    const isTrigger = !e.p.subscribes;
    steps.push({
      title: isTrigger ? `${e.sourceLabel} runs ${e.event}` : `${e.sourceLabel} raises ${e.event}`,
      narrative: isTrigger
        ? `When the standard ${ctx.obj(e.sourceKey).kind} "${e.sourceLabel}" runs its ${e.event} trigger, the code that ${name} added in ${e.o.name} runs too.`
        : `Standard code in "${e.sourceLabel}" raises the ${e.event} event. ${end(`${name} subscribes to it in ${e.o.name}`)}${e.p.subscribes?.element ? ` (Element: ${e.p.subscribes.element}.)` : ''}`,
      touches: [
        { obj: e.sourceKey, op: 'C', detail: isTrigger ? e.event : `raises ${e.event}` },
        { obj: subKey, op: 'C', detail: e.p.name },
      ],
      flows: [{ from: e.sourceKey, to: subKey, label: e.event }],
      events: isTrigger ? undefined : [eventRef(ctx, e)],
      notes,
    });
  }

  const stepOf = new Map<string, number>();
  e.trace.forEach((t, i) => {
    const s = stepFor(ctx, t, layout, i === 0);
    if (!s) return;
    if (!e.sourceKey && i === 0) s.notes = notes;
    steps.push(s);
    stepOf.set(procId(t.o, t.p), steps.length - 1);
  });

  const { lanes, layout: nodes } = layout.build(LANES, steps.flatMap((s) => s.flows ?? []));
  return {
    id: e.processId,
    name: e.processName,
    area: 'Extensions',
    group: name,
    summary: `What ${name} does when ${e.p.subscribes ? `"${e.sourceLabel}" raises ${e.event}` : `"${e.sourceLabel}" runs ${e.event}`}. ${summary.lead}`,
    scenario: `Generated in your browser from the extension's AL source (${e.o.file}). The steps follow the code's calls in order. They say what the code does, not why, and they don't evaluate conditions: a step may be skipped at run time.`,
    lanes,
    layout: nodes,
    steps,
    sequence: buildSequence(ctx, e, stepOf),
  };
}

function mapProcess(ctx: ExtContext, entries: Entry[], built: Process[]): Process {
  const layout = new Layout();
  const name = ctx.ext.parsed.manifest.name;
  const steps: Step[] = entries.map((e, i) => {
    const p = built[i];
    const sb = new StepBuilder();
    for (const s of p.steps) {
      for (const t of s.touches) sb.add(t.obj, t.op);
      // No labels on the map: it shows whole call chains at once, and the labels would pile up.
      for (const f of s.flows ?? []) sb.flow(f.from, f.to);
    }
    for (const n of p.layout) layout.place(n.obj, LANES.indexOf(p.lanes[n.lane]));
    const d = describeTrace(ctx, e);
    return {
      title: e.processName,
      narrative: d.lead,
      facts: d.facts,
      touches: sb.touches,
      flows: sb.flows,
      // No `condition` here: it would colour the whole call chain amber. The text says it can error.
      sequence: p.sequence,
      notes: [{ title: 'Walk through it', text: `Step through ${procIn(e.p.name, e.o.name)} one procedure at a time.`, links: [{ label: e.processName, processId: e.processId }] }],
    };
  });
  const { lanes, layout: nodes } = layout.build(LANES, steps.flatMap((s) => s.flows ?? []));
  const m = ctx.ext.parsed.manifest;
  const counts = ctx.ext.parsed.objects.reduce<Record<string, number>>((acc, o) => ((acc[o.kind] = (acc[o.kind] ?? 0) + 1), acc), {});
  return {
    id: `ext-${ctx.ext.slug}-map`,
    name: 'Extension map',
    area: 'Extensions',
    group: name,
    summary: `${name}${m.version ? ` ${m.version}` : ''}${m.publisher ? ` by ${m.publisher}` : ''}: ${Object.entries(counts)
      .map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`)
      .join(', ')}. Each step is one place where standard BC hands control to the extension (an event subscriber or a trigger).`,
    scenario: 'Generated in your browser from the AL source you loaded. Nothing was uploaded. Pick a step, then follow its link to walk through that entry point.',
    lanes,
    layout: nodes,
    steps,
  };
}

/** Add extension hooks to a copy of a built-in process. */
function overlay(p: Process, placements: Placement[], ctx: (e: Entry) => ExtContext): Process {
  const lanes = [...p.lanes, 'Extensions'];
  const extLane = lanes.length - 1;
  const layout = [...p.layout];
  const steps = p.steps.map((s) => ({ ...s, touches: [...s.touches], flows: [...(s.flows ?? [])], notes: [...(s.notes ?? [])] }));
  // OnBefore… subscribers run before anything else the step does, so list them first.
  const ordered = [...placements].sort((a, b) => Number(!/^OnBefore/i.test(a.entry.event)) - Number(!/^OnBefore/i.test(b.entry.event)));
  for (const pl of ordered) {
    const c = ctx(pl.entry);
    const subKey = c.key(pl.entry.o)!;
    const src = pl.entry.sourceKey!;
    if (!layout.some((n) => n.obj === subKey)) {
      let row = layout.find((n) => n.obj === src)?.row ?? 0;
      while (layout.some((n) => n.lane === extLane && Math.abs(n.row - row) < 0.9)) row += 1;
      layout.push({ obj: subKey, lane: extLane, row });
    }
    const s = steps[pl.step];
    s.touches.push({ obj: subKey, op: 'C', detail: `${pl.ext} subscribes to ${pl.entry.event}` });
    s.flows.push({ from: src, to: subKey, label: pl.entry.event });
    const d = describeTrace(c, pl.entry);
    s.notes.push({
      title: `${pl.ext} hooks in here`,
      text: `${pl.entry.o.name} subscribes to ${pl.entry.event}. ${d.lead}`,
      facts: d.facts,
      links: [{ label: 'Step through the extension code', processId: pl.entry.processId }],
    });
  }
  return { ...p, lanes, layout, steps };
}

export interface BuildResult {
  processes: Process[];
  objects: BCObject[];
  /** Per extension: entry points and how many standard steps they hook into. */
  summaries: { slug: string; name: string; entries: number; hooks: number; objects: number; warnings: string[]; github?: GitHubOrigin; workspace?: string }[];
}

export function buildExtensions(base: Process[], exts: LoadedExtension[], showOverlays: boolean, walks: WalkRequest[] = []): BuildResult {
  const shared = new Map<string, BCObject>();
  const extProcesses: Process[] = [];
  const placements = new Map<string, Placement[]>();
  const ctxOf = new Map<Entry, ExtContext>();
  const objects: BCObject[] = [];
  const summaries: BuildResult['summaries'] = [];

  // Forget objects registered by an earlier build (extensions may have been removed or reloaded).
  for (const k of Object.keys(CATALOG)) if (CATALOG[k].ext || CATALOG[k].unmodelled) delete CATALOG[k];

  for (const ext of exts) {
    const ctx = new ExtContext(ext, shared);
    // Register the extension's objects early so resolve() and eventRef() can see them.
    for (const o of ctx.objects.values()) CATALOG[o.key] = o;
    // Entry points that hook into modelled standard processes first, then other subscribers, then triggers.
    const entries = findEntries(ctx)
      .map((e) => ({ e, hooks: placeHooks(base, e) }))
      .sort((a, b) => b.hooks.length - a.hooks.length || Number(!a.e.p.subscribes) - Number(!b.e.p.subscribes) || a.e.o.id - b.e.o.id)
      .map(({ e }) => e);
    const built: Process[] = [];
    let hookCount = 0;
    for (const e of entries) {
      ctxOf.set(e, ctx);
      const hooks = placeHooks(base, e);
      hookCount += hooks.length;
      for (const h of hooks) {
        const l = placements.get(h.processId) ?? [];
        l.push({ entry: e, ext: ext.parsed.manifest.name, ...h });
        placements.set(h.processId, l);
      }
      built.push(entryProcess(ctx, e, hooks));
    }
    if (entries.length) extProcesses.push(mapProcess(ctx, entries, built), ...built);
    // Walkthroughs asked for from a procedure (in VS Code, from the cursor), after the entry points.
    for (const w of walks) {
      if (w.slug !== ext.slug) continue;
      const at = procedureAt(ext.parsed, w.file, w.line);
      if (!at || !ctx.key(at.o)) continue;
      const id = entryId(ext.slug, at.o, at.p);
      if (extProcesses.some((p) => p.id === id)) continue;
      extProcesses.push(entryProcess(ctx, walkEntry(ctx, at.o, at.p), []));
    }
    objects.push(...ctx.objects.values());
    summaries.push({
      slug: ext.slug,
      name: ext.parsed.manifest.name,
      entries: entries.length,
      hooks: hookCount,
      objects: ext.parsed.objects.length,
      warnings: ext.parsed.warnings,
      github: ext.github,
      workspace: ext.workspace,
    });
  }
  objects.push(...shared.values());
  for (const o of shared.values()) CATALOG[o.key] = o;

  const processes = base.map((p) => (showOverlays && placements.has(p.id) ? overlay(p, placements.get(p.id)!, (e) => ctxOf.get(e)!) : p));
  return { processes: [...processes, ...extProcesses], objects, summaries };
}
