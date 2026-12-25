"use client";

import { useEffect, useState } from "react";
import { parseImageUrl } from "@/features/account/AvatarInput";
import { imageGuidance, isValidAvatar } from "@/features/account/avatarImage";

export function useRegistrationAvatar(isLogin: boolean, initial?: { url: string; file?: File; preview?: string; generated?: string }) {
  const [url, setUrl] = useState(initial?.url ?? "");
  const [generated, setGenerated] = useState(initial?.generated ?? "");
  const [selection, setSelection] = useState<{ file: File; preview?: string; owned?: boolean } | null>(
    initial?.file ? { file: initial.file, preview: initial.preview } : null,
  );
  const [fileError, setFileError] = useState("");
  const [previousLogin, setPreviousLogin] = useState(isLogin);
  if (isLogin !== previousLogin) {
    setPreviousLogin(isLogin);
    setUrl("");
    setGenerated("");
    setSelection(null);
    setFileError("");
  }
  // The dialog borrows its initial preview from the parent. Only release URLs created here.
  useEffect(() => () => {
    if (selection?.owned && selection.preview) URL.revokeObjectURL(selection.preview);
  }, [selection]);
  const file = selection?.file;
  const image = generated || parseImageUrl(url);
  const error = fileError || (url.trim() && !image ? "Enter a direct HTTPS image URL." : "");
  const chooseUrl = (value: string) => {
    setGenerated("");
    setSelection(null);
    setFileError("");
    setUrl(value);
  };
  const chooseGenerated = (value: string) => {
    chooseUrl(value);
    setGenerated(value);
  };
  const chooseFile = (value: File) => {
    setGenerated("");
    setUrl("");
    const valid = isValidAvatar(value);
    setSelection(valid ? { file: value, preview: URL.createObjectURL(value), owned: true } : null);
    setFileError(valid ? "" : imageGuidance);
  };
  return { url, generated: generated || undefined, file, preview: selection?.preview, image, error, chooseUrl, chooseFile, chooseGenerated };
}