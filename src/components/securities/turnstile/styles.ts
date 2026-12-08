import Box from "@mui/material/Box";
import { styled } from "@mui/material/styles";
import type { WidgetStatus, WidgetTheme } from "./types";

const PREFIX = "RazethTurnstile";

export const Root = styled(Box, {
  name: PREFIX,
  slot: "Root",
  shouldForwardProp: (prop) => prop !== "status",
  overridesResolver: (_props, styles) => styles.root,
})<{ status: WidgetStatus }>(({ theme, status }) => ({
  width: "100%",
  margin: theme.spacing(1, 0),
  borderRadius: "15px",
  border: `0.5px solid ${theme.vars.palette.divider}`,
  borderColor:
    status === "error"
      ? theme.vars.palette.error.main
      : status === "success"
        ? theme.vars.palette.primary.main
        : theme.vars.palette.divider,
  background: theme.vars.palette.background.paper,
  overflow: "hidden",
  boxShadow: theme.vars.palette.customShadows?.neumorphic,
  transition: theme.transitions.create(["border-color", "box-shadow"], {
    duration: theme.transitions.duration.short,
  }),
}));

export const Viewport = styled("div", {
  name: PREFIX,
  slot: "Viewport",
  shouldForwardProp: (prop) => !["widgetTheme", "fading", "fadeDuration"].includes(String(prop)),
})<{ widgetTheme: WidgetTheme; fading: boolean; fadeDuration: number }>(({ widgetTheme, fading, fadeDuration }) => ({
  width: "100%",
  minHeight: 65,
  clipPath: widgetTheme === "dark" ? "inset(1px round 2px)" : undefined,
  opacity: fading ? 0 : 1,
  transition: `opacity ${fadeDuration}ms ease`,
  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
}));

export const Mount = styled("div", { name: PREFIX, slot: "Mount" })({
  width: "100%",
  lineHeight: 0,
  "& iframe": {
    display: "block",
    margin: "0 auto",
    border: 0,
  },
});

export const Feedback = styled("div", { name: PREFIX, slot: "Feedback" })(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  padding: theme.spacing(0.5, 1),
  fontSize: theme.typography.pxToRem(12),
}));
