import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'

// STEP 4: "Is CPA below this value?" (in cents: 2000 = $20.00)
export type ConditionNodeType = Node<{ maxCpaCents: number }, 'condition'>

export function ConditionNode({ data }: NodeProps<ConditionNodeType>) {
  const max = `$${(data.maxCpaCents / 100).toFixed(2)}`

  return (
    <div className="box box-condition">
      <Handle type="target" position={Position.Top} />
      <strong>❓ CPA &lt; {max}?</strong>
      <div className="yes-no">
        <span>yes</span>
        <span>no</span>
      </div>
      {/*
        TWO outputs on one box. Each one needs its own `id`.
        When you draw a line from one of them, the line remembers it as
        `sourceHandle: 'yes'` or `sourceHandle: 'no'`. That is how we will
        later know which branch a line belongs to.
        `style.left` only moves the dot to the left / right side.
      */}
      <Handle type="source" position={Position.Bottom} id="yes" style={{ left: '25%' }} />
      <Handle type="source" position={Position.Bottom} id="no" style={{ left: '75%' }} />
    </div>
  )
}
