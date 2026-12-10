import { useCallback, useMemo, useState } from 'react'
import {
  addEdge,
  Background,
  Controls,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type ReactFlowInstance,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  ApiError,
  createProject,
  createWorkflow,
  getWorkflow,
  toFlowEdges,
  toWorkflowGraph,
  updateWorkflow,
  validateWorkflow,
  type SavedWorkflow,
  type ServerProblem,
  type WorkflowGraph,
} from './api'
import { createNode } from './nodes/createNode'
import { nodeTypes } from './nodes'
import type { AppNode, NodeType } from './nodes/types'

const PROJECT_ID_KEY = 'mmo.projectId'
const LAST_WORKFLOW_ID_KEY = 'mmo.lastWorkflowId'
const DEFAULT_PROJECT_NAME = 'Default project'

const addButtons: { type: NodeType; text: string }[] = [
  { type: 'start', text: '+ Start' },
  { type: 'audience', text: '+ Audience' },
  { type: 'video', text: '+ Video' },
  { type: 'campaign', text: '+ Campaign' },
  { type: 'condition', text: '+ Condition' },
]

const NODE_LABELS: Record<NodeType, string> = {
  start: 'Start',
  audience: 'Audience',
  video: 'Video',
  campaign: 'Campaign',
  condition: 'Condition',
}

type Message = { kind: 'ok' | 'error'; text: string }

/** The default project is created on first save; its id is kept in localStorage. */
async function ensureProjectId(): Promise<{ id: string; fromStorage: boolean }> {
  const stored = localStorage.getItem(PROJECT_ID_KEY)
  if (stored) return { id: stored, fromStorage: true }
  const { id } = await createProject(DEFAULT_PROJECT_NAME)
  localStorage.setItem(PROJECT_ID_KEY, id)
  return { id, fromStorage: false }
}

async function createInDefaultProject(name: string, graph: WorkflowGraph): Promise<SavedWorkflow> {
  const project = await ensureProjectId()
  try {
    return await createWorkflow(project.id, name, graph)
  } catch (error) {
    // Only a project id read from storage can be stale (e.g. the database was reset): make a new
    // project, once. A fresh project getting 404 means something else is wrong; don't create more.
    if (project.fromStorage && error instanceof ApiError && error.code === 'NOT_FOUND') {
      localStorage.removeItem(PROJECT_ID_KEY)
      const fresh = await ensureProjectId()
      return createWorkflow(fresh.id, name, graph)
    }
    throw error
  }
}

async function updateExisting(id: string, name: string, graph: WorkflowGraph): Promise<SavedWorkflow> {
  try {
    return await updateWorkflow(id, name, graph)
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') {
      throw new ApiError(
        error.status,
        error.code,
        'This workflow no longer exists on the server. Press Save to create it as a new one.',
        [],
      )
    }
    throw error
  }
}

