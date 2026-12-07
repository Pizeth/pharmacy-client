// Archived from the unused exports in src/theme/razeth.ts.
// import { defaultDarkTheme, defaultTheme } from "react-admin";
// import { red, blue } from "@mui/material/colors";

// export const lightTheme = deepmerge(defaultTheme, {
//   palette: {
//     primary: red,
//     secondary: blue,
//     error: {
//       main: "#ffa000",
//       light: "#f58700",
//       dark: "#FFD22B",
//     },
//     warning: {
//       main: "#ffa000", // Custom color for warning
//     },
//     success: {
//       main: "#079e0f", // Custom color for success
//     },
//   },

//   components: {
//     ...standardizedFormComponents,
//     MuiTextField: {
//       defaultProps: {
//         variant: "outlined",
//       },
//     },
//     MuiFormControl: {
//       defaultProps: {
//         variant: "outlined",
//       },
//     },
//     MuiFilledInput: {
//       styleOverrides: {
//         root: {
//           backgroundColor: "rgba(0, 0, 0, 0.04)",
//           "&$disabled": {
//             backgroundColor: "rgba(0, 0, 0, 0.04)",
//           },
//         },
//       },
//     },
//   },
// });

// export const darkTheme1 = deepmerge(defaultDarkTheme, {
//   palette: {
//     primary: {
//       mode: "dark",

//       main: "#e60023",
//       contrastText: "#fff",
//     },
//     secondary: { main: "#03dac6" },
//     text: { primary: "#ffffff", secondary: "#aaaaaa" },
//     background: { default: "#313131" },
//   },
//   components: {
//     MuiTextField: {
//       defaultProps: {
//         variant: "outlined",
//       },
//     },
//     MuiFormControl: {
//       defaultProps: {
//         variant: "outlined",
//       },
//     },
//     MuiFilledInput: {
//       styleOverrides: {
//         root: {
//           backgroundColor: "rgba(0, 0, 0, 0.04)",
//           "&$disabled": {
//             backgroundColor: "rgba(0, 0, 0, 0.04)",
//           },
//         },
//       },
//     },

//     MuiOutlinedInput: {
//       styleOverrides: {
//         root: (props: { theme: Theme }) => ({
//           borderColor: props.theme.palette.error.main,
//           "&.Mui-focused .MuiInputAdornment-root .MuiSvgIcon-root": {
//             color: (theme: Theme) => theme.palette.primary.main,
//           },
//           "&.Mui-focused .MuiSvgIcon-root": {
//             color: props.theme.palette.primary.main,
//           },
//           "&.Mui-error .MuiSvgIcon-root": {
//             color: props.theme.palette.error.main,
//           },
//           // TARGET THE INPUT TEXT COLOR HERE
//           "&.Mui-focused.Mui-error": {
//             // Target the actual input element inside the root
//             "& .MuiOutlinedInput-input": {
//               color: props.theme.palette.error.main,
//               // Use WebkitTextFillColor to ensure compatibility with some browser defaults
//               WebkitTextFillColor: props.theme.palette.error.main,
//             },
//           },
//         }),
//       },
//     },
//   },
// });
