## ADDED Requirements

### Requirement: Workflow JSON shape
A workflow SHALL be stored as JSON with `version: 1`, a list of nodes (`id`, `type`, `position`,
`data`) and a list of edges (`id`, `source`, `target`, optional `sourceHandle`). Node types are
`start`, `audience`, `video`, `campaign`, `condition`, each with typed data: audience (2-letter
country, age range 13–100 with min ≤ max), video (prompt 1–500 characters), campaign (name, daily
budget in integer cents between 100 and 100000), condition (max CPA in integer cents > 0).

#### Scenario: Budget above the cap
- **WHEN** a workflow has a campaign node with `dailyBudgetCents: 500000`
- **THEN** saving it is rejected with `400 INVALID_INPUT`

#### Scenario: Unknown node type
- **WHEN** a workflow contains a node of type `email`
- **THEN** saving it is rejected with `400 INVALID_INPUT`

### Requirement: Graph rules
The system SHALL reject a graph that breaks a rule and SHALL report every broken rule with a code and
the related node or edge id. Codes: `START_COUNT`, `START_HAS_INCOMING`, `UNKNOWN_NODE`,
`DUPLICATE_ID`, `CYCLE`, `UNREACHABLE`, `BAD_HANDLE` (rule details: design.md D3).

#### Scenario: Cycle
- **WHEN** a graph has edges A → B and B → A
- **THEN** validation returns `valid: false` with an error of code `CYCLE`

#### Scenario: Unconnected node
- **WHEN** a graph has a Video node with no edges
- **THEN** validation returns an error of code `UNREACHABLE` naming that node

#### Scenario: Two Start nodes
- **WHEN** a graph has two nodes of type `start`
- **THEN** validation returns an error of code `START_COUNT`

#### Scenario: Valid graph
- **WHEN** a graph is Start → Audience → Video → Campaign → Condition with `yes` and `no` children
- **THEN** validation returns `valid: true` and an empty error list

### Requirement: Save, load and validate API
The system SHALL let a client validate a graph without saving it, create a workflow in a project,
load it, and replace its graph. Create and replace MUST refuse an invalid graph with
`422 INVALID_WORKFLOW` whose details list the graph errors. Loading MUST return the graph exactly as
saved.

#### Scenario: Round trip
- **WHEN** a client saves a valid workflow and then loads it
- **THEN** the loaded graph equals the saved graph

#### Scenario: Save an invalid graph
- **WHEN** a client saves a graph with a cycle
- **THEN** the response is `422 INVALID_WORKFLOW` with a `CYCLE` error in `details` and nothing is stored
