// A lightweight, heuristic AL reader. It does not compile AL: it finds objects, procedures, triggers,
// event subscribers, variables, record operations and calls well enough to draw a diagram.
// Everything runs in the browser; source never leaves the user's machine.

import type { Op } from '../model';

export interface SourceFile {
  path: string;
  text: string;
}

export interface VarDecl {
  name: string;
  type: string; // Record, Codeunit, Page, Report, Enum, Query, XmlPort, Interface
  target: string; // object name, quotes and namespace removed
  temporary: boolean;
}

export type Action =
  | { kind: 'record'; pos: number; var: string; table: string; op: Op; method: string; temporary: boolean }
  | { kind: 'call'; pos: number; var: string; objKind: string; target: string; method: string }
  | { kind: 'local'; pos: number; method: string }
  | { kind: 'error'; pos: number; text: string }
  | { kind: 'message'; pos: number; text: string }
  /** "if <text> then exit;" — positioned after the condition, so calls inside it come first. */
  | { kind: 'guard'; pos: number; text: string };

export interface Subscription {
  objectType: string; // Codeunit, Table, Page, Report...
  objectName: string;
  event: string;
  element?: string;
}

export interface Procedure {
  name: string;
  /** 'procedure' or 'trigger' */
  type: 'procedure' | 'trigger';
  access: 'local' | 'internal' | 'protected' | 'public';
  subscribes?: Subscription;
  publishes?: boolean;
  params: VarDecl[];
  locals: VarDecl[];
  actions: Action[];
  /** Conditions under which the procedure exits early ("if X then exit"). */
  guards: string[];
  comment?: string;
  /** Line of the procedure or trigger keyword in its file (1-based). */
  line: number;
}

export interface ALObject {
  kind: string; // table, codeunit, pageextension...
  id: number;
  name: string;
  extends?: string;
  caption?: string;
  description?: string;
  sourceTable?: string;
  file: string;
  /** Line of the object's declaration in its file (1-based). */
  line: number;
  procedures: Procedure[];
  vars: VarDecl[];
  labels: Record<string, string>;
}

export interface ExtensionManifest {
  id?: string;
  name: string;
  publisher?: string;
  version?: string;
  idRanges?: { from: number; to: number }[];
}

export interface ParsedExtension {
  manifest: ExtensionManifest;
  objects: ALObject[];
  warnings: string[];
}

const OBJECT_KINDS =
  'tableextension|table|codeunit|pageextension|pagecustomization|page|enumextension|enum|reportextension|report|query|xmlport|permissionsetextension|permissionset|interface|controladdin|profile|entitlement';
const NAME = String.raw`(?:[A-Za-z_]\w*\.)*(?:"[^"\n]*"|[A-Za-z_]\w*)`;

/** Strip quotes and any namespace prefix: Microsoft.Sales.Document."Sales Header" → Sales Header */
export function cleanName(raw: string): string {
  const t = raw.trim();
  const q = t.match(/"([^"]*)"\s*$/);
  if (q) return q[1];
  const parts = t.split('.');
  return parts[parts.length - 1];
}

interface Scanned {
  /** Comments blanked, strings intact. */
  nc: string;
  /** Comments and string contents blanked (quotes kept), same length as source. */
  code: string;
  comments: { start: number; end: number; text: string }[];
  depth: Int32Array;
}

