import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react'
import { intFromInput, type AppNode, type AudienceNodeType } from './types'

export function AudienceNode({ id, data }: NodeProps<AudienceNodeType>) {
  const { updateNodeData } = useReactFlow<AppNode>()

  return (
    <div className="box box-audience">
      <Handle type="target" position={Position.Top} />
      <strong>👥 Audience</strong>
      <label>
        Country
        <input
          className="nodrag"
          maxLength={2}
          value={data.country}
          onChange={(e) => updateNodeData(id, { country: e.target.value.toUpperCase() })}
        />
      </label>
      <label>
        Age min
        <input
          className="nodrag"
          type="number"
          value={data.ageMin}
          onChange={(e) => updateNodeData(id, { ageMin: intFromInput(e.target.value) })}
        />
      </label>
      <label>
        Age max
        <input
          className="nodrag"
          type="number"
          value={data.ageMax}
          onChange={(e) => updateNodeData(id, { ageMax: intFromInput(e.target.value) })}
        />
      </label>
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
