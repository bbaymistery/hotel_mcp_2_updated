import { useCallback } from 'react'
import {
  addEdge,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react'
// React Flow's own CSS. Without it, boxes and lines are not drawn correctly.
import '@xyflow/react/dist/style.css'
import { StartNode } from './StartNode'

// STEP 3: nodeTypes = "which component draws which box".
// A node with type: 'start' is drawn with <StartNode>.
// A node without `type` is drawn with React Flow's default box.
// Keep this OUTSIDE the component: if it is created on every render,
// React Flow thinks it changed and redraws every box (and warns you).
const nodeTypes = { start: StartNode }

// A NODE is just an object: a box on the canvas.
//   id       – unique name, so edges can point to it
//   position – where the box sits (x = right, y = down)
//   data     – what the box contains; `label` is the text shown in it
// STEP 2: these are now only the STARTING values. The live values are in state.
const initialNodes: Node[] = [
  // STEP 3: `type: 'start'` → drawn by our own StartNode component
  { id: '1', type: 'start', position: { x: 0, y: 0 }, data: { label: 'Start' } },
  { id: '2', position: { x: 0, y: 120 }, data: { label: 'Audience' } },
  { id: '3', position: { x: 0, y: 240 }, data: { label: 'Video' } },
]

// An EDGE is just an object too: a line between two boxes.
//   source – id of the box the line starts from
//   target – id of the box the line goes to
const initialEdges: Edge[] = [
  { id: 'e1-2', source: '1', target: '2' },
  { id: 'e2-3', source: '2', target: '3' },
]

export default function App() {
  // STEP 2: nodes and edges live in React state, so they can change.
  // Each hook gives 3 things:
  //   nodes          – the current list (what is drawn)
  //   setNodes       – replace the list yourself (we will use it in step 5)
  //   onNodesChange  – a ready-made handler: React Flow calls it when the user
  //                    drags, selects or deletes a box, and it updates `nodes`
  const [nodes, , onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  // STEP 2: called when the user drags from one box's dot and drops on another.
  // React Flow does NOT add the line itself. It tells us "connect 1 → 3"
  // (a Connection) and we add it. addEdge() gives it an id and skips duplicates.
  const onConnect = useCallback(
    (connection: Connection) => setEdges((eds) => addEdge(connection, eds)),
    [setEdges],
  )

  return (
    // React Flow fills its parent, so the parent needs a real size.
    <div style={{ width: '100vw', height: '100vh' }}>
      {/* fitView: zoom so that all boxes are visible on first load */}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
      />
    </div>
  )
}
