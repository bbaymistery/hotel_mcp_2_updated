import { useCallback, useMemo, useState } from 'react'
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
import { AudienceNode } from './AudienceNode'
import { VideoNode } from './VideoNode'
import { CampaignNode } from './CampaignNode'
import { ConditionNode } from './ConditionNode'
import { createNode, type BoxType } from './createNode'
import { loadWorkflow, saveWorkflow } from './storage'
import { nameOf, runOrder, validateWorkflow } from './graph'

// STEP 9: how long each box stays highlighted, and the fake CPA that the
// Condition box compares with its limit ($15.00 < $20.00 → 'yes' branch)
const STEP_MS = 700
const FAKE_CPA_CENTS = 1500

// Wait `ms` milliseconds (used with `await`)
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// STEP 5: one button per box type (the text on the button + which type it adds)
const addButtons: { type: BoxType; text: string }[] = [
  { type: 'start', text: '+ Start' },
  { type: 'audience', text: '+ Audience' },
  { type: 'video', text: '+ Video' },
  { type: 'campaign', text: '+ Campaign' },
  { type: 'condition', text: '+ Condition' },
]

// STEP 3: nodeTypes = "which component draws which box".
// A node with type: 'start' is drawn with <StartNode>.
// A node without `type` is drawn with React Flow's default box.
// Keep this OUTSIDE the component: if it is created on every render,
// React Flow thinks it changed and redraws every box (and warns you).
// STEP 4: one entry per box type.
const nodeTypes = {
  start: StartNode,
  audience: AudienceNode,
  video: VideoNode,
  campaign: CampaignNode,
  condition: ConditionNode,
}

// A NODE is just an object: a box on the canvas.
//   id       – unique name, so edges can point to it
//   position – where the box sits (x = right, y = down)
//   data     – what the box contains; `label` is the text shown in it
// STEP 2: these are now only the STARTING values. The live values are in state.
const initialNodes: Node[] = [
  // STEP 3: `type: 'start'` → drawn by our own StartNode component
  { id: '1', type: 'start', position: { x: 0, y: 0 }, data: { label: 'Start' } },
  // STEP 4: every box now has a `type`, and its own kind of `data`
  {
    id: '2',
    type: 'audience',
    position: { x: 0, y: 100 },
    data: { country: 'AZ', ageMin: 18, ageMax: 35 },
  },
  {
    id: '3',
    type: 'video',
    position: { x: 0, y: 230 },
    data: { prompt: '15s vertical video, hotel room tour' },
  },
  {
    id: '4',
    type: 'campaign',
    position: { x: 0, y: 400 },
    data: { name: 'Test campaign', dailyBudgetCents: 5000, status: 'PAUSED' },
  },
  { id: '5', type: 'condition', position: { x: 0, y: 540 }, data: { maxCpaCents: 2000 } },
  {
    id: '6',
    type: 'campaign',
    position: { x: -160, y: 680 },
    data: { name: 'Scale-up campaign', dailyBudgetCents: 20000, status: 'PAUSED' },
  },
  {
    id: '7',
    type: 'video',
    position: { x: 160, y: 680 },
    data: { prompt: 'New creative: show the discount' },
  },
]

// An EDGE is just an object too: a line between two boxes.
//   source – id of the box the line starts from
//   target – id of the box the line goes to
const initialEdges: Edge[] = [
  { id: 'e1-2', source: '1', target: '2' },
  { id: 'e2-3', source: '2', target: '3' },
  { id: 'e3-4', source: '3', target: '4' },
  { id: 'e4-5', source: '4', target: '5' },
  // STEP 4: sourceHandle = WHICH output of box 5 the line leaves from
  { id: 'e5-6', source: '5', sourceHandle: 'yes', target: '6', label: 'yes' },
  { id: 'e5-7', source: '5', sourceHandle: 'no', target: '7', label: 'no' },
]

