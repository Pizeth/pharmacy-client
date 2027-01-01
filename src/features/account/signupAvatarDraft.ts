import { decodeDraft, isValidAvatar } from "./avatarImage";

const draftKey = (userId: string | number) => `razeth.signupAvatar:${userId}`;
const lifetime = 24 * 60 * 60 * 1000;
const hasImageSignature = (bytes: Uint8Array, type: string) => {
  if (type === "image/png") return bytes.length >= 24 && String.fromCharCode(...bytes.slice(0, 8)) === "\x89PNG\r\n\x1a\n" && String.fromCharCode(...bytes.slice(12, 16)) === "IHDR";
  if (type === "image/jpeg") return bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return type === "image/webp" && bytes.length >= 16 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP" && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true) <= bytes.length - 8;
};

export async function storeSignupAvatar(userId: string | number, file: File): Promise<boolean> {
  if (!isValidAvatar(file)) return false;
  try {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => { if (typeof reader.result === "string") resolve(reader.result); else reject(new Error("Could not read avatar")); };
      reader.onerror = () => { reject(new Error("Could not read avatar", { cause: reader.error })); };
      reader.readAsDataURL(file);
    });
    const encoded = data.split(",", 2)[1];
    if (!encoded || !hasImageSignature(Uint8Array.from(atob(encoded), char => char.charCodeAt(0)), file.type)) return false;
    await decodeDraft(data);
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith("razeth.signupAvatar:")) continue;
      let draft: { expires?: number } | null = null;
      try {
        draft = JSON.parse(localStorage.getItem(key) ?? "null");
      } catch {
        // Discard malformed drafts alongside expired ones.
      }
      if (typeof draft?.expires !== "number" || draft.expires <= Date.now()) localStorage.removeItem(key);
    }
    localStorage.setItem(draftKey(userId), JSON.stringify({ userId: String(userId), data, expires: Date.now() + lifetime }));
    return true;
  } catch {
    return false;
  }
}

export function readSignupAvatar(userId: string | number): Promise<File | null> {
  const draft = restoreDraft(userId);
  if (!draft) return Promise.resolve(null);
  return decodeDraft(draft.data).then(() => true).catch(() => false).then(decoded => {
    if (localStorage.getItem(draftKey(userId)) !== draft.raw) return null;
    if (draft.expires <= Date.now()) {
      clearSignupAvatar(userId);
      return null;
    }
    if (decoded) return draft.file;
    clearSignupAvatar(userId);
    return null;
  }).catch(() => null);
}

function restoreDraft(userId: string | number) {
  try {
    const raw = localStorage.getItem(draftKey(userId));
    if (raw === null) return null;
    const draft = JSON.parse(raw) as { userId?: string; data?: string; expires?: number } | null;
    if (!draft || typeof draft.expires !== "number" || !Number.isFinite(draft.expires) || draft.expires <= Date.now()) {
      clearSignupAvatar(userId);
      return null;
    }
    if (draft.userId !== String(userId) || typeof draft.data !== "string") {
      clearSignupAvatar(userId);
      return null;
    }
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(draft.data);
    if (!match) {
      clearSignupAvatar(userId);
      return null;
    }
    const bytes = Uint8Array.from(atob(match[2]), char => char.charCodeAt(0));
    if (!hasImageSignature(bytes, match[1])) {
      clearSignupAvatar(userId);
      return null;
    }
    const file = new File([bytes], "Registration avatar", { type: match[1] });
    if (isValidAvatar(file)) return { file, data: draft.data, raw, expires: draft.expires };
    clearSignupAvatar(userId);
    return null;
  } catch {
    clearSignupAvatar(userId);
    return null;
  }
}

export function clearSignupAvatar(userId: string | number) {
  try {
    const raw = localStorage.getItem(draftKey(userId));
    if (raw !== null) localStorage.removeItem(draftKey(userId));
  } catch {
    // Storage may be unavailable in private browsing.
    try { localStorage.removeItem(draftKey(userId)); } catch { /* Ignore blocked storage. */ }
  }
}
