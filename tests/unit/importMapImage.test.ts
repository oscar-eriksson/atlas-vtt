import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { App, TFile } from 'obsidian';
import type { AssetService } from '../../src/app/services/AssetService';
import { AssetRegistrationUncertainError } from '../../src/app/services/assetRegistrationRecovery';
import { importMapImage } from '../../src/app/mapFromImage/importMapImage';
import { createInMemoryApp } from '../mocks/inMemoryVault';

const optimizeUpload = vi.fn();
const tryThumbnailForImage = vi.fn();
const namedGridOfUpload = vi.fn();

vi.mock('../../src/app/packages/components/asset-manager/token-creator/tokenImages', () => ({
  optimizeUpload: (...args: unknown[]) => optimizeUpload(...args),
}));
vi.mock('../../src/app/services/namedGridOfUpload', () => ({
  namedGridOfUpload: (...args: unknown[]) => namedGridOfUpload(...args),
}));
vi.mock('../../src/app/services/AssetThumbnailService', () => ({
  AssetThumbnailService: { getInstance: () => ({ tryThumbnailForImage: (...args: unknown[]) => tryThumbnailForImage(...args) }) },
}));

const source = { name: 'axeholm.png', extension: 'png', basename: 'axeholm' } as TFile;
let app: App;
/** The files the import left in Atlas' shared assets. */
const stored = (): string[] => app.vault.getFiles().map((file) => file.path);
const options = { name: 'Axeholm', collectionId: 'default' };

let addAsset: ReturnType<typeof vi.fn>;
const assets = (): AssetService => ({ addAssets: async (all: unknown[]) => [await addAsset(all[0])] } as unknown as AssetService);

beforeEach(() => {
  vi.clearAllMocks();
  app = createInMemoryApp().app;
  app.vault.readBinary = vi.fn(async () => new ArrayBuffer(8));
  // jsdom's Blob has no arrayBuffer(), which the converter's result is read with.
  optimizeUpload.mockResolvedValue({ image: { arrayBuffer: async () => new ArrayBuffer(4) }, thumbnail: new Blob(['thumb']) });
  tryThumbnailForImage.mockResolvedValue('atlas-vtt/assets/thumbnails/Axeholm.webp');
  addAsset = vi.fn(async (asset) => ({ ...asset, id: 'map-1' }));
  namedGridOfUpload.mockResolvedValue(null);
});

describe('importMapImage', () => {
  it('keeps the grid the original file name states, read from the source file', async () => {
    namedGridOfUpload.mockResolvedValue({ cellSize: 140 });
    await importMapImage(app, assets(), source, options);
    expect(namedGridOfUpload).toHaveBeenCalledWith(expect.objectContaining({ name: 'axeholm.png' }), expect.anything());
    expect(addAsset).toHaveBeenCalledWith(expect.objectContaining({ namedGrid: { cellSize: 140 } }));
  });

  it('converts the image as a map and registers it in the collection with its thumbnail', async () => {
    const map = await importMapImage(app, assets(), source, options);
    expect(optimizeUpload).toHaveBeenCalledWith(expect.any(File), 'map', expect.objectContaining({ thumbnail: true }));
    expect(addAsset).toHaveBeenCalledWith({
      type: 'map', name: 'Axeholm', mapFilePath: expect.stringMatching(/\/Axeholm_\w+\.webp$/), collection: 'default', tags: [],
      thumbnailPath: 'atlas-vtt/assets/thumbnails/Axeholm.webp',
    });
    expect(map).toMatchObject({ id: 'map-1' });
    expect(stored()).toHaveLength(1);
  });

  it('hands the converter the image with its type, so an SVG is rasterised', async () => {
    await importMapImage(app, assets(), { ...source, name: 'map.svg', extension: 'SVG' } as TFile, options);
    const file = optimizeUpload.mock.calls[0]![0] as File;
    expect(file.type).toBe('image/svg+xml');
    expect(file.name).toBe('map.svg');
  });

  it('registers a map without a thumbnail when none could be made', async () => {
    tryThumbnailForImage.mockResolvedValue(undefined);
    await importMapImage(app, assets(), source, options);
    expect(addAsset.mock.calls[0]![0]).not.toHaveProperty('thumbnailPath');
  });

  it('leaves no files behind when the map cannot be registered', async () => {
    addAsset.mockRejectedValue(new Error('disk full'));
    await expect(importMapImage(app, assets(), source, options)).rejects.toThrow('disk full');
    expect(stored()).toEqual([]);
  });

  it('keeps the files when it cannot tell whether the registration committed', async () => {
    addAsset.mockRejectedValue(new AssetRegistrationUncertainError());
    await expect(importMapImage(app, assets(), source, options)).rejects.toBeInstanceOf(AssetRegistrationUncertainError);
    expect(stored()).toHaveLength(1);
  });

  it('writes nothing when the image cannot be converted', async () => {
    optimizeUpload.mockRejectedValue(new Error('not an image'));
    await expect(importMapImage(app, assets(), source, options)).rejects.toThrow('not an image');
    expect(stored()).toEqual([]);
  });
});
