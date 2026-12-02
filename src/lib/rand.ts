export const rand = (min: number, max: number) => min + Math.random() * (max - min);
export const chance = (p: number) => Math.random() < p;
export const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

/** Picks a different item than `prev` when the array allows it. */
export const pickOther = <T,>(arr: readonly T[], prev: T): T => {
  if (arr.length < 2) return arr[0];
  let next = pick(arr);
  while (next === prev) next = pick(arr);
  return next;
};
