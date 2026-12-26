// Presentation-only gesture policy. Server remains authoritative.
export const ARENA_HOLD_DELAY=180,ARENA_TAP_PULSE=105;
export const aimDragExceeded=(x,y)=>Math.hypot(x,y)>9;
export const arenaLookYaw=(yaw,screenDx)=>yaw+(Number.isFinite(screenDx)?screenDx:0)*.009;
