import { describe, expect, it } from 'vitest';
import { DAY_LEVEL, LIGHT_SCHEDULES, ambientGate, daylightGate, isLightOn, scheduleOf, sleeps } from '../lightActivity';

describe('a light that follows the ambient light', () => {
  it('is on at or below its level, and off while the scene is brighter', () => {
    const lamp = { activeBelowAmbient: 0.5 };
    expect(isLightOn(lamp, 1)).toBe(false);
    expect(isLightOn(lamp, 0.51)).toBe(false);
    // At dusk itself a lamp set to dusk burns.
    expect(isLightOn(lamp, 0.5)).toBe(true);
    expect(isLightOn(lamp, 0)).toBe(true);
    expect(sleeps(lamp, 1)).toBe(true);
    expect(sleeps(lamp, 0.5)).toBe(false);
  });

  it('is always on without a level, and never while it is switched off', () => {
    expect(isLightOn({}, 1)).toBe(true);
    expect(sleeps({}, 1)).toBe(false);
    expect(isLightOn({ hidden: true }, 0)).toBe(false);
    expect(isLightOn({ hidden: true, activeBelowAmbient: 0.5 }, 0)).toBe(false);
    // Switched off is not asleep: the GM put it out.
    expect(sleeps({ hidden: true, activeBelowAmbient: 0.5 }, 1)).toBe(false);
  });

  it('reads a level of full daylight, or one that is no level, as always on', () => {
    expect(ambientGate({ activeBelowAmbient: 1 })).toBeUndefined();
    expect(ambientGate({ activeBelowAmbient: -0.2 })).toBe(0);
    expect(ambientGate({ activeBelowAmbient: Number.NaN })).toBeUndefined();
    expect(ambientGate({ activeBelowAmbient: 'dusk' as never })).toBeUndefined();
    expect(isLightOn({ activeBelowAmbient: 1 }, 1)).toBe(true);
  });

  it('offers the times of day a lamp comes on at, and names any other level', () => {
    expect(LIGHT_SCHEDULES.map(({ label, levels }) => [label, levels.below, levels.above])).toEqual([['Always', undefined, undefined], ['By day', undefined, DAY_LEVEL], ['From dusk', 0.5, undefined], ['At night', 0.15, undefined]]);
    expect(scheduleOf({})).toEqual({ value: 'always', label: 'Always' });
    expect(scheduleOf({ activeBelowAmbient: 0.5 })).toEqual({ value: 'dusk', label: 'From dusk' });
    expect(scheduleOf({ activeBelowAmbient: 0.15 })).toEqual({ value: 'night', label: 'At night' });
    expect(scheduleOf({ activeBelowAmbient: 0.3 })).toEqual({ value: 'custom', label: 'Below 30 % light' });
  });
});

describe('a light that shines by day', () => {
  const sunbeam = { activeAboveAmbient: DAY_LEVEL };

  it('is on at or above its level, and asleep while the scene is darker', () => {
    expect(isLightOn(sunbeam, 1)).toBe(true);
    expect(isLightOn(sunbeam, DAY_LEVEL)).toBe(true);
    expect(isLightOn(sunbeam, 0.5)).toBe(false);
    expect(isLightOn(sunbeam, 0)).toBe(false);
    expect(sleeps(sunbeam, 0.5)).toBe(true);
    expect(sleeps(sunbeam, 1)).toBe(false);
  });

  it('is never on while it is switched off, and that is not asleep', () => {
    expect(isLightOn({ ...sunbeam, hidden: true }, 1)).toBe(false);
    expect(sleeps({ ...sunbeam, hidden: true }, 0)).toBe(false);
  });

  it('reads no level, a level of 0 or one that is no number as always on', () => {
    expect(daylightGate({})).toBeUndefined();
    expect(daylightGate({ activeAboveAmbient: 0 })).toBeUndefined();
    expect(daylightGate({ activeAboveAmbient: Number.NaN })).toBeUndefined();
    expect(daylightGate({ activeAboveAmbient: 'day' as never })).toBeUndefined();
    expect(daylightGate({ activeAboveAmbient: 3 })).toBe(1);
    expect(isLightOn({ activeAboveAmbient: 0 }, 0)).toBe(true);
  });

  it('is named By day, and any other level by its share of light', () => {
    expect(scheduleOf(sunbeam)).toEqual({ value: 'day', label: 'By day' });
    expect(scheduleOf({ activeAboveAmbient: 0.4 })).toEqual({ value: 'custom', label: 'Above 40 % light' });
  });
});
