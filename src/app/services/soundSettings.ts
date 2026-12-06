/** The GM's levels and how sound follows the table; kept in the plugin's data beside the dice volume. */
export interface SoundSettings {
  musicDb: number;
  ambienceDb: number;
  masterDb: number;
  /** The fade of a mood made now, and of a layer added or taken away by hand. */
  fadeSeconds: number;
  /** How long tracks of a list overlap, 0 being the gapless join. */
  crossfadeSeconds: number;
  /** Whether a presented scene's mood and a fight's mood play by themselves. */
  followScenes: boolean;
  /** The soundboard's one-shot buttons, in the order they show. */
  shots: readonly SoundShot[];
}

/** A button of the soundboard: sounds (records' ids) of which one, chosen at random, plays once over everything else. */
export interface SoundShot {
  id: string;
  name: string;
  sounds: readonly string[];
  levelDb: number;
}

/** How many variants one button holds. */
export const MAX_SHOT_SOUNDS = 24;

export const MAX_SOUND_SHOTS = 48;

export const DEFAULT_SOUND_SETTINGS: SoundSettings = { musicDb: 0, ambienceDb: -6, masterDb: 0, fadeSeconds: 4, crossfadeSeconds: 4, followScenes: true, shots: [] };

/** Every fader's range: this device's levels and the mix's own (music and layers), which moods store and a Stream Deck moves. */
export const CHANNEL_DB_RANGE = { min: -60, max: 6 } as const;
export const MAX_FADE_SECONDS = 30;
export const MAX_CROSSFADE_SECONDS = 12;

function readDb(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(CHANNEL_DB_RANGE.max, Math.max(CHANNEL_DB_RANGE.min, value)) : fallback;
}

/** The stored settings, which a hand or a sync tool may have changed: what cannot be read is the default. */
function readShots(value: unknown): SoundShot[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const shots: SoundShot[] = [];
  for (const entry of value as unknown[]) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { id, name, sound, sounds, levelDb } = entry as Record<string, unknown>;
    if (typeof id !== 'string' || id === '' || seen.has(id) || typeof name !== 'string') continue;
    // A button made before a button held several sounds names one.
    const named = (Array.isArray(sounds) ? sounds : [sound]).filter((one): one is string => typeof one === 'string' && one !== '');
    const held = [...new Set(named)].slice(0, MAX_SHOT_SOUNDS);
    if (held.length === 0) continue;
    seen.add(id);
    shots.push({ id, name, sounds: held, levelDb: readDb(levelDb, 0) });
    if (shots.length === MAX_SOUND_SHOTS) break;
  }
  return shots;
}

export function readSoundSettings(value: unknown): SoundSettings {
  const stored: Record<string, unknown> = typeof value === 'object' && value !== null ? { ...value } : {};
  const { fadeSeconds, crossfadeSeconds, followScenes } = stored;
  return {
    musicDb: readDb(stored.musicDb, DEFAULT_SOUND_SETTINGS.musicDb),
    ambienceDb: readDb(stored.ambienceDb, DEFAULT_SOUND_SETTINGS.ambienceDb),
    masterDb: readDb(stored.masterDb, DEFAULT_SOUND_SETTINGS.masterDb),
    fadeSeconds: typeof fadeSeconds === 'number' && Number.isFinite(fadeSeconds) ? Math.min(MAX_FADE_SECONDS, Math.max(0, fadeSeconds)) : DEFAULT_SOUND_SETTINGS.fadeSeconds,
    crossfadeSeconds: typeof crossfadeSeconds === 'number' && Number.isFinite(crossfadeSeconds) ? Math.min(MAX_CROSSFADE_SECONDS, Math.max(0, crossfadeSeconds)) : DEFAULT_SOUND_SETTINGS.crossfadeSeconds,
    followScenes: followScenes !== false,
    shots: readShots(stored.shots),
  };
}
