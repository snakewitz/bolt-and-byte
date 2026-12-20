/** Game clock helpers. Game time is "minutes since day 1, 00:00". */
export const MINUTES_PER_DAY = 1440;
export const OPEN_MINUTE = 9 * 60;
export const CLOSE_MINUTE = 18 * 60;

export function dayNumber(m: number): number {
  return Math.floor(m / MINUTES_PER_DAY) + 1;
}

export function minuteOfDay(m: number): number {
  return ((m % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function formatClock(m: number): string {
  const d = Math.floor(minuteOfDay(m));
  const hh = String(Math.floor(d / 60)).padStart(2, '0');
  const mm = String(d % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function isShopOpen(m: number): boolean {
  const d = minuteOfDay(m);
  return d >= OPEN_MINUTE && d < CLOSE_MINUTE;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 0 = night, 1 = full daylight. Dawn 05:30-07:30, dusk 18:30-20:30. */
export function daylight(m: number): number {
  const d = minuteOfDay(m);
  return smoothstep(330, 450, d) * (1 - smoothstep(1110, 1230, d));
}
