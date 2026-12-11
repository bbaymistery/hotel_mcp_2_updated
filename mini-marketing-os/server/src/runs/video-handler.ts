import type { NodeHandler } from './handlers.js';

/**
 * Stub until ticket 010: the Video node fails with NOT_IMPLEMENTED.
 * 010 replaces it (insert video_jobs QUEUED, commit, startJob, return WAITING; resume via webhook).
 */
export const videoHandler: NodeHandler = async () => ({ status: 'FAILED', errorCode: 'NOT_IMPLEMENTED' });
