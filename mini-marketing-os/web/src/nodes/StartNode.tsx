import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { StartNodeType } from './types'

// Start has only an output: nothing can come before Start.
export function StartNode(_props: NodeProps<StartNodeType>) {
  return (
    <div className="start-node">
      ▶ Start
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