function scan(src: string): Scanned {
  const nc: string[] = [];
  const code: string[] = [];
  const comments: Scanned['comments'] = [];
  const blank = (s: string) => s.replace(/[^\n]/g, ' ');
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      let e = src.indexOf('\n', i);
      if (e < 0) e = src.length;
      comments.push({ start: i, end: e, text: src.slice(i + 2, e).trim() });
      const b = blank(src.slice(i, e));
      nc.push(b);
      code.push(b);
      i = e;
    } else if (c === '/' && n === '*') {
      let e = src.indexOf('*/', i + 2);
      e = e < 0 ? src.length : e + 2;
      comments.push({ start: i, end: e, text: src.slice(i + 2, e - 2).trim() });
      const b = blank(src.slice(i, e));
      nc.push(b);
      code.push(b);
      i = e;
    } else if (c === "'") {
      let e = i + 1;
      while (e < src.length) {
        if (src[e] === "'" && src[e + 1] === "'") e += 2;
        else if (src[e] === "'" || src[e] === '\n') break;
        else e++;
      }
      const lit = src.slice(i, e + 1);
      nc.push(lit);
      code.push("'" + blank(src.slice(i + 1, e)) + (src[e] === "'" ? "'" : ''));
      i = e + 1;
    } else if (c === '"') {
      let e = src.indexOf('"', i + 1);
      if (e < 0 || src.slice(i, e).includes('\n')) e = i;
      const s = src.slice(i, e + 1);
      nc.push(s);
      code.push(s);
      i = e + 1;
    } else {
      nc.push(c);
      code.push(c);
      i++;
    }
  }
  const codeStr = code.join('');
  const depth = new Int32Array(codeStr.length + 1);
  let d = 0;
  for (let k = 0; k < codeStr.length; k++) {
    depth[k] = d;
    if (codeStr[k] === '{') d++;
    else if (codeStr[k] === '}') d = Math.max(0, d - 1);
  }
  depth[codeStr.length] = d;
  return { nc: nc.join(''), code: codeStr, comments, depth };
}

const RECORD_OPS: Record<string, Op> = {
  insert: 'I',
  modify: 'M',
  modifyall: 'M',
  rename: 'M',
  delete: 'D',
  deleteall: 'D',
  get: 'R',
  find: 'R',
  findset: 'R',
  findfirst: 'R',
  findlast: 'R',
  isempty: 'R',
  count: 'R',
  calcfields: 'R',
  calcsums: 'R',
};

/** Record methods that are never the extension's own procedures (skipped before looking for one). */
const RECORD_BUILTINS = new Set(
  'setrange setfilter reset init validate testfield transferfields copy copyfilters setcurrentkey next getfilter getfilters getrangemin getrangemax setautocalcfields setloadfields addloadfields fieldno fieldcaption tablecaption tablename recordid getview setview mark markedonly clearmarks locktable readisolation setrecfilter filtergroup changecompany count countapprox isempty hasfilter ascending setascending field fieldactive fieldname consistent currentkey security setpermissionfilter writepermission readpermission relation istemporary'.split(
    ' ',
  ),
);

const VAR_TYPES = 'Record|Codeunit|Page|Report|Enum|Query|XmlPort|Interface|TestPage';

function parseVarDecls(text: string): VarDecl[] {
  const out: VarDecl[] = [];
  const re = new RegExp(
    String.raw`(?:^|[;\n(])\s*(?:var\s+)?((?:"[^"\n]*"|[A-Za-z_]\w*)(?:\s*,\s*(?:"[^"\n]*"|[A-Za-z_]\w*))*)\s*:\s*(${VAR_TYPES})\s+(${NAME})(\s+temporary\b)?`,
    'gi',
  );
  for (const m of text.matchAll(re)) {
    const type = m[2][0].toUpperCase() + m[2].slice(1).toLowerCase();
    const normType = type === 'Xmlport' ? 'XmlPort' : type === 'Testpage' ? 'TestPage' : type;
    for (const n of m[1].split(',')) {
      out.push({ name: cleanName(n), type: normType, target: cleanName(m[3]), temporary: !!m[4] });
    }
  }
  return out;
}

const literal = (s: string) => {
  const m = s.match(/^\s*'((?:[^']|'')*)'/);
  return m ? m[1].replace(/''/g, "'") : null;
};

const squash = (s: string, max = 140) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
};

/** Text of the first argument of a call starting at `open` (index of '('): a label or a literal. */
function firstArg(nc: string, open: number, labels: Record<string, string>): string {
  let d = 0;
  let inStr = false;
  let end = open + 1;
  for (; end < nc.length; end++) {
    const ch = nc[end];
    if (ch === "'") inStr = !inStr;
    if (inStr) continue;
    if (ch === '(') d++;
    else if (ch === ')') {
      if (d === 0) break;
      d--;
    } else if (ch === ',' && d === 0) break;
  }
  const arg = nc.slice(open + 1, end).trim();
  const lit = literal(arg);
  if (lit !== null) return squash(lit, 240);
  const lbl = labels[arg.toLowerCase()];
  return lbl !== undefined ? squash(lbl, 240) : squash(arg);
}

