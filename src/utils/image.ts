// Cover images: decoded, downscaled and re-encoded on the device before storing,
// so the IndexedDB Blob and the backup stay small.
const MAX_W = 600
const MAX_H = 900

export async function prepareCover(file: Blob): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.')
  if (file.size > 25 * 1024 * 1024) throw new Error('This image is too large.')
  const bmp = await loadImage(file)
  const scale = Math.min(1, MAX_W / bmp.width, MAX_H / bmp.height)
  const w = Math.max(1, Math.round(bmp.width * scale))
  const h = Math.max(1, Math.round(bmp.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not process the image.')
  ctx.drawImage(bmp, 0, 0, w, h)
  if ('close' in bmp) (bmp as ImageBitmap).close()
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.85))
  if (!blob) throw new Error('Could not process the image.')
  return blob
}

async function loadImage(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file)
    } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } catch {
    throw new Error('This image could not be opened.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
