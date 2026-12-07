## ADDED Requirements

### Requirement: Projects, experiments and variants
The system SHALL let a client create and list projects, create experiments inside a project, and
create variants inside an experiment. A variant key MUST be unique inside its experiment.

#### Scenario: Create an experiment with two variants
- **WHEN** a client creates a project, then an experiment with a hypothesis and primary metric `CPA`, then variants `A` and `B`
- **THEN** `GET /api/experiments/:id` returns the experiment with status `DRAFT` and both variants

#### Scenario: Duplicate variant key
- **WHEN** a client creates variant `A` twice in the same experiment
- **THEN** the second request is rejected with `409 CONFLICT`

#### Scenario: Unknown parent
- **WHEN** a client creates an experiment for a project id that does not exist
- **THEN** the request is rejected with `404 NOT_FOUND`

### Requirement: Raw daily metrics
The system SHALL store, per variant and per day, only raw numbers: impressions, clicks, conversions,
spend in integer cents and revenue in integer cents. Writing the same variant and day again MUST
replace the previous numbers (upsert). Negative numbers and non-integers MUST be rejected.

#### Scenario: Upsert the same day
- **WHEN** a client writes metrics for variant `A` on `2026-12-01`, then writes different numbers for the same day
- **THEN** only one row exists for that day and it holds the second numbers

#### Scenario: Money as a float
- **WHEN** a client sends `spend_cents: 12.5`
- **THEN** the request is rejected with `400 INVALID_INPUT`

### Requirement: Computed report
The system SHALL return, per variant, the summed raw totals and the computed CTR, CPC, CR, CPA and
ROAS. Ratios MUST be computed from summed raw numbers (never by averaging daily ratios). A ratio whose
denominator is zero MUST be `null`. Computed values MUST NOT be stored.

#### Scenario: CPA from summed numbers
- **WHEN** variant `A` has day 1 (spend 1000 cents, 1 conversion) and day 2 (spend 3000 cents, 3 conversions)
- **THEN** the report shows `spend_cents: 4000`, `conversions: 4`, `cpa_cents: 1000`

#### Scenario: No conversions yet
- **WHEN** a variant has spend but zero conversions
- **THEN** its `cpa_cents` is `null` and the request succeeds
