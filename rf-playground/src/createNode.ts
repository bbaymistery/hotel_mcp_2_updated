import type { Node } from '@xyflow/react'

// STEP 5: the 5 box types we have (same names as the keys in `nodeTypes`).
export type BoxType = 'start' | 'audience' | 'video' | 'campaign' | 'condition'

// Builds a NEW box object with default data.
// Remember: a box is just an object, so "adding a box" = "making an object
// and putting it into the `nodes` list".
export function createNode(type: BoxType): Node {
  return {
    // every box needs a unique id; randomUUID() gives a new random one each time
    id: crypto.randomUUID(),
    type,
    // a random spot near the top-left, so new boxes don't sit exactly on top
    // of each other
    position: { x: Math.random() * 300, y: Math.random() * 300 },
    data: defaultData(type),
  }
}

// What a brand-new box of each type contains.
function defaultData(type: BoxType): Record<string, unknown> {
  switch (type) {
    case 'start':
      return { label: 'Start' }
    case 'audience':
      return { country: 'AZ', ageMin: 18, ageMax: 35 }
    case 'video':
      return { prompt: 'Describe the video…' }
    case 'campaign':
      return { name: 'New campaign', dailyBudgetCents: 5000, status: 'PAUSED' }
    case 'condition':
      return { maxCpaCents: 2000 }
  }
}
