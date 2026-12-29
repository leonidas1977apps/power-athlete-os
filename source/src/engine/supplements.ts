import type { DayMode, SupplementBlock, Supplements } from '../types';

export function supplementCards(matrix: Supplements, mode: DayMode, trainingDay: boolean, highSweat: boolean): SupplementBlock[] {
  return matrix.blocks
    .filter((b) => !b.trainingOnly || trainingDay)
    .map((b) => ({ ...b, items: b.items.filter((i) => i.enabled !== false && (i.modes.includes(mode) || (highSweat && i.highSweat))) }))
    .filter((b) => b.items.length);
}
