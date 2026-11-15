/**
 * Achica una imagen en el cliente (canvas) antes de subirla: el backend
 * guarda el archivo tal cual llega, asi que el resize pasa aca. JPEG 0.85
 * con lado mayor 1200px deja fotos de catalogo de ~150-300KB.
 */
export async function fileToResizedDataUrl(
  file: File,
  maxSide = 1200,
  quality = 0.85,
): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", quality);
}

/**
 * Igual que fileToResizedDataUrl pero desde un data URL (lo que devuelve la
 * camara nativa). Si algo falla devuelve el original: nunca bloquea la carga.
 */
export async function resizeDataUrl(
  dataUrl: string,
  maxSide = 1280,
  quality = 0.85,
): Promise<string> {
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Imagen inválida"));
      img.src = dataUrl;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    if (scale === 1) return dataUrl;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return dataUrl;
  }
}
