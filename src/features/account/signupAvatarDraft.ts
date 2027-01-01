import { isValidAvatar } from "./avatarImage";

const draftKey = (userId: string | number) => `razeth.signupAvatar:${userId}`;
const lifetime = 24 * 60 * 60 * 1000;
const hasImageSignature = (bytes: Uint8Array, type: string) => {
  if (type === "image/png") return bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value);
  if (type === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return type === "image/webp" && bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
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

export function readSignupAvatar(userId: string | number): File | null {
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
    if (isValidAvatar(file)) return file;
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
