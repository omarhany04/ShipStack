import type { UploadedImage } from '@/generator/site/types';
import { MAX_IMAGES, MAX_IMAGES_LENGTH } from './image-limits';

const MAX_IMAGE_LENGTH = Math.floor(MAX_IMAGES_LENGTH / MAX_IMAGES);
const SIZES = [1800, 1500, 1200, 900, 600];
const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export interface ImageAttachment extends UploadedImage {
  name: string;
}

/** Shrinks a picture in the browser until it fits the request limit. */
export async function readImage(file: File): Promise<ImageAttachment> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) {
    throw new Error(`${file.name} is not a picture this browser can open.`);
  }

  // Logos often have a transparent background, which JPEG cannot keep.
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  const canvas = document.createElement('canvas');
  try {
    for (const size of SIZES) {
      const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL(type, 0.82);
      if (dataUrl.length <= MAX_IMAGE_LENGTH) {
        // Browsers without a WebP encoder return PNG instead.
        const extension = EXTENSIONS[dataUrl.slice(5, dataUrl.indexOf(';'))] ?? 'jpg';
        const id = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
        return { name: file.name, path: `public/images/upload-${id}.${extension}`, dataUrl };
      }
    }
  } finally {
    bitmap.close();
  }
  throw new Error(`${file.name} is too large.`);
}
