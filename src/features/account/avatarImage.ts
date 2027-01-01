const maxAvatarBytes = 2 * 1024 * 1024;
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
export const imageGuidance = "Choose a JPEG, PNG, or WebP image up to 2 MB.";
const maxAvatarPixels = 16_000_000;
export const isValidAvatar = (file: File) => allowedImageTypes.includes(file.type) && file.size > 0 && file.size <= maxAvatarBytes;
export class AvatarNotFoundError extends Error {}

export async function fetchAvatar(url: string, signal: AbortSignal) {
  const response = await window.fetch(url, { credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal });
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  if (!response.ok || !response.body || !allowedImageTypes.includes(type)) {
    await response.body?.cancel().catch(() => undefined);
    if (response.status === 404) throw new AvatarNotFoundError(imageGuidance);
    throw new Error(imageGuidance);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxAvatarBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error(imageGuidance);
      }
      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }
  return new File(chunks, "avatar", { type });
}

export async function decodeDraft(data: string) {
  const encoded = data.split(",", 2)[1];
  if (!encoded) throw new Error("Invalid image data");
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  if (data.startsWith("data:image/png") && bytes.length >= 24) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(12) === 0x49484452 && view.getUint32(16) * view.getUint32(20) > maxAvatarPixels) throw new Error("Image dimensions are too large");
  }
  const image = new Image();
  image.src = data;
  await image.decode();
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (width > 0 && height > 0 && width * height > maxAvatarPixels) throw new Error("Image dimensions are too large");
}
