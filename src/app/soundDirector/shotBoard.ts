import type { SoundRecord } from '../sound/soundTypes';
import { MAX_SHOT_SOUNDS, MAX_SOUND_SHOTS, type SoundShot } from '../services/soundSettings';
import { recordsForFiles } from '../soundLibrary/libraryRecords';
import type { LibraryDeskDeps } from './libraryDesk';
import type { LibraryFile } from '../soundLibrary/SoundLibrary';

let counter = 0;

/** A button's id is its own, so the same sound may be on the board twice with two levels. */
function newShotId(): string {
  return `shot-${Date.now().toString(36)}-${(counter++).toString(36)}`;
}

export function shotOf(record: SoundRecord): SoundShot {
  return { id: newShotId(), name: record.name, sounds: [record.id], levelDb: 0 };
}

/**
 * The buttons the board has after `files` are dropped on it: onto the button `onto`, they join its
 * sounds; on the board itself, each is a button of its own after those it holds.
 */
export async function shotsWithFiles(deps: LibraryDeskDeps, held: readonly SoundShot[], files: readonly LibraryFile[], onto?: string): Promise<SoundShot[]> {
  const records = await recordsForFiles(deps.records, deps.library, files);
  await deps.director.shelf.refresh();
  if (onto === undefined) return [...held, ...records.map(shotOf)].slice(0, MAX_SOUND_SHOTS);
  return held.map((shot) => (shot.id === onto ? { ...shot, sounds: [...new Set([...shot.sounds, ...records.map((record) => record.id)])].slice(0, MAX_SHOT_SOUNDS) } : shot));
}

/** One of a button's sounds by chance, never the one that played last while there is another. */
export function pickSound(sounds: readonly string[], last: string | undefined, random: () => number = Math.random): string | undefined {
  const others = sounds.length > 1 ? sounds.filter((sound) => sound !== last) : sounds;
  return others[Math.min(others.length - 1, Math.floor(random() * others.length))];
}
