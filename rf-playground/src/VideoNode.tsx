import {
  Handle,
  Position,
  useReactFlow,
  type Node,
  type NodeProps,
} from '@xyflow/react'

export type VideoNodeType = Node<{ prompt: string }, 'video'>

// React Flow also gives us the node's `id`: we need it to say WHICH box to update.
export function VideoNode({ id, data }: NodeProps<VideoNodeType>) {
  // STEP 4: updateNodeData(id, newData) changes the `data` of one box
  // inside the `nodes` state in App.tsx. The box can change its own data.
  const { updateNodeData } = useReactFlow()

  return (
    <div className="box box-video">
      <Handle type="target" position={Position.Top} />
      <strong>🎬 Video</strong>
      {/*
        "nodrag" is a special React Flow class: dragging on this element does
        NOT move the box. Without it, selecting text would drag the whole box.
      */}
      <textarea
        className="nodrag"
        rows={3}
        value={data.prompt}
        onChange={(e) => updateNodeData(id, { prompt: e.target.value })}
      />
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
