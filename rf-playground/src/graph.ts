import type { Edge, Node } from '@xyflow/react'

// STEP 8: workflow checks. Notice: NO React Flow features are used here.
// The workflow is just two arrays (step 6), so we check plain arrays.
// The real backend would run the same kind of checks before running a workflow.

// A readable name for error messages, e.g. "Test campaign #4" or "video #3f2a"
export function nameOf(node: Node): string {
  const name = node.data.name ?? node.data.label ?? node.type ?? 'node'
  return `${String(name)} #${node.id.slice(0, 4)}`
}

// Returns a list of problems. An empty list = everything is OK.
export function validateWorkflow(nodes: Node[], edges: Edge[]): string[] {
  const errors: string[] = []

  // --- Check 1: exactly one Start ---------------------------------------
  const startCount = nodes.filter((n) => n.type === 'start').length
  if (startCount === 0) errors.push('There is no Start box.')
  if (startCount > 1) errors.push(`There are ${startCount} Start boxes; there must be exactly 1.`)

  // --- Check 2: boxes with no line at all --------------------------------
  // Collect every id that appears in any edge (as source or as target).
  const connectedIds = new Set<string>()
  for (const edge of edges) {
    connectedIds.add(edge.source)
    connectedIds.add(edge.target)
  }
  for (const node of nodes) {
    if (!connectedIds.has(node.id)) errors.push(`Not connected: ${nameOf(node)}`)
  }

  // --- Check 3: cycles (A → B → A) ----------------------------------------
  // A workflow must always move forward. A cycle would run forever.
  for (const cycle of findCycles(nodes, edges)) {
    const names = cycle.map((id) => {
      const node = nodes.find((n) => n.id === id)
      return node ? nameOf(node) : id
    })
    errors.push(`Cycle: ${names.join(' → ')}`)
  }

  return errors
}

/*
 * STEP 9: in which ORDER do the boxes run?
 *
 * Rule: a box may run only after ALL boxes that point to it have run.
 * (Like cooking: you can't fry the onions before you chop them.)
 * This order is called "topological order".
 *
 * Condition box: we compare a FAKE CPA with the box's limit and follow only
 * ONE output: 'yes' if CPA is below the limit, otherwise 'no'.
 * Boxes behind the other output never run.
 */
export function runOrder(nodes: Node[], edges: Edge[], fakeCpaCents: number): string[] {
  // Lines that are really "followed" from a box.
  // Normal box: all its lines. Condition box: only the lines of the chosen output.
  function linesFrom(id: string): Edge[] {
    const lines = edges.filter((e) => e.source === id)
    const node = nodes.find((n) => n.id === id)
    if (node?.type !== 'condition') return lines
    const branch = fakeCpaCents < Number(node.data.maxCpaCents) ? 'yes' : 'no'
    return lines.filter((e) => e.sourceHandle === branch)
  }

  const start = nodes.find((n) => n.type === 'start')
  if (!start) return []

  // 1) Which boxes can we reach from Start by following lines?
  const reachable = new Set<string>()
  const toVisit = [start.id]
  while (toVisit.length > 0) {
    const id = toVisit.pop()
    if (id === undefined || reachable.has(id)) continue
    reachable.add(id)
    for (const line of linesFrom(id)) toVisit.push(line.target)
  }

  // 2) For each reachable box: how many lines come INTO it? ("waiting count")
  const waiting = new Map<string, number>()
  for (const id of reachable) waiting.set(id, 0)
  for (const id of reachable) {
    for (const line of linesFrom(id)) {
      waiting.set(line.target, (waiting.get(line.target) ?? 0) + 1)
    }
  }

  // 3) Run boxes that wait for nobody. After a box runs, every box it points
  //    to waits for one less. When that reaches 0, it is ready to run too.
  const ready = [...reachable].filter((id) => waiting.get(id) === 0)
  const order: string[] = []
  while (ready.length > 0) {
    const id = ready.shift()
    if (id === undefined) break
    order.push(id)
    for (const line of linesFrom(id)) {
      const left = (waiting.get(line.target) ?? 0) - 1
      waiting.set(line.target, left)
      if (left === 0) ready.push(line.target)
    }
  }
  return order
}

/*
 * How we find a cycle — like walking through rooms and dropping breadcrumbs:
 * - Start from a box and follow its lines forward, one box at a time.
 * - `path` = the boxes on the road we are walking RIGHT NOW (the breadcrumbs).
 * - If a line takes us to a box that is already on `path`,
 *   we came back to where we were → that is a cycle.
 * - `finished` = boxes we already fully explored; no need to walk them again.
 * (This is called "depth-first search", DFS.)
 */
function findCycles(nodes: Node[], edges: Edge[]): string[][] {
  const finished = new Set<string>()
  const path: string[] = []
  const cycles: string[][] = []

  function walk(id: string): void {
    path.push(id)
    const nextIds = edges.filter((e) => e.source === id).map((e) => e.target)
    for (const next of nextIds) {
      if (path.includes(next)) {
        // back on our own road: the cycle is from `next` to here, then `next` again
        cycles.push([...path.slice(path.indexOf(next)), next])
      } else if (!finished.has(next)) {
        walk(next)
      }
    }
    path.pop()
    finished.add(id)
  }

  for (const node of nodes) {
    if (!finished.has(node.id)) walk(node.id)
  }
  return cycles
}
