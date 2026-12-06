import type { LightZone } from '../types/lightingTypes';
import type { Point } from '../types/visionTypes';
import type { WallSegment } from '../types/wallTypes';
import type { ActiveLight } from '../vision/lightSources';
import { blocksNothing, concerns } from './segments';
import type { UnitScale } from './lightingUnits';
import { worldToGameUnits } from './lightingUnits';

/** How far daylight reaches, in cells, through an opening one cell wide at full daylight; it grows with the square root of the width, up to `MAX_REACH`. */
const CELLS_PER_ROOT_CELL = 8;
/** What even the narrowest slit reaches at full daylight, in cells. */
const MIN_REACH = 1;
const MAX_REACH = 14;

/** The scene's ambient light (0–1) from which daylight comes in through a roof's openings. */
export const ROOF_DAYLIGHT_FROM = 0.2;

const DAYLIGHT = '#fff4d6';
/** How far the probe across a roof's edge reaches to either side, in cells: a wall that close to the edge closes it. */
const PROBE_CELLS = 0.35;
/** How far apart openings are looked for along the edge, in cells. */
const STEP_CELLS = 1 / 12;
/** A wide opening gets a light about every this many steps (two cells); an arrow slit is one step wide. */
const LIGHT_EVERY = 24;

export function roofDaylight(ambient: number): boolean {
  return ambient >= ROOF_DAYLIGHT_FROM;
}

export function isRoof(zone: LightZone): boolean {
  return zone.roof === true;
}

function crosses(a: Point, b: Point, wall: WallSegment): boolean {
  const { p1, p2 } = wall;
  const d = (p: Point, q: Point, r: Point): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return d(a, b, p1) * d(a, b, p2) < 0 && d(p1, p2, a) * d(p1, p2, b) < 0;
}

function inside(point: Point, polygon: readonly Point[]): boolean {
  let within = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}

/**
 * The daylight a roof lets in: a light for each opening in the roof's outline, that is each stretch
 * of the edge where no wall that stops light crosses it (a porthole, a gap, an open door). The light
 * stands just outside the opening and the walls shape what comes through, so the room is lit the way
 * a shaft of sun would light it. Nothing comes through while the scene's ambient light is below
 * `ROOF_DAYLIGHT_FROM`.
 */
export function roofLights(zones: readonly LightZone[], walls: readonly WallSegment[], ambient: number, scale: UnitScale): ActiveLight[] {
  if (!roofDaylight(ambient) || !zones.some(isRoof)) return [];
  if (last && last.zones === zones && last.walls === walls && last.ambient === ambient && last.cell === scale.cellSize && last.unit === scale.unitDistance) return last.lights;
  const lights = tracedOpenings(zones, walls, ambient, scale);
  last = { zones, walls, ambient, cell: scale.cellSize, unit: scale.unitDistance, lights };
  return lights;
}

// The same openings while the zones and walls stay: tracing them takes some thousand wall checks.
let last: { zones: readonly LightZone[]; walls: readonly WallSegment[]; ambient: number; cell: number; unit: number; lights: ActiveLight[] } | null = null;

function tracedOpenings(zones: readonly LightZone[], walls: readonly WallSegment[], ambient: number, scale: UnitScale): ActiveLight[] {
  const blocking = walls.filter((wall) => !blocksNothing(wall) && concerns(wall, 'light'));
  const lights: ActiveLight[] = [];
  const step = scale.cellSize * STEP_CELLS;
  const probe = scale.cellSize * PROBE_CELLS;
  for (const zone of zones) {
    if (!isRoof(zone)) continue;
    const { polygon } = zone;
    let index = 0;
    polygon.forEach((from, i) => {
      const to = polygon[(i + 1) % polygon.length]!;
      const length = Math.hypot(to.x - from.x, to.y - from.y);
      const ux = (to.x - from.x) / (length || 1);
      const uy = (to.y - from.y) / (length || 1);
      let nx = uy;
      let ny = -ux;
      const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
      if (inside({ x: middle.x + nx * probe, y: middle.y + ny * probe }, polygon)) { nx = -nx; ny = -ny; }
      let run: number[] = [];
      const flush = (): void => {
        if (run.length > 0) {
          const count = Math.ceil(run.length / LIGHT_EVERY);
          const first = run[0]!;
          const span = run[run.length - 1]! - first;
          for (let k = 0; k < count; k++) {
            const at = first + (span * (k + 0.5)) / count;
            lights.push(daylight(`roof:${zone.id}:${index++}`, from.x + ux * at + nx * probe, from.y + uy * at + ny * probe, reachOf(run.length / count, ambient, scale), ambient));
          }
        }
        run = [];
      };
      for (let d = step / 2; d < length; d += step) {
        const x = from.x + ux * d;
        const y = from.y + uy * d;
        const outer = { x: x + nx * probe, y: y + ny * probe };
        const inner = { x: x - nx * probe, y: y - ny * probe };
        if (blocking.some((wall) => crosses(inner, outer, wall))) flush();
        else run.push(d);
      }
      flush();
    });
  }
  return lights;
}

/** How far in game units the daylight through an opening of `steps` probe steps reaches: further the brighter the day and the wider the opening. */
function reachOf(steps: number, ambient: number, scale: UnitScale): number {
  const width = steps * STEP_CELLS;
  const cells = Math.min(MAX_REACH, MIN_REACH + CELLS_PER_ROOT_CELL * Math.sqrt(width)) * ambient;
  return worldToGameUnits(cells * scale.cellSize, scale);
}

function daylight(key: string, x: number, y: number, reach: number, ambient: number): ActiveLight {
  return { key, x, y, emission: { bright: reach * 0.4, dim: reach, color: DAYLIGHT, intensity: ambient, animation: 'none' } };
}
