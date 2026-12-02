import type { Theme } from "@mui/material/styles";

export function resourceFormPalette(theme: Theme) {
  // Plain MUI themes used by isolated forms can omit CSS variables.
  const cssTheme: { vars?: Theme["vars"] } = theme;
  return cssTheme.vars?.palette ?? theme.palette;
}

export function resourceFormGlass(theme: Theme) {
  const { paper } = resourceFormPalette(theme).background;
  return {
    backgroundColor: `color-mix(in srgb, ${paper} 68%, transparent)`,
    backdropFilter: "blur(18px)",
  };
}
