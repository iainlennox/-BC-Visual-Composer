import type { BCObject } from '../model';
import generated from './learn.generated.json';
import { CATALOG } from './catalog';

// Official metadata pulled from Microsoft Learn by scripts/learn_sync.py.

export interface LearnInfo {
  app: string;
  url: string;
  id: number;
  name: string;
  namespace: string;
  description: string;
  permissions: { table: string; perms: string }[];
  eventCount: number;
}

export interface LearnEvent {
  name: string;
  description: string;
  signature: string;
  type: 'Integration' | 'Business' | 'Other';
}

export const LEARN_GENERATED: string = generated.generated;
const OBJECTS = generated.objects as Record<string, LearnInfo>;

export function learnInfo(key: string): LearnInfo | undefined {
  return OBJECTS[key];
}

const APP_LABEL: Record<string, string> = {
  'base-application': 'Base Application',
  'business-foundation': 'Business Foundation',
};
export const appLabel = (app: string) => APP_LABEL[app] ?? app;

const PERM_LABEL: Record<string, string> = { r: 'read', i: 'insert', m: 'modify', d: 'delete' };
export const permWords = (p: string) => [...p.toLowerCase()].map((c) => PERM_LABEL[c] ?? c).join(', ');

const cache = new Map<string, Promise<LearnEvent[]>>();

/** Event lists are large, so they're served from public/learn and loaded on demand. */
export function loadEvents(key: string): Promise<LearnEvent[]> {
  if (!cache.has(key)) {
    cache.set(
      key,
      fetch(`${import.meta.env.BASE_URL}learn/${key}.json`)
        .then((r) => (r.ok ? r.json() : { events: [] }))
        .then((d) => d.events as LearnEvent[])
        .catch(() => []),
    );
  }
  return cache.get(key)!;
}

/** Parse 'Codeunit 80 "Sales-Post": OnBeforePostSalesDoc' into catalog key + event name. */
export function parseEventRef(ref: string): { key: string; event: string } | null {
  const m = ref.match(/^Codeunit (\d+) ".+?": (\w+)$/);
  if (!m) return null;
  const id = Number(m[1]);
  const obj = Object.values(CATALOG).find((o) => o.kind === 'codeunit' && o.id === id);
  return obj ? { key: obj.key, event: m[2] } : null;
}

const OBJECT_TYPE: Record<BCObject['kind'], [string, string]> = {
  codeunit: ['Codeunit', 'Codeunit'],
  table: ['Table', 'Database'],
  page: ['Page', 'Page'],
  report: ['Report', 'Report'],
};

/** Build an AL event subscriber stub from the publisher's signature. */
export function subscriberStub(obj: BCObject, ev: LearnEvent): string {
  const params = ev.signature.match(/procedure\s+\w+\s*\(([\s\S]*)\)\s*;?\s*$/)?.[1]?.trim() ?? '';
  const [objType, objRef] = OBJECT_TYPE[obj.kind];
  const clean = obj.name.replace(/[^A-Za-z0-9]/g, '');
  return [
    `[EventSubscriber(ObjectType::${objType}, ${objRef}::"${obj.name}", ${ev.name}, '', false, false)]`,
    `local procedure ${clean}_${ev.name}(${params})`,
    'begin',
    'end;',
  ].join('\n');
}
