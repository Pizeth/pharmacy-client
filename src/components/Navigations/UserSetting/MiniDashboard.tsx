import { MiniDashboardProps } from "@/interfaces/component-props.interface";
import Box from "@mui/material/Box";
import { alpha, styled, useThemeProps } from "@mui/material/styles";
import Typography from "@mui/material/Typography";

const MetricLabel = styled(Typography, { name: "MetricLabel", slot: "Root" })({ fontWeight: 700, display: "block" });
const MetricLink = styled(Typography, { name: "MetricLink", slot: "Root" })({ fontWeight: 700 }) as typeof Typography;
const PREFIX = "RazethMiniDashboard";
const Root = styled(Box, {
  name: PREFIX,
  slot: "Root"
})(({
  theme
}) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1.5),
  margin: theme.spacing(0, 1.25),
  padding: theme.spacing(0.25, 0.75),
  boxShadow: theme.vars.palette.customShadows.neumorphic,
  border: `0.5px solid ${theme.alpha(theme.vars.palette.text.primary, 0.05)}`,
  borderRadius: "50px",
  backgroundColor: theme.alpha(theme.vars.palette.background.paper, 0.775),
  "& .MuiBox-root": {
    a: {
      color: alpha(theme.palette.primary.main, 0.75),
      "&:hover": {
        textDecoration: "underline",
        color: theme.palette.primary.main
      }
    }
  }
}));
const Content = styled(Box, {
  name: PREFIX,
  slot: "Content",
  overridesResolver: (_props, styles) => styles.content
})(({
  theme
}) => ({
  position: "relative",
  display: "inline-flex",
  fontSize: "0.875rem",
  fontWeight: 500,
  color: theme.vars.palette.text.primary
}));
const MiniDashboard = (inProps: MiniDashboardProps) => {
  const props = useThemeProps({
    props: inProps,
    name: PREFIX
  });
  const {
    children,
    mainCaption,
    subCaption,
    link,
    ...rest
  } = props;
  return <Root {...rest}>
      <Content>{children}</Content>
      <Box>
        <MetricLabel variant="caption">
          {mainCaption}
        </MetricLabel>
        <MetricLink variant="caption" color="primary" component="a" href={link}>
          {subCaption}
        </MetricLink>
      </Box>
    </Root>;
};
export default MiniDashboard;
