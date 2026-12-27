import { supabase } from './supabase';

const BUCKET = 'menu-images';
const MAX_DIMENSION = 800;
const TARGET_QUALITY = 0.78;
const MAX_INPUT_BYTES = 12 * 1024 * 1024; // 12 MB raw camera photo allowed before compression
const MAX_OUTPUT_BYTES = 980 * 1024; // stay safely under Supabase 1 MB bucket cap

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/jpg']);

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image file. Please select a valid JPG, PNG, or WebP photo.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Image compression failed.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

/**
 * Compresses any phone/desktop dish photo down to ~800px WebP/JPEG (~60–150 KB)
 * and uploads it into the restaurant's isolated folder inside `menu-images`.
 */
export async function compressAndUploadMenuImage(
  restaurantId: string,
  file: File
): Promise<{ publicUrl: string; sizeKb: number }> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Only JPG, PNG, or WebP images are allowed.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Please choose a photo smaller than 12 MB.');
  }

  const img = await loadImage(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas image processing is not available in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  // Try WebP first for smallest size; fallback to JPEG
  let mime = 'image/webp';
  let ext = 'webp';
  let blob = await canvasToBlob(canvas, mime, TARGET_QUALITY);

  if (blob.type !== 'image/webp') {
    mime = 'image/jpeg';
    ext = 'jpg';
    blob = await canvasToBlob(canvas, mime, TARGET_QUALITY);
  }

  // Extra gentle quality pass if still over 980 KB
  if (blob.size > MAX_OUTPUT_BYTES) {
    blob = await canvasToBlob(canvas, 'image/jpeg', 0.62);
    mime = 'image/jpeg';
    ext = 'jpg';
  }

  if (blob.size > 1048576) {
    throw new Error('Image is still too large after compression. Please try a smaller photo.');
  }

  const rand = Math.random().toString(36).slice(2, 8);
  const filePath = `${restaurantId}/${Date.now()}-${rand}.${ext}`;

  const { error: uploadErr } = await supabase.storage.from(BUCKET).upload(filePath, blob, {
    contentType: mime,
    cacheControl: '31536000',
    upsert: false,
  });

  if (uploadErr) {
    throw new Error(uploadErr.message);
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
  return {
    publicUrl: data.publicUrl,
    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
  };
}
