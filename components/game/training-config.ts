export type TrainingDifficulty = "easy" | "normal" | "hard";
export type TrainingLoadout = {
  bullet: number; tracking: number; splash: number; shield: boolean; bombs: number; health: number;
};
export type TrainingSettings = {
  stage: number; difficulty: TrainingDifficulty; loadout: TrainingLoadout;
};
export const TRAINING_DIFFICULTIES = [
  { id: "easy", label: "쉬움", multiplier: 1 },
  { id: "normal", label: "보통", multiplier: 1.5 },
  { id: "hard", label: "어려움", multiplier: 2 },
] as const;
export const TRAINING_PRESETS = {
  basic: { bullet: 1, tracking: 0, splash: 0, shield: false, bombs: 3, health: 5 },
  intermediate: { bullet: 4, tracking: 3, splash: 3, shield: true, bombs: 4, health: 5 },
  max: { bullet: 8, tracking: 6, splash: 6, shield: true, bombs: 5, health: 5 },
} satisfies Record<string, TrainingLoadout>;
export function formatTrainingTime(ms: number) {
  const centiseconds = Math.floor(Math.max(0, ms) / 10);
  const minutes = Math.floor(centiseconds / 6000);
  const seconds = Math.floor(centiseconds / 100) % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(centiseconds % 100).padStart(2, "0")}`;
}
