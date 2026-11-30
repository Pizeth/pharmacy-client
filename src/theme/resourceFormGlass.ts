import type { Theme } from "@mui/material/styles";

export function resourceFormGlass(theme: Theme) {
  const { paper } = (theme.vars ?? theme).palette.background;
  return {
    backgroundColor: `color-mix(in srgb, ${paper} 68%, transparent)`,
    backdropFilter: "blur(18px)",
  };
}
