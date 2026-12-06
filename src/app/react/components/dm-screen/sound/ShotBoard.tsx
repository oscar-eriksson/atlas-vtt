import React, { useEffect, useState } from 'react';
import type { App } from 'obsidian';
import { formatList, t } from '../../../../i18n';
import { SettingsService } from '../../../../services/SettingsService';
import type { SoundShot } from '../../../../services/soundSettings';
import { shotsWithFiles } from '../../../../soundDirector/shotBoard';
import type { SoundDirector } from '../../../../soundDirector/SoundDirector';
import { carriesSounds, readSoundDrag } from '../../../../soundLibrary/soundDrag';
import { SoundLibrary } from '../../../../soundLibrary/SoundLibrary';
import { SoundRecordStore } from '../../../../soundLibrary/SoundRecordStore';
import { soundRecordOf } from '../../../../soundLibrary/soundRecords';
import { showNotice } from '../../../../ui/notice';
import { runInBackground } from '../../../../utils/backgroundTask';
import { useStoredSounds } from './useSound';

function useShots(app: App): [readonly SoundShot[], (shots: readonly SoundShot[]) => void] {
  const settings = SettingsService.forApp(app);
  const [shots, setShots] = useState<readonly SoundShot[]>(() => settings?.get('sound').shots ?? []);
  useEffect(() => {
    const read = (): void => setShots((held) => {
      const next = settings?.get('sound').shots ?? [];
      return JSON.stringify(next) === JSON.stringify(held) ? held : next;
    });
    read();
    return settings?.onChange(read);
  }, [settings]);
  return [shots, (next) => settings?.set('sound', { shots: next })];
}

/**
 * The soundboard: buttons for sounds that play once over whatever sounds, for the whole table. Drop
 * sounds from the library on it; a click plays, a right-click takes the button away.
 */
export function ShotBoard({ app, director }: { app: App; director: SoundDirector }): React.JSX.Element {
  const [shots, saveShots] = useShots(app);
  const stored = useStoredSounds(app);
  const [dropTarget, setDropTarget] = useState(false);

  // What is on the board is made ready ahead of being pressed.
  useEffect(() => {
    const ids = new Set(shots.map((shot) => shot.sound));
    director.shelf.request(stored.filter((sound) => ids.has(sound.id)).map(soundRecordOf));
  }, [director, shots, stored]);

  const press = (shot: SoundShot): void => {
    const sound = stored.find((candidate) => candidate.id === shot.sound);
    if (!sound) {
      showNotice(t('audio.shots.missing', { name: shot.name }));
      return;
    }
    if (!director.desk.fireShot(soundRecordOf(sound), shot.levelDb)) showNotice(t('audio.shots.notReady', { name: shot.name }));
  };

  const drop = (event: React.DragEvent): void => {
    if (!carriesSounds(event.dataTransfer)) return;
    event.preventDefault();
    event.stopPropagation();
    setDropTarget(false);
    const drag = readSoundDrag(event.dataTransfer);
    if (!drag) return;
    const deps = { records: SoundRecordStore.forApp(app), library: SoundLibrary.forApp(app), director, notify: showNotice };
    runInBackground(shotsWithFiles(deps, shots, drag.files).then(saveShots), 'Adding to the soundboard', t('audio.couldNotAdd', { files: formatList(drag.files.map((file) => file.name)) }));
  };

  return (
    <section
      className="atlas-sound-shots"
      aria-label={t('audio.shots.title')}
      data-drop-target={dropTarget || undefined}
      onDragOver={(event) => {
        if (!carriesSounds(event.dataTransfer)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        setDropTarget(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(false);
      }}
      onDrop={drop}
    >
      <h2 className="atlas-sound-section">{t('audio.shots.title')}</h2>
      {shots.length === 0 ? (
        <p className="atlas-sound-shots__empty">{t('audio.shots.empty')}</p>
      ) : (
        <div className="atlas-sound-shots__grid">
          {shots.map((shot) => (
            <button
              key={shot.id}
              type="button"
              className="atlas-sound-shot"
              onClick={() => press(shot)}
              onContextMenu={(event) => {
                event.preventDefault();
                saveShots(shots.filter((other) => other.id !== shot.id));
              }}
            >
              {shot.name}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
