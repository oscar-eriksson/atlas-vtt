import { describe, expect, it } from 'vitest';
import type { LightZone } from '../../types/lightingTypes';
import type { WallSegment } from '../../types/wallTypes';
import { roofLights } from '../roofLights';

const scale = { unitDistance: 5, cellSize: 70 };
const zone: LightZone = { id: 'z', kind: 'light-zone', ambient: 0.05, roof: 6, polygon: [{ x: 0, y: 0 }, { x: 700, y: 0 }, { x: 700, y: 700 }, { x: 0, y: 700 }] };

function wall(id: string, x1: number, y1: number, x2: number, y2: number): WallSegment {
  return { id, kind: 'wall', type: 'solid', p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } };
}

const closed = [wall('n', 0, 0, 700, 0), wall('e', 700, 0, 700, 700), wall('s', 0, 700, 700, 700), wall('w', 0, 0, 0, 700)];

describe('a roof', () => {
  it('lets no daylight through walls that close it', () => {
    expect(roofLights([zone], closed, 1, scale)).toEqual([]);
  });

  it('lets a light in through a gap, outside it, and through nothing else', () => {
    const walls = [wall('a', 0, 0, 300, 0), wall('b', 400, 0, 700, 0), ...closed.slice(1)];
    const lights = roofLights([zone], walls, 1, scale);
    expect(lights).toHaveLength(1);
    expect(lights[0]!.x).toBeGreaterThan(300);
    expect(lights[0]!.x).toBeLessThan(400);
    expect(lights[0]!.y).toBeLessThan(0);
  });

  it('lets a light in through an open door and none through a closed one', () => {
    const door = (isClosed: boolean): WallSegment => ({ ...wall('d', 300, 0, 400, 0), type: 'door', closed: isClosed });
    const around = [wall('a', 0, 0, 300, 0), wall('b', 400, 0, 700, 0), ...closed.slice(1)];
    expect(roofLights([zone], [...around, door(true)], 1, scale)).toHaveLength(0);
    expect(roofLights([zone], [...around, door(false)], 1, scale)).toHaveLength(1);
  });

  it('lets none in at night, and is no roof without a reach', () => {
    const open: WallSegment[] = [];
    expect(roofLights([zone], open, 0.1, scale)).toEqual([]);
    expect(roofLights([{ ...zone, roof: 0 }], open, 1, scale)).toEqual([]);
  });
});
