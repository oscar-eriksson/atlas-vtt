import { describe, expect, it } from 'vitest';
import { desiredSound } from '../../../src/app/sound/engine/desiredSound';
import type { SoundInfo } from '../../../src/app/sound/soundTypes';
import { addShot, stopAll } from '../../../src/app/soundDirector/liveEdits';
import { EMPTY_TABLE_SOUND, isPlaying, withoutFinished } from '../../../src/app/soundDirector/tableSound';
import { keysOfState, wireState } from '../../../src/app/online/gm/sound/soundWire';

const BANG: SoundInfo = { key: 'bang', frames: 48_000, gainDb: 0, loop: { startFrame: 0, endFrame: 48_000 } };

describe('a one-shot of the soundboard', () => {
  it('plays once, even for a sound with a loop, over the music and ambience, and is dropped after it ends', () => {
    const state = addShot(EMPTY_TABLE_SOUND, BANG, 0, 1000, 50);
    expect(state.shots).toHaveLength(1);
    expect(state.shots![0]!.sound.loop).toBeUndefined();
    expect(isPlaying(state, 1100)).toBe(true);
    expect(desiredSound(state, 1100).voices).toHaveLength(1);
    expect(withoutFinished(state, 1100)).toBe(state);
    expect(isPlaying(withoutFinished(state, 5000), 5000)).toBe(false);
    expect(withoutFinished(state, 5000).shots).toEqual([]);
  });

  it('plays twice at once when pressed twice, and goes to players among the layers', () => {
    const twice = addShot(addShot(EMPTY_TABLE_SOUND, BANG, 0, 1000, 50), BANG, -6, 1200, 50);
    expect(desiredSound(twice, 1300).voices).toHaveLength(2);
    expect(keysOfState(twice)).toEqual(['bang']);
    const wire = wireState(twice, (key) => ({ key }));
    expect(wire.layers.map((layer) => layer.gainDb)).toEqual([0, -6]);
    expect(wire.layers[0]!.sound.loop).toBeUndefined();
  });

  it('is cut by Stop all', () => {
    expect(stopAll(addShot(EMPTY_TABLE_SOUND, BANG, 0, 1000, 50), 1100, 1000).shots).toEqual([]);
  });
});

describe('a button with several sounds', () => {
  it('plays one by chance and never the same twice in a row while it has another', async () => {
    const { pickSound } = await import('../../../src/app/soundDirector/shotBoard');
    expect(pickSound(['a', 'b', 'c'], 'b', () => 0)).toBe('a');
    expect(pickSound(['a', 'b', 'c'], 'b', () => 0.99)).toBe('c');
    expect(pickSound(['a', 'b'], 'a', () => 0)).toBe('b');
    expect(pickSound(['a'], 'a')).toBe('a');
    expect(pickSound([], undefined)).toBeUndefined();
  });
});
