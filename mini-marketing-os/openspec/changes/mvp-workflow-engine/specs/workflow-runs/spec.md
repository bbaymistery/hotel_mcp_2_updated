## ADDED Requirements

### Requirement: Start a run
The system SHALL start a run of a saved workflow and answer at once with `202` and a run id. The run
MUST use a snapshot of the graph taken at start, so later edits do not change it. Every node MUST
get a status `PENDING` when the run is created. A workflow whose graph is invalid MUST NOT start
(`422 INVALID_WORKFLOW`).

#### Scenario: Run accepted
- **WHEN** a client starts a run of a valid workflow
- **THEN** the response is `202 { runId }` and `GET /api/runs/:id` lists every node of the graph

#### Scenario: Edit during a run
- **WHEN** the workflow is edited after a run has started
- **THEN** the run still executes the graph it started with

### Requirement: Execution order and node status
The system SHALL execute nodes in topological order from Start. A node MUST start only after all of
its parents are `DONE`. Each node status MUST move `PENDING → RUNNING → DONE` (or `WAITING` for async
nodes, or `FAILED`). The run status MUST be `RUNNING`, `WAITING`, `DONE` or `FAILED`.

#### Scenario: Linear workflow
- **WHEN** a run of Start → Audience → Campaign finishes
- **THEN** all three nodes are `DONE`, they started in that order, and the run is `DONE`

### Requirement: Condition branching
A Condition node SHALL compare the CPA of the nearest upstream Campaign node with its `maxCpaCents`.
If CPA is known and less than or equal to the limit, it SHALL follow `yes`; otherwise (CPA higher or
`null`) it SHALL follow `no`. Nodes that can only be reached through the branch not taken MUST end as
`SKIPPED`.

#### Scenario: CPA under the limit
- **WHEN** the upstream campaign's CPA is 1500 cents and the condition limit is 2000
- **THEN** the `yes` child runs and the `no` child is `SKIPPED`

#### Scenario: No conversions
- **WHEN** the upstream campaign has no conversions (CPA `null`)
- **THEN** the `no` branch runs

### Requirement: Failures
When an external (fake) provider call fails, the system SHALL retry it up to 3 attempts in total. If
it still fails, the node MUST be `FAILED` with an error code, the run MUST be `FAILED`, and nodes that
did not run MUST be `SKIPPED`. Error details returned to clients MUST NOT contain stack traces or
internal messages. Runs left `RUNNING` when the server restarts MUST be marked `FAILED` with
`SERVER_RESTART`.

#### Scenario: Provider fails twice then works
- **WHEN** the ads provider fails 2 times and then succeeds
- **THEN** the campaign node is `DONE` with `attempt: 3`

#### Scenario: Provider always fails
- **WHEN** the ads provider fails 3 times
- **THEN** the campaign node is `FAILED`, the run is `FAILED`, and later nodes are `SKIPPED`

### Requirement: Read a run
The system SHALL return a run with its status and every node's status, attempt, output and error
code. An unknown run id MUST return `404 NOT_FOUND`.

#### Scenario: Unknown run
- **WHEN** a client reads a run id that does not exist
- **THEN** the response is `404 NOT_FOUND`
