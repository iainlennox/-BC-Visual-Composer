import { BaseEdge, getSmoothStepPath, type Edge, type EdgeProps } from '@xyflow/react';

export type FlowEdgeData = {
  /** Send a dot along the edge to show which way the flow goes (edges in the current step). */
  travel?: boolean;
  colour?: string;
};
export type FlowEdgeType = Edge<FlowEdgeData, 'flow'>;

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The same smooth-step edge as before, plus an animated "token" travelling along it while active. */
export function FlowEdge(props: EdgeProps<FlowEdgeType>) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, style, label, data } = props;
  const [path, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  // Longer edges get a little more time so the dot moves at a similar speed everywhere.
  const dur = Math.min(2.4, Math.max(0.9, (Math.abs(targetX - sourceX) + Math.abs(targetY - sourceY)) / 380));
  return (
    <>
      <BaseEdge path={path} markerEnd={markerEnd} style={style} label={label} labelX={labelX} labelY={labelY} />
      {data?.travel && !reducedMotion() && (
        <circle className="edge-token" r={4} style={{ fill: data.colour }}>
          <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={path} keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.4 0 0.2 1" />
        </circle>
      )}
    </>
  );
}
