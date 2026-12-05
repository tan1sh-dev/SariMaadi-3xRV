/** Draw a video frame or image to a JPEG no larger than maxSide px (PLAN.md: about 1024 px). */
export function toJpeg(
  source: HTMLVideoElement | HTMLImageElement,
  maxSide = 1024,
  quality = 0.82,
): Promise<Blob> {
  const w = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth
  const h = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight
  const scale = Math.min(1, maxSide / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode photo'))), 'image/jpeg', quality),
  )
}

export async function fileToJpeg(file: File, maxSide = 1024): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return await toJpeg(img, maxSide)
  } finally {
    URL.revokeObjectURL(url)
  }
}
