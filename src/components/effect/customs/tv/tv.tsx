import { styled } from "@mui/material/styles";
import Antenna from "./atenna";
import Bottom from "./bottom";
import Buttons from "./buttons";
import Display from "./display";
import Lines from "./lines";

const PREFIX = "RazethTV";
const Root = styled("div", {
    name: PREFIX,
    slot: "Root",
    overridesResolver: (_props, styles) => styles.root,
})(() => ({
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    overflow: "visible",
}));

// ─── Wrapper ──────────────────────────────────────────────────────────────────

const TVWrapper = styled("div", {
    name: PREFIX,
    slot: "Wrapper",
    overridesResolver: (_props, styles) => styles.wrapper,
})(() => ({
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "auto",
    height: "auto",
    paddingTop: "5.25em",
    paddingBottom: "0.25em",
}));

// ─── Main ─────────────────────────────────────────────────────────────────────

const Main = styled("div", {
    name: PREFIX,
    slot: "Main",
    overridesResolver: (_props, styles) => styles.main,
})(() => ({
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 0,
}));

// ─── TV Body ──────────────────────────────────────────────────────────────────

const TVBody = styled("div", {
    name: PREFIX,
    slot: "Main",
    overridesResolver: (_props, styles) => styles.main,
})(() => ({
    width: "17em",
    height: "9em",
    marginTop: "3em",
    borderRadius: "15px",
    backgroundColor: "#d36604",
    display: "flex",
    justifyContent: "center",
    border: "2px solid #1d0e01",
    boxShadow: "inset 0.2em 0.2em #e69635",
    position: "relative",
    "&::after": {
        content: '""',
        position: "absolute",
        width: "17em",
        height: "9em",
        borderRadius: "15px",
        background: `
      repeating-radial-gradient(#d36604 0 0.0001%, #00000070 0 0.0002%) 50% 0/2500px 2500px,
      repeating-conic-gradient(#d36604 0 0.0001%, #00000070 0 0.0002%) 60% 60%/2500px 2500px
    `,
        backgroundBlendMode: "difference",
        opacity: 0.09,
    },
}));

// ─── Curve ────────────────────────────────────────────────────────────────────

const CurveAnchor = styled("div", {
    name: PREFIX,
    slot: "CurveAnchor",
})({
    position: "relative",
});

const CurveSVG = styled("svg", {
    name: PREFIX,
    slot: "CurveSVG",
    overridesResolver: (_props, styles) => styles.curveSVG,
})(() => ({
    position: "absolute",
    marginTop: "0.25em",
    marginLeft: "-0.25em",
    height: "12px",
    width: "12px",
}));

function TVChassis() {
    return (
        <TVBody>
            <CurveAnchor>
                <CurveSVG
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 189.929 189.929"
                >
                    <path d="M70.343,70.343c-30.554,30.553-44.806,72.7-39.102,115.635l-29.738,3.951C-5.442,137.659,11.917,86.34,49.129,49.13C86.34,11.918,137.664-5.445,189.928,1.502l-3.95,29.738C143.041,25.54,100.895,39.789,70.343,70.343z" />
                </CurveSVG>
            </CurveAnchor>
            <Display />
            <Lines />
            <Buttons />
        </TVBody>
    );
}

const TV = () => {
    return (
        <Root>
            <TVWrapper>
                <Main>
                    <Antenna />
                    <TVChassis />
                    <Bottom />
                </Main>
            </TVWrapper>
        </Root>
    );
};

export default TV;