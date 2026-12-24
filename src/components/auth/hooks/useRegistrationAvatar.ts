"use client";

import { useEffect, useState } from "react";
import { parseImageUrl } from "@/features/account/AvatarInput";
import { imageGuidance, isValidAvatar } from "@/features/account/avatarImage";

export function useRegistrationAvatar(isLogin: boolean, initial?: { url: string; file?: File; preview?: string; generated?: string }) {
  const [url, setUrl] = useState(initial?.url ?? "");
  const [generated, setGenerated] = useState(initial?.generated);
  const [selection, setSelection] = useState<{ file: File; preview?: string; owned?: boolean } | undefined>(
    initial?.file ? { file: initial.file, preview: initial.preview } : undefined,
  );
  const [fileError, setFileError] = useState("");
  const [previousLogin, setPreviousLogin] = useState(isLogin);
  if (isLogin !== previousLogin) {
    setPreviousLogin(isLogin);
    setUrl("");
    setGenerated(undefined);
    setSelection(undefined);
    setFileError("");
  }
  // The dialog borrows its initial preview from the parent. Only release URLs created here.
  useEffect(() => () => {
    if (selection?.owned && selection.preview) URL.revokeObjectURL(selection.preview);
  }, [selection]);
  const file = selection?.file;
  const image = generated ?? parseImageUrl(url);
  const error = fileError || (url.trim() && !image ? "Enter a direct HTTPS image URL." : "");
  const chooseUrl = (value: string) => {
    setGenerated(undefined);
    setSelection(undefined);
    setFileError("");
    setUrl(value);
  };
  const chooseGenerated = (value: string) => {
    chooseUrl(value);
    setGenerated(value);
  };
  const chooseFile = (value: File) => {
    setGenerated(undefined);
    setUrl("");
    const valid = isValidAvatar(value);
    setSelection(valid ? { file: value, preview: URL.createObjectURL(value), owned: true } : undefined);
    setFileError(valid ? "" : imageGuidance);
  };
  return { url, generated, file, preview: selection?.preview, image, error, chooseUrl, chooseFile, chooseGenerated };
}