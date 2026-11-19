/**
 * Where each child got to in each lesson, kept in memory only. Leaving a lesson and coming back
 * in the same visit (a tap on Home, or the Back button) carries on from the same activity; a
 * refreshed page or a new visit starts again. Nothing is written to the device or the server.
 */
const positions = new Map<string, number>();

const keyOf = (childId: string, lessonId: string) => `${childId}:${lessonId}`;

export const lessonProgress = {
  get(childId: string, lessonId: string): number {
    return positions.get(keyOf(childId, lessonId)) ?? 0;
  },
  set(childId: string, lessonId: string, index: number): void {
    positions.set(keyOf(childId, lessonId), index);
  },
  clear(childId: string, lessonId: string): void {
    positions.delete(keyOf(childId, lessonId));
  },
  /** For tests. */
  clearAll(): void {
    positions.clear();
  },
};