export default function App() {
  // STEP 2: nodes and edges live in React state, so they can change.
  // Each hook gives 3 things:
  //   nodes          – the current list (what is drawn)
  //   setNodes       – replace the list yourself (we will use it in step 5)
  //   onNodesChange  – a ready-made handler: React Flow calls it when the user
  //                    drags, selects or deletes a box, and it updates `nodes`
  // STEP 5: we now also take `setNodes` (it was skipped before with the empty comma)
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  // STEP 2: called when the user drags from one box's dot and drops on another.
  // React Flow does NOT add the line itself. It tells us "connect 1 → 3"
  // (a Connection) and we add it. addEdge() gives it an id and skips duplicates.
  // STEP 4: if the line comes from a named output ('yes' / 'no'),
  // we also write that name on the line as its label.
  const onConnect = useCallback(
    (connection: Connection) => {
      const edge = connection.sourceHandle
        ? { ...connection, label: connection.sourceHandle }
        : connection
      setEdges((eds) => addEdge(edge, eds))
    },
    [setEdges],
  )

  // STEP 5: add a box = copy the old list and put one new box at the end.
  // Same as adding an item to any list in React state.
  function addNode(type: BoxType) {
    setNodes((oldNodes) => [...oldNodes, createNode(type)])
  }

  // STEP 7: a short text in the panel that tells what just happened
  const [message, setMessage] = useState('')

  // Save: put the current nodes + edges into localStorage.
  function save() {
    saveWorkflow({ nodes, edges })
    setMessage(`Saved: ${nodes.length} nodes, ${edges.length} edges.`)
  }

  // Load: read them back and REPLACE the current state with them.
  // React Flow redraws by itself, because nodes/edges state changed.
  function load() {
    const saved = loadWorkflow()
    if (saved === null) {
      setMessage('Nothing saved yet.')
      return
    }
    setNodes(saved.nodes)
    setEdges(saved.edges)
    setDoneIds([]) // STEP 9: clear the green "done" marks of the last run
    setMessage('Loaded from localStorage.')
  }

  // Reset: go back to the demo boxes from the top of this file.
  // (Does not touch what is saved; Load still brings that back.)
  function reset() {
    setNodes(initialNodes)
    setEdges(initialEdges)
    setDoneIds([]) // STEP 9: clear the green "done" marks of the last run
    setMessage('Reset to the demo.')
  }

  // STEP 8: result of the last Validate.
  //   null     → not checked yet
  //   []       → checked, no problems
  //   [ ... ]  → checked, these problems
  const [errors, setErrors] = useState<string[] | null>(null)

  // STEP 9: returns the errors too, so Run can use it
  function validate(): string[] {
    const result = validateWorkflow(nodes, edges)
    setErrors(result)
    return result
  }

  // STEP 9: run state
  const [running, setRunning] = useState(false) // a run is in progress
  const [activeId, setActiveId] = useState<string | null>(null) // box running now
  const [doneIds, setDoneIds] = useState<string[]>([]) // boxes already finished
  const [log, setLog] = useState<string[]>([]) // lines shown in the panel

  /*
   * STEP 9: SIMULATION ONLY — nothing real happens.
   * In the real product the browser only SAVES the JSON and says "run it".
   * The BACKEND runs it: it keeps a status for every box in the database
   * (waiting → running → done / failed), waits for webhooks on slow steps
   * (video generation can take minutes), and retries steps that fail.
   * The screen then only READS those statuses and colors the boxes.
   */
  async function run() {
    // 1) never run a broken workflow (step 8)
    if (validate().length > 0) {
      setLog(['Fix the validation errors first.'])
      return
    }

    // 2) find the order
    const order = runOrder(nodes, edges, FAKE_CPA_CENTS)

    // 3) light up the boxes one by one
    setRunning(true)
    setDoneIds([])
    setLog([`Run started. Fake CPA = $${(FAKE_CPA_CENTS / 100).toFixed(2)}`])

    for (const id of order) {
      const node = nodes.find((n) => n.id === id)
      setActiveId(id)
      setLog((old) => [...old, `▶ ${node ? nameOf(node) : id}`])
      await sleep(STEP_MS)
      setDoneIds((old) => [...old, id])
    }

    setActiveId(null)
    setRunning(false)
    setLog((old) => [...old, `✔ Done: ${order.length} of ${nodes.length} boxes ran.`])
  }

  // STEP 9: the highlight is only for the screen, so we don't put it into
  // `nodes` state. Right before drawing, we give the running box the CSS class
  // "running" and finished boxes the class "done". React Flow puts a node's
  // `className` on the box's outer element.
  const nodesToDraw = useMemo(
    () =>
      nodes.map((n) => {
        if (n.id === activeId) return { ...n, className: 'running' }
        if (doneIds.includes(n.id)) return { ...n, className: 'done' }
        return n
      }),
    [nodes, activeId, doneIds],
  )

  return (
    // STEP 5: the page is now 2 rows: toolbar on top, canvas below
    <div className="page">
      <div className="toolbar">
        {addButtons.map((button) => (
          <button key={button.type} onClick={() => addNode(button.type)}>
            {button.text}
          </button>
        ))}
        {/* STEP 7 */}
        <span className="sep" />
        <button onClick={save}>Save</button>
        <button onClick={load}>Load</button>
        <button onClick={reset}>Reset</button>
        {/* STEP 8 */}
        <span className="sep" />
        <button onClick={validate}>Validate</button>
        {/* STEP 9: disabled while running, so you can't start two runs at once */}
        <button className="primary" onClick={() => void run()} disabled={running}>
          {running ? 'Running…' : 'Run (simulate)'}
        </button>
      </div>

      {/* STEP 6: below the toolbar: canvas on the left, panel on the right */}
      <div className="main">
        {/* React Flow fills its parent, so the parent needs a real size. */}
        <div className="canvas">
          {/* fitView: zoom so that all boxes are visible on first load */}
          <ReactFlow
            nodes={nodesToDraw}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
          />
        </div>

        {/*
          STEP 6: the SAME `nodes` and `edges` state that React Flow draws,
          printed as text. Drag a box or type in Video and this updates live.
          This is the whole workflow: Save (step 7) will store exactly this.
          JSON.stringify(value, null, 2) = turn it into text with 2-space indent.
        */}
        <aside className="side">
          {/* STEP 7: shown only when there is a message */}
          {message && <p className="message">{message}</p>}

          {/* STEP 8: validation result */}
          <h3>Validation</h3>
          {errors === null && <p>Press Validate.</p>}
          {errors !== null && errors.length === 0 && <p className="ok">✔ No problems.</p>}
          {errors !== null && errors.length > 0 && (
            <ul className="errors">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          )}

          {/* STEP 9: run log */}
          <h3>Run log</h3>
          {log.length === 0 ? (
            <p>Press Run.</p>
          ) : (
            <ol className="log">
              {log.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>
          )}

          <h3>
            Workflow JSON ({nodes.length} nodes, {edges.length} edges)
          </h3>
          <pre>{JSON.stringify({ nodes, edges }, null, 2)}</pre>
        </aside>
      </div>
    </div>
  )
}
