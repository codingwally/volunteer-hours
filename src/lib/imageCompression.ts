export interface CompressedPhotoResult {
  blob: Blob;
  filename: string;
  contentType: string;
  originalBytes: number;
  compressedBytes: number;
  previewDataUrl: string;
}

/**
 * Compresses an uploaded mobile camera/gallery photo client-side to a clean JPEG
 * with a maximum dimension of 1280px before uploading to Supabase Storage.
 */
export async function compressImageToJpeg(
  file: File,
  maxDimension = 1280,
  quality = 0.82,
): Promise<CompressedPhotoResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode the selected image.'));
    image.src = dataUrl;
  });

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas image compression is unavailable in this browser.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let currentQuality = quality;
  let blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (output) => (output ? resolve(output) : reject(new Error('Failed to compress photo to JPEG.'))),
      'image/jpeg',
      currentQuality,
    );
  });

  // Ensure compressed JPEG stays comfortably under 900 KB for fast mobile uploads & D1 storage
  while (blob.size > 900_000 && currentQuality > 0.45) {
    currentQuality = Math.max(0.45, currentQuality - 0.12);
    blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (output) => (output ? resolve(output) : reject(new Error('Failed to compress photo to JPEG.'))),
        'image/jpeg',
        currentQuality,
      );
    });
  }

  const previewDataUrl = canvas.toDataURL('image/jpeg', 0.72);
  const safeStem = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'proof';

  return {
    blob,
    filename: `${safeStem}.jpg`,
    contentType: 'image/jpeg',
    originalBytes: file.size,
    compressedBytes: blob.size,
    previewDataUrl,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
