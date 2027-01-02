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

function draftPixels(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && view.getUint32(12) === 0x49484452) {
    return view.getUint32(16) * view.getUint32(20);
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 <= bytes.length && bytes[offset++] === 0xff) {
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (offset + 2 > bytes.length || marker === 0xda || marker === 0xd9) break;
      const length = view.getUint16(offset);
      if (length < 2 || offset + length > bytes.length) break;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && length >= 7) {
        return view.getUint16(offset + 3) * view.getUint16(offset + 5);
      }
      offset += length;
    }
  }
  if (bytes.length >= 30 && view.getUint32(8) === 0x57454250) {
    const format = String.fromCharCode(...bytes.slice(12, 16));
    if (format === "VP8X") {
      const width = (view.getUint32(24, true) & 0xffffff) + 1;
      const height = (view.getUint32(26, true) >>> 8) + 1;
      return width * height;
    }
    if (format === "VP8L") {
      const packed = view.getUint32(21, true);
      return ((packed & 0x3fff) + 1) * (((packed >>> 14) & 0x3fff) + 1);
    }
    if (format === "VP8 ") {
      return (view.getUint16(26, true) & 0x3fff) * (view.getUint16(28, true) & 0x3fff);
    }
  }
  return 0;
}

export async function decodeDraft(data: string) {
  const encoded = data.split(",", 2)[1];
  if (!encoded) throw new Error("Invalid image data");
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  if (draftPixels(bytes) > maxAvatarPixels) throw new Error("Image dimensions are too large");
  const image = new Image();
  image.src = data;
  await image.decode();
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (width > 0 && height > 0 && width * height > maxAvatarPixels) throw new Error("Image dimensions are too large");
}
