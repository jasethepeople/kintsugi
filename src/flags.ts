import state from "./state.json";
export type DefectId = keyof typeof state;
export const defects: Record<DefectId, boolean> = state;
export const allDefectIds = Object.keys(state) as DefectId[];
