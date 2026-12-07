## ADDED Requirements

### Requirement: Campaigns are created paused
The Campaign node SHALL create a campaign through the ads provider and the stored campaign status MUST
always be `PAUSED`, whatever the input says. Activating a campaign is a human decision and is not part
of this system.

#### Scenario: Campaign created
- **WHEN** a run reaches a Campaign node
- **THEN** a campaign row exists with status `PAUSED` and the provider campaign id

### Requirement: Budget cap enforced in code
The system SHALL refuse to create a campaign whose daily budget is above 100000 cents, even if the
graph was stored before the rule existed or the value comes from another source.

#### Scenario: Budget over the cap at run time
- **WHEN** a Campaign node with a daily budget of 200000 cents is executed
- **THEN** the node is `FAILED` with `BUDGET_CAP_EXCEEDED` and the provider is not called

### Requirement: Campaign metrics
After creating the campaign, the Campaign node SHALL read daily raw metrics from the ads provider and
its output MUST contain the campaign id, summed raw totals (impressions, clicks, conversions,
spend in cents) and the computed CPA in cents (`null` when conversions are zero). Fake metrics MUST be
deterministic for the same campaign so tests are stable.

#### Scenario: Output with CPA
- **WHEN** the provider returns totals spend 6000 cents and 3 conversions
- **THEN** the node output has `cpaCents: 2000`
