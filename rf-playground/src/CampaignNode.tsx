import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'

// STEP 4: money is stored as integer CENTS (5000 = $50.00), like in our backend.
// Status is always PAUSED: an agent must never create a live, spending campaign.
export type CampaignNodeType = Node<
  { name: string; dailyBudgetCents: number; status: 'PAUSED' },
  'campaign'
>

export function CampaignNode({ data }: NodeProps<CampaignNodeType>) {
  // Only for showing: 5000 → "$50.00"
  const budget = `$${(data.dailyBudgetCents / 100).toFixed(2)}`

  return (
    <div className="box box-campaign">
      <Handle type="target" position={Position.Top} />
      <strong>📣 {data.name}</strong>
      <div>Daily budget: {budget}</div>
      <div>Status: {data.status}</div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
