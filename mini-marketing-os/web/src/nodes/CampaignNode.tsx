import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react'
import { formatCents, intFromInput, type AppNode, type CampaignNodeType } from './types'

// Money is integer cents (5000 = $50.00). Campaigns are always created PAUSED by the server,
// so status is not part of the node data.
export function CampaignNode({ id, data }: NodeProps<CampaignNodeType>) {
  const { updateNodeData } = useReactFlow<AppNode>()

  return (
    <div className="box box-campaign">
      <Handle type="target" position={Position.Top} />
      <strong>📣 Campaign</strong>
      <label>
        Name
        <input
          className="nodrag"
          maxLength={100}
          value={data.name}
          onChange={(e) => updateNodeData(id, { name: e.target.value })}
        />
      </label>
      <label>
        Daily budget (cents)
        <input
          className="nodrag"
          type="number"
          step={100}
          value={data.dailyBudgetCents}
          onChange={(e) => updateNodeData(id, { dailyBudgetCents: intFromInput(e.target.value) })}
        />
      </label>
      <div className="hint">
        {formatCents(data.dailyBudgetCents)} / day · created PAUSED
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
