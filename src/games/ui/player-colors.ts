const PLAYER_COLORS = [
  "#FF6B6B", "#4ECDC4", "#45B7D1", "#F9CA24", "#6C5CE7",
  "#A29BFE", "#FD79A8", "#00B894", "#E17055", "#0984E3",
] as const;

export function getPlayerColor(index: number): string {
  return PLAYER_COLORS[index % PLAYER_COLORS.length];
}

export function getPlayerInitial(name: string): string {
  return name.charAt(0).toUpperCase();
}
