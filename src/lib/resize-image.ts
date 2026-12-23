/**
 * Downscales an image file client-side and returns a JPEG data URL.
 * Keeps offer photos small enough to ship in every market listing response
 * without the user having to think about file size or dimensions.
 */
export async function resizeImageToDataUrl(
  file: File,
  { maxDimension = 640, quality = 0.6 }: { maxDimension?: number; quality?: number } = {},
): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return canvas.toDataURL("image/jpeg", quality);
}
