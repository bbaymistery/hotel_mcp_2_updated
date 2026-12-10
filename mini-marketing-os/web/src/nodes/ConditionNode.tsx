import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react'
import { formatCents, intFromInput, type AppNode, type ConditionNodeType } from './types'

// "Is CPA at most this value?" (in cents: 2000 = $20.00)
export function ConditionNode({ id, data }: NodeProps<ConditionNodeType>) {
  const { updateNodeData } = useReactFlow<AppNode>()

  return (
    <div className="box box-condition">
      <Handle type="target" position={Position.Top} />
      <strong>❓ CPA ≤ {formatCents(data.maxCpaCents)}?</strong>
      <label>
        Max CPA (cents)
        <input
          className="nodrag"
          type="number"
          value={data.maxCpaCents}
          onChange={(e) => updateNodeData(id, { maxCpaCents: intFromInput(e.target.value) })}
        />
      </label>
      <div className="yes-no">
        <span>yes</span>
        <span>no</span>
      </div>
      {/* Two outputs; an edge drawn from one keeps sourceHandle 'yes' or 'no'. */}
      <Handle type="source" position={Position.Bottom} id="yes" style={{ left: '25%' }} />
      <Handle type="source" position={Position.Bottom} id="no" style={{ left: '75%' }} />
    </div>
  )
}
