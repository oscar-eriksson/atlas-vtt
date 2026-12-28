import type { App, TFile } from 'obsidian';
import { optimizeUpload } from '../packages/components/asset-manager/token-creator/tokenImages';
import { ArtBatch } from '../services/storedArt';
import { AssetThumbnailService } from '../services/AssetThumbnailService';
import { namedGridOfUpload } from '../services/namedGridOfUpload';
import type { AssetService, MapAsset, NewAsset } from '../services/AssetService';

export interface MapImageOptions {
  name: string;
  collectionId: string;
  tags?: string[];
  signal?: AbortSignal;
}

const IMAGE_TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp',
};

/**
 * Imports an image of the vault as a map of the asset library, the way the map
 * creator does: converted off the main thread, written to Atlas' shared assets,
 * given a thumbnail and registered in the collection. The original file is left
 * as it is, and nothing stays behind if the image cannot be registered.
 */
export async function importMapImage(app: App, assetService: AssetService, source: TFile, options: MapImageOptions): Promise<MapAsset> {
  const file = new File([await app.vault.readBinary(source)], source.name, { type: IMAGE_TYPES[source.extension.toLowerCase()] ?? '' });
  const { image, thumbnail } = await optimizeUpload(file, 'map', { signal: options.signal, thumbnail: true });

  // The batch takes the written files back unless the save registers them, or may have.
  const batch = new ArtBatch<NewAsset>(app, AssetThumbnailService.getInstance(app, assetService));
  try {
    const { imagePath, thumbnailPath } = await batch.write({ name: options.name, bytes: await image.arrayBuffer(), thumbnail });
    const namedGrid = await namedGridOfUpload(file, image);
    batch.add({
      type: 'map',
      name: options.name,
      mapFilePath: imagePath,
      collection: options.collectionId,
      tags: options.tags ?? [],
      ...(thumbnailPath && { thumbnailPath }),
      ...(namedGrid && { namedGrid }),
    });
  } catch (error) {
    await batch.discard();
    throw error;
  }
  const [asset] = await batch.register((assets) => assetService.addAssets([...assets]));
  if (asset?.type !== 'map') throw new Error('The asset library did not return the map it was given.');
  return asset;
}
