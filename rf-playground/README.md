# rf-playground — React Flow, step by step

Run: `npm run dev`, then open the URL it prints.

| # | Step | New idea | Status |
|---|---|---|---|
| 1 | Empty canvas, 2 boxes, 1 line | node, edge, `<ReactFlow>`, `fitView` | ✅ |
| 2 | Drag boxes, connect them, delete | `useNodesState`, `useEdgesState`, `onConnect` | ✅ |
| 3 | Our own box: Start | custom node, `Handle`, `nodeTypes` | ✅ |
| 4 | Audience, Video, Campaign, Condition boxes | `data`, editable input, 2 outputs (yes / no) | ✅ |
| 5 | Top toolbar: add-box buttons | adding a node to state | ✅ |
| 6 | Right panel: live JSON | a workflow is just data | ✅ |
| 7 | Save / Load / Reset | `localStorage` | ✅ |
| 8 | Validate | cycle + unconnected boxes (`graph.ts`) | ✅ |
| 9 | Run (simulate) | topological order, highlight one by one | ⏳ |
