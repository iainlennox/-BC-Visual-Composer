// The diagram's boxes, as thin 3D slabs for the 3D view: the same card (category stripe, kind and
// number, name, op badges) drawn on the front, with edges in the category colour.
import { BoxGeometry, CanvasTexture, Mesh, MeshBasicMaterial, SRGBColorSpace, type Material } from 'three';
import type { BCObject, Op } from '../model';
import type { NodeState } from '../state';

/** Card size in scene units (the 2D box is 230 × 46 px). */
export const CARD_W = 60;
export const CARD_H = 12;
const CARD_D = 3;
/** Canvas pixels per scene unit: high enough to stay sharp when zoomed in. */
const PX = 12;

const KIND_SHORT = { table: 'TAB', codeunit: 'CU', report: 'REP', page: 'PAG' } as const;
const OP_BG: Record<Op, string> = { C: '#a855f7', R: '#64748b', I: '#22c55e', M: '#f59e0b', D: '#ef4444' };
const OP_FG: Record<Op, string> = { C: '#fff', R: '#fff', I: '#052e16', M: '#1c1917', D: '#fff' };

export interface CardLook {
  obj: BCObject;
  colour: string;
  state: NodeState;
  ops: Op[];
  selected: boolean;
  /** The current step only happens in some setups (dashed amber border, as on the diagram). */
  conditional: boolean;
}

const geometry = new BoxGeometry(CARD_W, CARD_H, CARD_D);
const textures = new Map<string, CanvasTexture>();

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function cardTexture(look: CardLook): CanvasTexture {
  const { obj, colour, state, ops, selected, conditional } = look;
  const key = [obj.key, colour, state, ops.join(''), selected, conditional].join('|');
  const hit = textures.get(key);
  if (hit) return hit;

  const w = CARD_W * PX;
  const h = CARD_H * PX;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const active = state === 'active';
  // Everything below is laid out in proportion to the card's height, so the card can be resized.
  const u = h / 8;
  const r = 0.9 * u;

  // Body
  roundRect(g, 0, 0, w, h, r);
  g.fillStyle = active ? '#1d2f52' : state === 'done' ? '#18233a' : '#1a253c';
  g.fill();
  // Border: white when selected, the category colour when active, amber and dashed when conditional.
  const bw = active || selected ? 0.35 * u : 0.14 * u;
  g.lineWidth = bw;
  g.strokeStyle = selected ? '#ffffff' : active ? (conditional ? '#f59e0b' : colour) : '#2c3a57';
  if (active && conditional && !selected) g.setLineDash([0.9 * u, 0.5 * u]);
  roundRect(g, bw / 2, bw / 2, w - bw, h - bw, r);
  g.stroke();
  g.setLineDash([]);
  // Category stripe on the left
  g.save();
  roundRect(g, 0, 0, w, h, r);
  g.clip();
  g.fillStyle = colour;
  g.fillRect(0, 0, 0.55 * u, h);
  g.restore();

  const left = 1.3 * u;
  const right = w - 0.9 * u;
  // Kind and number, top left
  g.font = `${1.6 * u}px ui-monospace, Consolas, monospace`;
  g.fillStyle = '#8193b2';
  g.textBaseline = 'middle';
  g.fillText(`${obj.ext ? 'EXT ' : ''}${KIND_SHORT[obj.kind]} ${obj.id || ''}`.trim(), left, 2.3 * u);
  // Op badges, top right
  g.font = `700 ${1.5 * u}px system-ui, sans-serif`;
  g.textAlign = 'center';
  let x = right;
  for (const op of [...ops].reverse()) {
    const bwid = 2 * u;
    x -= bwid;
    roundRect(g, x, 1.2 * u, bwid, 2.2 * u, 0.35 * u);
    g.fillStyle = OP_BG[op];
    g.fill();
    g.fillStyle = OP_FG[op];
    g.fillText(op, x + bwid / 2, 2.35 * u);
    x -= 0.3 * u;
  }
  // Name, cut to fit
  g.textAlign = 'left';
  g.font = `600 ${2.5 * u}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  g.fillStyle = '#e2e8f0';
  let name = obj.name;
  const room = right - left;
  if (g.measureText(name).width > room) {
    while (name.length > 1 && g.measureText(name + '…').width > room) name = name.slice(0, -1);
    name += '…';
  }
  g.fillText(name, left, 5.6 * u);

  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  textures.set(key, t);
  return t;
}

/** A card mesh; opacity follows the focus mode (1 = full strength). */
export function makeCard(look: CardLook, opacity: number): Mesh {
  const face = new MeshBasicMaterial({ map: cardTexture(look), transparent: true, opacity, depthWrite: opacity >= 0.99 });
  const edge = new MeshBasicMaterial({ color: look.colour, transparent: true, opacity: opacity * 0.85, depthWrite: opacity >= 0.99 });
  // Box faces: +x, -x, +y, -y, +z (front), -z (back).
  const mats: Material[] = [edge, edge, edge, edge, face, face];
  const mesh = new Mesh(geometry, mats);
  const s = look.state === 'active' || look.selected ? 1.12 : 1;
  mesh.scale.set(s, s, s);
  return mesh;
}
