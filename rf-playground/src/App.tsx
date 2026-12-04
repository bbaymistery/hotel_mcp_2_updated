import { ReactFlow, type Edge, type Node } from '@xyflow/react'
// React Flow's own CSS. Without it, boxes and lines are not drawn correctly.
import '@xyflow/react/dist/style.css'

// A NODE is just an object: a box on the canvas.
//   id       – unique name, so edges can point to it
//   position – where the box sits (x = right, y = down)
//   data     – what the box contains; `label` is the text shown in it
const nodes: Node[] = [
  { id: '1', position: { x: 0, y: 0 }, data: { label: 'Start' } },
  { id: '2', position: { x: 0, y: 120 }, data: { label: 'Audience' } },
  { id: '3', position: { x: 0, y: 240 }, data: { label: 'Video' } },
]

// An EDGE is just an object too: a line between two boxes.
//   source – id of the box the line starts from
//   target – id of the box the line goes to
const edges: Edge[] = [
  { id: 'e1-2', source: '1', target: '2' },
  { id: 'e2-3', source: '2', target: '3' }
]

export default function App() {
  return (
    // React Flow fills its parent, so the parent needs a real size.
    <div style={{ width: '100vw', height: '100vh' }}>
      {/* fitView: zoom so that all boxes are visible on first load */}
      <ReactFlow nodes={nodes} edges={edges} fitView />
    </div>
  )
}
