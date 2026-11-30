"use client";

import type { ComponentPropsWithoutRef } from "react";
import CloudUploadOutlined from "@mui/icons-material/CloudUploadOutlined";
import { Button, type ButtonProps } from "@mui/material";
import { styled } from "@mui/material/styles";
import { visuallyHidden } from "@mui/utils";
import { resourceNeumorphicStyles } from "@/components/buttons/resourceNeumorphicStyles";
import { SIGNATURE_GOLD } from "@/theme/brandColors";
import { resourceFormPalette } from "@/theme/resourceFormGlass";

const UploadButton = styled(Button, { name: "RazethResourceFileUpload", slot: "Root" })<ButtonProps<"label">>(({ theme }) => ({
  ...resourceNeumorphicStyles(theme), width: "100%", minWidth: 0, padding: theme.spacing(1, 1.5),
  '&&:not(.Mui-disabled)': {
    color: "#1a1a1a", backgroundColor: SIGNATURE_GOLD, border: `1px solid ${SIGNATURE_GOLD}`,
  },
  '&&:hover:not(.Mui-disabled), &&.Mui-focusVisible:not(.Mui-disabled)': {
    color: "#1a1a1a", backgroundColor: `color-mix(in srgb, ${SIGNATURE_GOLD} 90%, #1a1a1a)`,
  },
  '&:focus-visible, &:focus-within': { outline: `2px solid ${resourceFormPalette(theme).text.primary}`, outlineOffset: 3 },
}));
const FileInput = styled("input", {
  name: "RazethResourceFileUpload",
  slot: "Input",
  overridesResolver: (_, styles) => styles.input,
})({ ...visuallyHidden });

export function ResourceFileUploadButton({ label = "Upload file", ...input }: Omit<ComponentPropsWithoutRef<"input">, "type"> & { label?: string }) {
  return <UploadButton component="label" role={undefined} tabIndex={-1} variant="text" startIcon={<CloudUploadOutlined />} disabled={input.disabled}>
    {label}
    <FileInput {...input} type="file" />
  </UploadButton>;
}
