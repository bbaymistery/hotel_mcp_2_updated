import type { AppNode, NodeType } from './types'

/** A new node of the given type with default data, at a random spot near the top-left. */
export function createNode(type: NodeType): AppNode {
  const id = crypto.randomUUID()
  const position = { x: Math.random() * 300, y: Math.random() * 300 }
  switch (type) {
    case 'start':
      return { id, type, position, data: {} }
    case 'audience':
      return { id, type, position, data: { country: 'AZ', ageMin: 18, ageMax: 35 } }
    case 'video':
      return { id, type, position, data: { prompt: '15s product demo' } }
    case 'campaign':
      return { id, type, position, data: { name: 'New campaign', dailyBudgetCents: 5000 } }
    case 'condition':
      return { id, type, position, data: { maxCpaCents: 2000 } }
  }
}
