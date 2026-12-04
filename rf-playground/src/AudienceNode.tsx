import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'

// STEP 4: `data` is OUR payload. For Audience: which country, which ages.
export type AudienceNodeType = Node<
  { country: string; ageMin: number; ageMax: number },
  'audience'
>

export function AudienceNode({ data }: NodeProps<AudienceNodeType>) {
  return (
    <div className="box box-audience">
      {/* input on top, output at the bottom: something comes in, something goes out */}
      <Handle type="target" position={Position.Top} />
      <strong>👥 Audience</strong>
      <div>Country: {data.country}</div>
      <div>
        Age: {data.ageMin}–{data.ageMax}
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
