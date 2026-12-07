import { OP_LABEL, type Op } from '../model';

export function OpBadge({ op, long }: { op: Op; long?: boolean }) {
  return (
    <span className={`op op-${op}`} title={OP_LABEL[op]}>
      {long ? OP_LABEL[op] : op}
    </span>
  );
}
