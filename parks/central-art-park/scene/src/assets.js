import { Texture, TextureLoader } from 'three';

// The website serves ordinary local assets. The portable HTML supplies
// the same bytes as data URLs so it needs neither a server nor a network.
export const assetUrl = key => globalThis.centralParkAssets?.[key] ?? 'assets/' + key;

const images = new TextureLoader();
const options = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };

export async function loadTexture(key) {
  const url = assetUrl(key);
  if (typeof createImageBitmap !== 'function') return images.loadAsync(url);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load ' + key + ' (' + response.status + ')');
  const blob = await response.blob();
  let bitmap;
  try {
    // WebGL ignores pixel-store flipY for bitmaps, so flip at decode time.
    bitmap = await createImageBitmap(blob, options);
  } catch {
    // Browsers with limited WebP bitmap support can still use an image
    // element. Reuse the same bytes instead of downloading the file twice.
    const local = URL.createObjectURL(blob);
    try {
      return await images.loadAsync(local);
    } finally {
      URL.revokeObjectURL(local);
    }
  }
  const texture = new Texture(bitmap);
  texture.needsUpdate = true;
  return texture;
}
