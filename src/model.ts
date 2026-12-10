// Core model for describing Business Central processes as visual, step-by-step flows.

export type ObjectKind = 'table' | 'codeunit' | 'report' | 'page';

export type Category =
  | 'ui'        // pages the user interacts with
  | 'setup'     // setup tables, read for configuration
  | 'master'    // customers, vendors, items, accounts
  | 'document'  // open (unposted) documents
  | 'journal'   // journal lines / batches
  | 'logic'     // codeunits doing the work
  | 'posted'    // posted documents (history)
  | 'ledger'    // ledger entries (the "truth")
  | 'register'  // registers grouping ledger entries per transaction
  | 'custom'    // tables added by a loaded extension
  | 'other';    // standard objects referenced by an extension but not modelled here

/** R = read, I = insert, M = modify, D = delete, C = called (codeunit runs) */
export type Op = 'R' | 'I' | 'M' | 'D' | 'C';

export const OP_LABEL: Record<Op, string> = {
  R: 'Read',
  I: 'Insert',
  M: 'Modify',
  D: 'Delete',
  C: 'Run',
};

export interface BCObject {
  key: string;
  kind: ObjectKind;
  id: number;
  name: string;
  category: Category;
  description: string;
  keyFields?: string[];
  /** Set for objects that come from an extension the user loaded (never shipped with the app). */
  ext?: ExtObjectInfo;
  /** A standard object an extension refers to that the built-in catalog doesn't model (ID may be 0 = unknown). */
  unmodelled?: boolean;
}

export interface ExtObjectInfo {
  extension: string;
  file: string;
  /** e.g. 'pageextension', 'tableextension' */
  alKind: string;
  extends?: string;
  procedures: { name: string; access: string; subscribes?: string; publishes?: boolean }[];
}

export interface Touch {
  obj: string;   // catalog key
  op: Op;
  detail?: string;
}

/** A directed flow drawn as an edge on the diagram. */
export interface Flow {
  from: string;
  to: string;
  label?: string;
}

export type Row = Record<string, string | number>;

export interface RecordSample {
  obj: string;
  op: Op;
  rows: Row[];
}

export interface Step {
  title: string;
  narrative: string;
  touches: Touch[];
  flows?: Flow[];
  events?: string[];
  records?: RecordSample[];
  /** Conditional behaviour, e.g. depends on a setup field. */
  condition?: string;
  /** Notes added by loaded extensions (where they hook in, links to their own walkthrough). */
  notes?: StepNote[];
}

export interface StepNote {
  title: string;
  text: string;
  links?: { label: string; processId: string; step?: number }[];
}

export interface LayoutNode {
  obj: string;
  lane: number;
  row: number;
}

export interface Process {
  id: string;
  name: string;
  area: 'Sales' | 'Purchase' | 'Finance' | 'Inventory' | 'Extensions';
  /** Sub-heading within the area in the sidebar. */
  group: string;
  summary: string;
  scenario: string;
  lanes: string[];
  layout: LayoutNode[];
  steps: Step[];
}

export interface PlannedProcess {
  name: string;
  area: Process['area'];
  group: string;
}