const BUILTIN_IGNORE = new Set(
  'if while case exit format strsubstno copystr strlen evaluate clear clearall abs round power min max today time workdate currentdatetime userid companyname createguid isnullguid incstr selectstr lowercase uppercase delchr padstr maxstrlen database codeunit page report error message confirm not and or xor div mod'.split(
    ' ',
  ),
);

export function parseFile(file: SourceFile): { objects: ALObject[]; warnings: string[] } {
  const warnings: string[] = [];
  const s = scan(file.text.replace(/^﻿/, ''));
  const { code, nc, depth } = s;
  const objects: ALObject[] = [];
  // Offset -> line number, for linking to the source viewer.
  const breaks: number[] = [];
  for (let i = code.indexOf('\n'); i >= 0; i = code.indexOf('\n', i + 1)) breaks.push(i);
  const lineAt = (pos: number) => {
    let lo = 0;
    let hi = breaks.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (breaks[mid] < pos) lo = mid + 1;
      else hi = mid;
    }
    return lo + 1;
  };

  const headerRe = new RegExp(String.raw`^[ \t]*(${OBJECT_KINDS})\s+(?:(\d+)\s+)?(${NAME})(?:\s+extends\s+(${NAME}))?`, 'gim');
  for (const h of code.matchAll(headerRe)) {
    const start = h.index!;
    if (depth[start] !== 0) continue;
    const open = code.indexOf('{', start);
    if (open < 0) continue;
    let close = open + 1;
    while (close < code.length && !(code[close] === '}' && depth[close] === 1)) close++;
    const kind = h[1].toLowerCase();
    // In the scanned text the name's quotes survive, so take it from nc at the same offset.
    const rawName = nc.slice(start, start + h[0].length).match(new RegExp(String.raw`(?:${OBJECT_KINDS})\s+(?:\d+\s+)?(${NAME})`, 'i'))?.[1] ?? h[3];
    const o: ALObject = {
      kind,
      id: Number(h[2] ?? 0),
      name: cleanName(rawName),
      extends: h[4] ? cleanName(h[4]) : undefined,
      file: file.path,
      line: lineAt(start + (h[0].length - h[0].trimStart().length)),
      procedures: [],
      vars: [],
      labels: {},
    };

    const body = { from: open + 1, to: close };
    const bodyCode = code.slice(body.from, body.to);
    const bodyNc = nc.slice(body.from, body.to);

    // Comments right after the opening brace describe the object.
    const firstCode = bodyCode.search(/\S/);
    const lead = s.comments.filter((c) => c.start > open && c.start < body.from + (firstCode < 0 ? 0 : firstCode));
    if (lead.length) o.description = lead.map((c) => c.text).join(' ');

    // Object-level properties (depth 1).
    for (const m of bodyCode.matchAll(/\b(Caption|SourceTable)\s*=\s*/gi)) {
      const at = body.from + m.index!;
      if (depth[at] !== 1) continue;
      const rest = bodyNc.slice(m.index! + m[0].length);
      if (m[1].toLowerCase() === 'caption' && !o.caption) o.caption = literal(rest) ?? undefined;
      if (m[1].toLowerCase() === 'sourcetable') o.sourceTable = cleanName(rest.match(new RegExp('^' + NAME))?.[0] ?? '');
    }

    // Labels: Name: Label 'text'
    for (const m of bodyCode.matchAll(/("[^"\n]*"|[A-Za-z_]\w*)\s*:\s*Label\s+(?=')/gi)) {
      const text = literal(bodyNc.slice(m.index! + m[0].length));
      if (text !== null) o.labels[cleanName(m[1]).toLowerCase()] = text;
    }

    // Procedures and triggers, with any attributes in front.
    const declRe = new RegExp(
      String.raw`((?:\[[^\]]*\]\s*)*)(?:\b(local|internal|protected)\s+)?\b(procedure|trigger)\s+(${NAME})\s*\(([^)]*)\)\s*(?::\s*[^;\n]*?)?\s*;?`,
      'gi',
    );
    const decls = [...bodyCode.matchAll(declRe)].map((m) => ({
      at: m.index!,
      kw: m.index! + m[0].search(/\b(?:procedure|trigger)\b/i),
      attrStart: m.index! + (m[0].length - m[0].trimStart().length),
      declEnd: m.index! + m[0].length,
      attrs: bodyNc.slice(m.index!, m.index! + m[1].length),
      access: (m[2]?.toLowerCase() ?? 'public') as Procedure['access'],
      type: m[3].toLowerCase() as Procedure['type'],
      name: cleanName(m[4]),
      params: m[5],
    }));

    const procRegions: [number, number][] = [];
    decls.forEach((d, i) => {
      const regionEnd = i + 1 < decls.length ? decls[i + 1].attrStart : bodyCode.length;
      const region = bodyCode.slice(d.declEnd, regionEnd);
      const beginRel = region.search(/\bbegin\b/i);
      const varSection = beginRel < 0 ? '' : region.slice(0, beginRel);
      const bodyStart = d.declEnd + (beginRel < 0 ? region.length : beginRel);
      procRegions.push([d.attrStart, bodyStart]);

      let name = d.name;
      // Field-level triggers: name them after their field.
      if (d.type === 'trigger' && depth[body.from + d.at] > 1) {
        const before = bodyNc.slice(0, d.at);
        const f = [...before.matchAll(new RegExp(String.raw`\b(field|action)\s*\(\s*(?:\d+\s*;\s*)?(${NAME})`, 'gi'))].pop();
        if (f) name = `${cleanName(f[2])} – ${d.name}`;
      }

      const p: Procedure = {
        name,
        line: lineAt(body.from + d.kw),
        type: d.type,
        access: d.type === 'trigger' ? 'local' : d.access,
        params: parseVarDecls(d.params),
        locals: parseVarDecls(varSection),
        actions: [],
        guards: [],
      };

      const sub = d.attrs.match(
        new RegExp(String.raw`\[\s*EventSubscriber\s*\(\s*ObjectType\s*::\s*(\w+)\s*,\s*\w+\s*::\s*(${NAME})\s*,\s*(?:'([^']*)'|(\w+))\s*,\s*(?:'([^']*)'|(\w+))?`, 'i'),
      );
      if (sub) p.subscribes = { objectType: sub[1], objectName: cleanName(sub[2]), event: sub[3] ?? sub[4], element: sub[5] || undefined };
      if (/\[\s*(IntegrationEvent|BusinessEvent|InternalEvent)\b/i.test(d.attrs)) p.publishes = true;

      // Comment lines directly above the declaration.
      const above = s.comments.filter((c) => c.end <= body.from + d.attrStart && c.start >= body.from + (i ? decls[i - 1].declEnd : 0) && !lead.includes(c));
      const near = above.filter((c) => !/\S/.test(code.slice(c.end, body.from + d.attrStart).replace(/\]/g, '')));
      if (near.length) p.comment = near.map((c) => c.text).join(' ');

      o.procedures.push(p);
      (p as Procedure & { _body: [number, number] })._body = [bodyStart, regionEnd];
    });

    // Object-wide variables: everything declared outside procedure parameter lists / local var sections.
    let globalText = bodyCode;
    for (const [a, b] of procRegions) globalText = globalText.slice(0, a) + ' '.repeat(b - a) + globalText.slice(b);
    o.vars = parseVarDecls(globalText);

    const procNames = new Set(o.procedures.filter((p) => p.type === 'procedure').map((p) => p.name.toLowerCase()));
    const ownTable = kind === 'table' ? o.name : kind === 'tableextension' ? o.extends : o.sourceTable;

    for (const p of o.procedures) {
      const [b0, b1] = (p as Procedure & { _body: [number, number] })._body;
      delete (p as Partial<Procedure & { _body: unknown }>)._body;
      const bc = bodyCode.slice(b0, b1);
      const bn = bodyNc.slice(b0, b1);
      const scope = new Map<string, VarDecl>();
      for (const v of [...o.vars, ...p.params, ...p.locals]) scope.set(v.name.toLowerCase(), v);
      if (ownTable) {
        scope.set('rec', { name: 'Rec', type: 'Record', target: ownTable, temporary: false });
        scope.set('xrec', { name: 'xRec', type: 'Record', target: ownTable, temporary: false });
      }

      // Member calls: Receiver.Method(
      for (const m of bc.matchAll(new RegExp(String.raw`("[^"\n]*"|\b[A-Za-z_]\w*)\s*\.\s*("[^"\n]*"|[A-Za-z_]\w*)\s*\(`, 'g'))) {
        const pos = m.index!;
        const recv = cleanName(m[1]);
        const method = cleanName(m[2]);
        const v = scope.get(recv.toLowerCase());
        if (v) {
          if (v.type === 'Record') {
            const op = RECORD_OPS[method.toLowerCase()];
            if (op) p.actions.push({ kind: 'record', pos, var: v.name, table: v.target, op, method, temporary: v.temporary });
            // Maybe a procedure on the extension's own table or table extension: the builder keeps it only if one exists.
            else if (!RECORD_BUILTINS.has(method.toLowerCase())) p.actions.push({ kind: 'call', pos, var: v.name, objKind: 'table', target: v.target, method });
          } else if (v.type === 'Codeunit' || v.type === 'Page' || v.type === 'Report') {
            if (/^run(modal)?$/i.test(method) && v.type !== 'Codeunit') continue;
            p.actions.push({ kind: 'call', pos, var: v.name, objKind: v.type.toLowerCase(), target: v.target, method });
          }
        } else if (/^(codeunit|page|report)$/i.test(recv) && /^run(modal)?$/i.test(method)) {
          const after = bn.slice(pos + m[0].length);
          const t = after.match(new RegExp(String.raw`^\s*(Codeunit|Page|Report)\s*::\s*(${NAME})`, 'i'));
          if (t) p.actions.push({ kind: 'call', pos, var: recv, objKind: t[1].toLowerCase(), target: cleanName(t[2]), method: 'OnRun' });
        }
      }

      // Bare calls: local procedures, Error, Message.
      for (const m of bc.matchAll(/(?<![.\w"])([A-Za-z_]\w*)\s*\(/g)) {
        const pos = m.index!;
        const lower = m[1].toLowerCase();
        const open = pos + m[0].length - 1;
        if (lower === 'error') p.actions.push({ kind: 'error', pos, text: firstArg(bn, open, o.labels) });
        else if (lower === 'message') p.actions.push({ kind: 'message', pos, text: firstArg(bn, open, o.labels) });
        else if (procNames.has(lower) && !BUILTIN_IGNORE.has(lower) && lower !== p.name.toLowerCase())
          p.actions.push({ kind: 'local', pos, method: o.procedures.find((q) => q.name.toLowerCase() === lower)!.name });
      }

      for (const m of bc.matchAll(/\bif\s+([^;]{1,200}?)\s+then\s+exit(?=\s*(?:\(\s*\))?\s*;)/gi)) {
        if (/\b(begin|then|else)\b/i.test(m[1])) continue;
        const text = squash(bn.slice(m.index!, m.index! + m[0].length).replace(/^if\s+/i, '').replace(/\s+then\s+exit$/i, ''), 90);
        p.guards.push(text);
        p.actions.push({ kind: 'guard', pos: m.index! + m[0].length, text });
      }
      p.actions.sort((a, b) => a.pos - b.pos);
    }

    objects.push(o);
  }
  if (!objects.length && /\b(codeunit|table|page)\b/i.test(file.text)) warnings.push(`${file.path}: no AL objects recognised`);
  return { objects, warnings };
}

export function parseManifest(text: string, fallbackName: string): ExtensionManifest {
  try {
    const j = JSON.parse(text.replace(/^﻿/, ''));
    return { id: j.id, name: j.name || fallbackName, publisher: j.publisher, version: j.version, idRanges: j.idRanges };
  } catch {
    return { name: fallbackName };
  }
}

export function parseExtension(manifest: ExtensionManifest, files: SourceFile[]): ParsedExtension {
  const warnings: string[] = [];
  const objects: ALObject[] = [];
  // Sort so results don't depend on the order the browser or zip lists files in.
  for (const f of [...files].sort((a, b) => a.path.localeCompare(b.path))) {
    const r = parseFile(f);
    objects.push(...r.objects);
    warnings.push(...r.warnings);
  }
  return { manifest, objects, warnings };
}