export default function App() {
  const [nodes, setNodes, onNodesChange] = useNodesState<AppNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])
  const [flow, setFlow] = useState<ReactFlowInstance<AppNode, Edge> | null>(null)

  const [name, setName] = useState('My workflow')
  const [workflowId, setWorkflowId] = useState<string | null>(null)
  const [loadId, setLoadId] = useState(() => localStorage.getItem(LAST_WORKFLOW_ID_KEY) ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)
  // null = not checked yet; [] = server found no problems
  const [problems, setProblems] = useState<ServerProblem[] | null>(null)

  const onConnect = useCallback(
    (connection: Connection) => {
      // Edges from a condition keep sourceHandle 'yes' / 'no'; show it as the label.
      const edge: Edge = {
        ...connection,
        id: crypto.randomUUID(),
        ...(connection.sourceHandle ? { label: connection.sourceHandle } : {}),
      }
      setEdges((eds) => addEdge(edge, eds))
    },
    [setEdges],
  )

  function addNode(type: NodeType) {
    setNodes((old) => [...old, createNode(type)])
  }

  /** Runs one API action; server errors go to the side panel. */
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setMessage(null)
    try {
      await action()
    } catch (error) {
      if (error instanceof ApiError) {
        // Keep "✔ No problems" from showing for errors that are not about the graph.
        setProblems(error.problems.length > 0 ? error.problems : null)
        setMessage({ kind: 'error', text: `${error.code}: ${error.message}` })
      } else {
        setMessage({ kind: 'error', text: 'Something went wrong.' })
      }
    } finally {
      setBusy(false)
    }
  }

  function rememberSaved(saved: SavedWorkflow) {
    setWorkflowId(saved.id)
    setLoadId(saved.id)
    localStorage.setItem(LAST_WORKFLOW_ID_KEY, saved.id)
  }

  const save = () =>
    run(async () => {
      const graph = toWorkflowGraph(nodes, edges)
      let saved: SavedWorkflow
      if (workflowId) {
        try {
          saved = await updateExisting(workflowId, name, graph)
        } catch (error) {
          // Gone on the server: forget the id so the next Save creates it again (no dead end).
          if (error instanceof ApiError && error.code === 'NOT_FOUND') setWorkflowId(null)
          throw error
        }
      } else {
        saved = await createInDefaultProject(name, graph)
      }
      rememberSaved(saved)
      setProblems([])
      setMessage({ kind: 'ok', text: `Saved workflow ${saved.id}.` })
    })

  const load = () =>
    run(async () => {
      const id = loadId.trim()
      if (!id) {
        setMessage({ kind: 'error', text: 'Enter a workflow id to load.' })
        return
      }
      const saved = await getWorkflow(id)
      setNodes(saved.graph.nodes)
      setEdges(toFlowEdges(saved.graph.edges))
      setName(saved.name)
      rememberSaved(saved)
      setProblems(null)
      setMessage({ kind: 'ok', text: `Loaded workflow ${saved.id}.` })
      // Wait for React Flow to measure the new nodes before fitting the view.
      requestAnimationFrame(() => void flow?.fitView())
    })

  const validate = () =>
    run(async () => {
      const result = await validateWorkflow(toWorkflowGraph(nodes, edges))
      setProblems(result.problems)
      setMessage(
        result.valid
          ? { kind: 'ok', text: 'Workflow is valid.' }
          : { kind: 'error', text: 'Workflow has problems.' },
      )
    })

  function startNew() {
    setNodes([])
    setEdges([])
    setName('My workflow')
    setWorkflowId(null)
    setProblems(null)
    setMessage(null)
  }

  // Highlight only for drawing: never stored in the nodes / edges state that is saved.
  const nodesToDraw = useMemo(() => {
    const ids = new Set(problems?.flatMap((p) => (p.nodeId ? [p.nodeId] : [])))
    return ids.size === 0 ? nodes : nodes.map((n) => (ids.has(n.id) ? { ...n, className: 'has-error' } : n))
  }, [nodes, problems])

  const edgesToDraw = useMemo(() => {
    const ids = new Set(problems?.flatMap((p) => (p.edgeId ? [p.edgeId] : [])))
    return ids.size === 0 ? edges : edges.map((e) => (ids.has(e.id) ? { ...e, className: 'has-error' } : e))
  }, [edges, problems])

  function describeTarget(problem: ServerProblem): string | null {
    if (problem.nodeId) {
      const node = nodes.find((n) => n.id === problem.nodeId)
      return node ? `${NODE_LABELS[node.type]} node` : `node ${problem.nodeId}`
    }
    return problem.edgeId ? `edge ${problem.edgeId}` : null
  }

  return (
    <div className="page">
      <div className="toolbar">
        {addButtons.map((button) => (
          <button key={button.type} onClick={() => addNode(button.type)}>
            {button.text}
          </button>
        ))}
        <span className="sep" />
        <input
          aria-label="Workflow name"
          className="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button onClick={() => void save()} disabled={busy}>
          {workflowId ? 'Save' : 'Save (new)'}
        </button>
        <button onClick={() => void validate()} disabled={busy}>
          Validate
        </button>
        <button onClick={startNew} disabled={busy}>
          New
        </button>
        <span className="sep" />
        <input
          aria-label="Workflow id to load"
          className="load-id"
          placeholder="Workflow id"
          value={loadId}
          onChange={(e) => setLoadId(e.target.value)}
        />
        <button onClick={() => void load()} disabled={busy}>
          Load
        </button>
      </div>

      <div className="main">
        <div className="canvas">
          <ReactFlow
            nodes={nodesToDraw}
            edges={edgesToDraw}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setFlow}
            nodeTypes={nodeTypes}
            fitView
          >
            <Background />
            <Controls />
          </ReactFlow>
        </div>

        <aside className="side">
          <p className="meta">
            {workflowId ? `Workflow id: ${workflowId}` : 'Not saved yet.'}
          </p>
          {message && <p className={`message ${message.kind}`}>{message.text}</p>}

          <h3>Server problems</h3>
          {problems === null && <p>Press Validate or Save.</p>}
          {problems !== null && problems.length === 0 && <p className="ok">✔ No problems.</p>}
          {problems !== null && problems.length > 0 && (
            <ul className="errors">
              {problems.map((problem, i) => {
                const target = describeTarget(problem)
                return (
                  <li key={i}>
                    <code>{problem.code}</code> {problem.message}
                    {target && <span className="target"> ({target})</span>}
                  </li>
                )
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  )
}
