## ADDED Requirements

### Requirement: Async video job
The Video node SHALL record a video job, then ask the video provider to start it (never inside a
database transaction). The node and the run MUST become `WAITING` until the result arrives.

#### Scenario: Job started
- **WHEN** a run reaches a Video node
- **THEN** a video job exists with status `QUEUED`, the node is `WAITING` and the run is `WAITING`

### Requirement: Webhook result
The system SHALL accept the provider's result at `POST /api/webhooks/video` with a provider job id,
a status `succeeded` or `failed`, and a video URL when succeeded. The body MUST be validated. A
succeeded result MUST mark the node `DONE` with the video URL in its output and continue the run; a
failed result MUST mark the node `FAILED` with `VIDEO_FAILED` and fail the run. An unknown job id MUST
return `404 NOT_FOUND`.

#### Scenario: Video ready
- **WHEN** the webhook reports `succeeded` with a video URL for a waiting job
- **THEN** the job is `SUCCEEDED`, the node is `DONE`, and the next node starts

#### Scenario: Invalid body
- **WHEN** the webhook body has no provider job id
- **THEN** the response is `400 INVALID_INPUT` and nothing changes

### Requirement: Idempotent webhook
Delivering the same result for the same job more than once SHALL have the same effect as delivering it
once. A repeated delivery for a job that is already final MUST return `200` with `duplicate: true` and
MUST NOT change any state or run any node again.

#### Scenario: Same webhook twice
- **WHEN** the same `succeeded` webhook arrives twice
- **THEN** the second response is `200 { duplicate: true }` and the next node ran only once

### Requirement: Timeout
If no result arrives within the configured video timeout, the system SHALL mark the job and the node
`FAILED` with `VIDEO_TIMEOUT` and fail the run. A webhook arriving after the timeout MUST be treated as
a duplicate (no state change).

#### Scenario: Provider never answers
- **WHEN** no webhook arrives before the timeout
- **THEN** the node is `FAILED` with `VIDEO_TIMEOUT` and the run is `FAILED`
