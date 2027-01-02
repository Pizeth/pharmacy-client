const maxAvatarBytes = 2 * 1024 * 1024;
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
export const imageGuidance = "Choose a JPEG, PNG, or WebP image up to 2 MB.";
const maxAvatarPixels = 16_000_000;
export const isValidAvatar = (file: File) => allowedImageTypes.includes(file.type) && file.size > 0 && file.size <= maxAvatarBytes;
export class AvatarNotFoundError extends Error {}

function assertPixelBudget(bytes: Uint8Array, type: string) {
  let width = 0;
  let height = 0;
  if (type === "image/png" && bytes.length >= 24 && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(12) === 0x49484452) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    width = view.getUint32(16);
    height = view.getUint32(20);
  } else if (type === "image/webp" && bytes.length >= 30 && String.fromCharCode(...bytes.slice(12, 16)) === "VP8X") {
    width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16);
    height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16);
  } else if (type === "image/jpeg" && bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let offset = 2; offset + 8 < bytes.length;) {
      if (bytes[offset] !== 0xff) { offset++; continue; }
      const marker = bytes[offset + 1];
      const length = (bytes[offset + 2] << 8) + bytes[offset + 3];
      if (marker >= 0xc0 && marker <= 0xc3 && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        height = (bytes[offset + 5] << 8) + bytes[offset + 6];
        width = (bytes[offset + 7] << 8) + bytes[offset + 8];
        break;
      }
      if (length < 2) break;
      offset += 2 + length;
    }
  }
  if (width > 0 && height > 0 && width * height > maxAvatarPixels) throw new Error("Image dimensions are too large");
}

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
  assertPixelBudget(bytes, data.slice(5, data.indexOf(";")));
  const image = new Image();
  image.src = data;
  await image.decode();
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (width > 0 && height > 0 && width * height > maxAvatarPixels) throw new Error("Image dimensions are too large");
}
