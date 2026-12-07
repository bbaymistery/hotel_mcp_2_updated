## ADDED Requirements

### Requirement: Build a workflow visually
The web editor SHALL let a user add the five node types (Start, Audience, Video, Campaign, Condition)
from a toolbar, move them, connect them by dragging from a handle, delete them, and edit node data
inside the node. A Condition node MUST show two outputs labeled `yes` and `no`.

#### Scenario: Connect two nodes
- **WHEN** the user drags from the Start output handle to the Audience input handle
- **THEN** an edge appears and the editor state contains that edge

### Requirement: Save, load and validate from the editor
The editor SHALL save the workflow through the API, load a saved workflow by id, and show validation
errors returned by the server next to the related nodes or in a side panel. The editor MUST NOT keep
its own copy of the graph rules; the server is the source of truth.

#### Scenario: Save an invalid workflow
- **WHEN** the user saves a workflow with an unconnected node
- **THEN** the editor shows the `UNREACHABLE` error and marks that node

### Requirement: Run and watch status
The editor SHALL start a run with a Run button and show every node's status while the run is active
(at least `PENDING`, `RUNNING`, `WAITING`, `DONE`, `FAILED`, `SKIPPED` with distinct colors), updating
about every second until the run is `DONE` or `FAILED`.

#### Scenario: Watch a run
- **WHEN** the user clicks Run on a saved valid workflow
- **THEN** node colors change as statuses change and polling stops when the run ends
