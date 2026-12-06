import type { SoundRecord } from '../sound/soundTypes';
import { MAX_SOUND_SHOTS, type SoundShot } from '../services/soundSettings';
import { recordsForFiles } from '../soundLibrary/libraryRecords';
import type { LibraryDeskDeps } from './libraryDesk';
import type { LibraryFile } from '../soundLibrary/SoundLibrary';

let counter = 0;

/** A button's id is its own, so the same sound may be on the board twice with two levels. */
function newShotId(): string {
  return `shot-${Date.now().toString(36)}-${(counter++).toString(36)}`;
}

export function shotOf(record: SoundRecord): SoundShot {
  return { id: newShotId(), name: record.name, sound: record.id, levelDb: 0 };
}

/** The buttons the board has after `files` are dropped on it: one for each, after those it holds, as many as it has room for. */
export async function shotsWithFiles(deps: LibraryDeskDeps, held: readonly SoundShot[], files: readonly LibraryFile[]): Promise<SoundShot[]> {
  const records = await recordsForFiles(deps.records, deps.library, files);
  await deps.director.shelf.refresh();
  return [...held, ...records.map(shotOf)].slice(0, MAX_SOUND_SHOTS);
}
