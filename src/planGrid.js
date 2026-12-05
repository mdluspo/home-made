// Rendering and editing share one world-space grid, including after pan/zoom.
export const PLAN_GRID_STEP=10;
export const PLAN_GRID_MAJOR_STEP=PLAN_GRID_STEP*5;
export const snapPlanCoordinate=value=>Math.round(value/PLAN_GRID_STEP)*PLAN_GRID_STEP;
export const snapPlanPoint=point=>({x:snapPlanCoordinate(point.x),y:snapPlanCoordinate(point.y)});

