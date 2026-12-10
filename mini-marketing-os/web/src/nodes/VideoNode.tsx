import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react'
import type { AppNode, VideoNodeType } from './types'

export function VideoNode({ id, data }: NodeProps<VideoNodeType>) {
  const { updateNodeData } = useReactFlow<AppNode>()

  return (
    <div className="box box-video">
      <Handle type="target" position={Position.Top} />
      <strong>🎬 Video</strong>
      {/* "nodrag": dragging inside the textarea selects text instead of moving the node */}
      <textarea
        className="nodrag"
        rows={3}
        maxLength={500}
        value={data.prompt}
        onChange={(e) => updateNodeData(id, { prompt: e.target.value })}
      />
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
