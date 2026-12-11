/**
 * Shrinks a picked photo in the browser until its data URL fits `maxLength`,
 * trying each [longest side, quality] in turn. Re-drawing it also drops
 * everything that isn't pixels (location and camera data). WebP where the
 * browser can write it, JPEG otherwise.
 */
export async function shrinkPhoto(file: File, attempts: Array<[maxSide: number, quality: number]>, maxLength: number): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("not an image");
  if (file.size > 30 * 1024 * 1024) throw new Error("too large");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const width = img.naturalWidth || 1000;
    const height = img.naturalHeight || 1000;
    for (const [maxSide, quality] of attempts) {
      const scale = Math.min(1, maxSide / Math.max(width, height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let data = canvas.toDataURL("image/webp", quality);
      if (!data.startsWith("data:image/webp")) data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= maxLength) return data;
    }
    throw new Error("too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}
