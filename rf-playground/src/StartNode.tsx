import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'

// The shape of this box: type 'start', and its `data` has a `label`.
export type StartNodeType = Node<{ label: string }, 'start'>

// STEP 3: a CUSTOM NODE is a normal React component.
// React Flow places the box on the canvas and handles dragging;
// we only draw what is INSIDE the box. It passes us the node's `data`.
export function StartNode({ data }: NodeProps<StartNodeType>) {
  return (
    <div className="start-node">
      ▶ {data.label}
      {/*
        HANDLE = a connection dot.
          type="source" → an OUTPUT: lines start from here
          type="target" → an INPUT: lines end here
        Start has only an output: nothing can come BEFORE Start.
      */}
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
