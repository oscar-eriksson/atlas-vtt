import type { LightSource } from '../types/lightingTypes';
import { ambientOf } from './timesOfDay';
import { t } from '../i18n';

/** What of a placed light decides whether it shines. */
type Switched = Pick<LightSource, 'hidden' | 'activeBelowAmbient' | 'activeAboveAmbient'>;

/**
 * The ambient level (0–1) at or below which a light that follows the ambient light shines, or
 * undefined for a light that always does: one without a level, with one that is no number, or
 * with full daylight as its level (which the ambient light never exceeds).
 */
export function ambientGate(light: Switched): number | undefined {
  const level = light.activeBelowAmbient;
  return typeof level === 'number' && level < 1 ? Math.max(0, level) : undefined;
}

/**
 * The ambient level (0–1) at or above which a light that shines by day shines, or undefined for a
 * light that does not: one without a level, with one that is no number, or with none above 0.
 */
export function daylightGate(light: Switched): number | undefined {
  const level = light.activeAboveAmbient;
  return typeof level === 'number' && level > 0 ? Math.min(1, level) : undefined;
}

/** A light that follows the ambient light is out because the scene is too bright (or, by day, too dark) for it; the GM did not switch it off. */
export function sleeps(light: Switched, ambient: number): boolean {
  if (light.hidden) return false;
  const below = ambientGate(light);
  const above = daylightGate(light);
  return (below !== undefined && ambient > below) || (above !== undefined && ambient < above);
}

/** Whether a placed light shines under `ambient` light: switched on, and the scene dark enough for it. */
export function isLightOn(light: Switched, ambient: number): boolean {
  return !light.hidden && !sleeps(light, ambient);
}

export type LightSchedule = 'always' | 'day' | 'dusk' | 'night' | 'custom';

/** The ambient light from which a light set to shine by day shines: the scene is lit by day, not at dusk. */
export const DAY_LEVEL = 0.75;

/** The two levels a schedule sets on a placed light: `below` is its `activeBelowAmbient`, `above` its `activeAboveAmbient`. */
export interface ScheduleLevels {
  below: number | undefined;
  above: number | undefined;
}

/** When a placed light may be set to shine: always, by day, or from a time of day on. */
export const LIGHT_SCHEDULES: { value: LightSchedule; label: string; levels: ScheduleLevels }[] = [
  { value: 'always', label: t('light.schedule.always'), levels: { below: undefined, above: undefined } },
  { value: 'day', label: t('light.schedule.day'), levels: { below: undefined, above: DAY_LEVEL } },
  { value: 'dusk', label: t('light.schedule.dusk'), levels: { below: ambientOf('dusk'), above: undefined } },
  { value: 'night', label: t('light.schedule.night'), levels: { below: ambientOf('night'), above: undefined } },
];

/** The schedule a light is on; a level that is no time of day is named by its share of light. */
export function scheduleOf(light: Switched): { value: LightSchedule; label: string } {
  const below = ambientGate(light);
  const above = daylightGate(light);
  const stop = LIGHT_SCHEDULES.find(({ levels }) => levels.below === below && levels.above === above);
  if (stop) return { value: stop.value, label: stop.label };
  if (above !== undefined && below === undefined) return { value: 'custom', label: t('light.schedule.above', { percent: Math.round(above * 100) }) };
  return { value: 'custom', label: t('light.schedule.below', { percent: Math.round((below ?? 0) * 100) }) };
}
