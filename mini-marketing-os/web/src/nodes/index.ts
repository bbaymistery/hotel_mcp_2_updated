import { AudienceNode } from './AudienceNode'
import { CampaignNode } from './CampaignNode'
import { ConditionNode } from './ConditionNode'
import { StartNode } from './StartNode'
import { VideoNode } from './VideoNode'

// Keep outside components: a new object on every render makes React Flow redraw every node.
export const nodeTypes = {
  start: StartNode,
  audience: AudienceNode,
  video: VideoNode,
  campaign: CampaignNode,
  condition: ConditionNode,
}
