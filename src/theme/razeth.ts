"use client";
import { resourceFormGlass } from "./resourceFormGlass";
import { resourceFormStyles } from "@/components/forms/resourceFormStyles";
import { ROW_ACTION_CARD_PADDING } from "@/components/DataTable/mui/columns/actions/rowActionStyles";

import { deepmerge } from "@mui/utils";
import { formActionsStyles } from "@/components/forms/formActionsStyles";
import { defaultDarkTheme, defaultTheme, RaThemeOptions } from "react-admin";
import { red, blue } from "@mui/material/colors";
import {
  createTheme,
  // CssVarsTheme,
  // PaletteMode,
  Theme,
  // ThemeOptions,
  // CssVarsThemeOptions,
} from "@mui/material/styles";

// import { makePulseVars } from "@/utils/themeUtils";
import { getMeteorConfig, getSideImageConfig } from "@/configs/themeConfig";
import { shake } from "./keyframes";
import { SIGNATURE_BLUE, SIGNATURE_GOLD } from "./brandColors";
import {
  RazethAvatarOptimized,
  RazethLoginOptimized,
  RazethMeteorOptimized,
  RazethShootingStarOptimized,
  RazethSideImageOptimized,
  RazethTwinkleStarOptimized,
} from "@/theme/components";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import IndeterminateCheckBoxIcon from "@mui/icons-material/IndeterminateCheckBox"; // Optional



const globalStyles = (theme: Theme) => ({
  "html, body, #__next": {
    height: "100%",
    margin: 0,
    padding: 0,
    fontFamily: [
      "var(--font-inter)",
      "Helvetica",
      "sans-serif",
      "var(--font-siemreap)",
    ].join(","),
  },

  main: {
    marginTop: "65px",
  },

  ":root": {
    // ...makePulseVars(
    //   theme.custom.sideImage.circleColor,
    //   theme.custom.sideImage.circleStopCount,
    //   theme.custom.sideImage.circlePulseSequence,
    // ),
    "--app-sideImage-circleSize": theme.custom.sideImage.circleSize,
    // "--app-sideImage-circleColor": "#1e40af",
    "--app-sideImage-circleColor": theme.custom.sideImage.circleColor,
    "--app-sideImage-logoOffset": theme.custom.sideImage.logoOffset,
    "--app-circle-stop-count": theme.custom.sideImage.circleStopCount,
    "--app-border-radius": "50px",
  },
  // Custom styles for a text field with an icon
  ".icon-input .MuiInputLabel-root": {
    marginLeft: "2em",
  },
  // Style for the shrunken label
  ".icon-input .MuiInputLabel-root.MuiInputLabel-shrink": {
    marginLeft: 0,
  },
  // Style for the icon button within the input
  ".icon-input .MuiIconButton-root": {
    padding: 0,
  },
  // Style for the password hint text
  ".passHint": {
    marginTop: "1em",
  },
  // Centering utility class
  ".text-center": {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    textAlign: "center",
  },
  /* Target ALL Boxes inside Stacks */
  // ".MuiStack-root .MuiBox-root": {
  //   margin: `${theme.spacing(0)}`,
  //   padding: `${theme.spacing(0)}`,
  //   // lineHeight: 0,
  // },
  /* Specific to Password Strength Meter Box */
  ".MuiStack-root > .MuiBox-root:has(.MuiLinearProgress-root)": {
    marginTop: `${theme.spacing(0)}`,
    padding: `${theme.spacing(0)}`,
    // background-color: ${theme.palette.grey[100]};
  },
  /* For browsers without :has() support (fallback) */
  ".MuiStack-root > .MuiBox-root[data-pw-strength]": {
    marginTop: `${theme.spacing(0)}`,
    padding: `${theme.spacing(0)}`,
    // background-color: ${theme.palette.grey[100]};
  },

  // ".shake": {
  //   animation: `${shake} 0.5s ease-in-out`,
  //   display: "inline-block",
  //   position: "relative",
  // },

  // Set the initial brown color here globally
  svg: {
    ".mcs-frame": {
      fill: "#7C3E1E",
      transition: "fill 0.3s ease-in-out",
    },
  },
});

const standardizedFormComponents = {
  /**
   * ================================================================
   * Standard text input
   * ================================================================
   */
  RazethTextField: {
    defaultProps: {
      variant: "outlined" as const,
      margin: "dense" as const,
      size: "small" as const,
      fullWidth: true,
      resettable: true,
    },

    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        /**
         * Label/adornment runtime geometry.
         *
         * Component logic consumes these values through CSS vars.
         */
        "--RazethTextField-label-offset-x":
          theme.direction === "rtl" ? "-45px" : "45px",
        "--RazethTextField-label-offset-y-small": "9px",
        "--RazethTextField-label-offset-y-medium": "16px",
        "& .MuiOutlinedInput-root": {
          borderRadius: "var(--app-border-radius)",
        },

        /**
         * Multiline fields should be rounded panels rather than
         * enormous capsules.
         */
        '&[data-multiline="true"] .MuiOutlinedInput-root': {
          borderRadius: theme.spacing(3),
        },

        '&[data-validation-state="validating"] .MuiFormHelperText-root': {
          color: theme.vars.palette.primary.main,
        },

        '&[data-validation-state="success"] .MuiFormHelperText-root': {
          color: theme.vars.palette.success.main,
          fontWeight: 700,
        },
      }),

      icon: ({ theme }: { theme: Theme }) => ({
        color: theme.vars.palette.text.primary,
      }),

      button: ({ theme }: { theme: Theme }) => ({
        padding: theme.spacing(0.5),
      }),
    },
  },

  /**
   * ================================================================
   * Standard password input
   * ================================================================
   *
   * PasswordField ultimately renders through the same BaseInput
   * surface as RazethTextField, but it resolves theme defaultProps
   * under its own component name:
   *
   *   RazethPasswordField
   *
   * Keep geometry defaults aligned so switching from a text field to
   * a password field never changes row height/padding.
   */
  RazethPasswordField: {
    defaultProps: {
      variant: "outlined" as const,
      margin: "dense" as const,
      size: "small" as const,
      fullWidth: true,
    },
  },

  /**
   * ================================================================
   * Standard select input
   * ================================================================
   */
  RazethSelectField: {
    defaultProps: {
      variant: "outlined" as const,
      margin: "dense" as const,
      size: "small" as const,
      fullWidth: true,
    },

    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        "--RazethSelectField-label-offset-x":
          theme.direction === "rtl" ? "-45px" : "45px",
        "--RazethSelectField-label-offset-y-small": "9px",
        "--RazethSelectField-label-offset-y-medium": "16px",
        "& .MuiOutlinedInput-root": {
          borderRadius: "var(--app-border-radius)",
        },
      }),

      icon: ({ theme }: { theme: Theme }) => ({
        color: theme.vars.palette.text.secondary,
      }),
    },
  },

  /**
   * ================================================================
   * Form dialog
   * ================================================================
   */
  RazethFormDialog: {
    defaultProps: {
      maxWidth: "md" as const,
      fullWidth: true,
    },

    styleOverrides: {
      card: ({ theme }: { theme: Theme }) => ({
        borderRadius: theme.spacing(2.5),
        overflow: "hidden",
        backgroundImage: "none",
        ...resourceFormGlass(theme),
      }),

      heading: ({ theme }: { theme: Theme }) => ({
        padding: theme.spacing(2, 3),
        borderBottom: `1px solid ${SIGNATURE_GOLD}`,
        backgroundColor: SIGNATURE_BLUE,
        color: "#fff",
      }),

      wrapper: ({ theme }: { theme: Theme }) => ({
        gap: theme.spacing(2),
      }),

      main: ({ theme }: { theme: Theme }) => ({
        gap: theme.spacing(1.5),
      }),

      icon: {
        width: 40,
        height: 40,
        borderRadius: "50%",
        color: "#1a1a1a",
        backgroundColor: SIGNATURE_GOLD,
      },

      caption: {
        color: "rgba(255, 255, 255, 0.8)",
      },

      button: {
        color: "#fff",
        "&:hover": { backgroundColor: "rgba(255, 255, 255, 0.12)" },
        "&:focus-visible": { outline: `2px solid ${SIGNATURE_GOLD}`, outlineOffset: 2 },
      },

      footer: ({ theme }: { theme: Theme }) => ({
        padding: theme.spacing(3),
        [theme.breakpoints.down("sm")]: { padding: theme.spacing(2) },
      }),
    },
  },

  /**
   * ================================================================
   * Resource page
   * ================================================================
   */
  RazethResourcePage: {
    defaultProps: {
      maxWidth: "xl" as const,
    },

    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        marginTop: 0,
        paddingBlock: theme.spacing(3),
      }),

      wrapper: ({ theme }: { theme: Theme }) => ({
        marginBottom: theme.spacing(2.5),
        textAlign: "center",
      }),

      heading: {
        textAlign: "center",
      },

      caption: ({ theme }: { theme: Theme }) => ({
        marginTop: theme.spacing(0.5),
        color: (theme.vars ?? theme).palette.text.secondary,
        textAlign: "center",
      }),

      card: ({ theme }: { theme: Theme }) => ({
        padding: theme.spacing(3),
        borderRadius: theme.spacing(2.5),
        backgroundImage: "none",
      }),
    },
  },

  /**
   * ================================================================
   * Primary resource toolbar action
   * ================================================================
   */
  RazethResourceActionButton: {
    defaultProps: {
      variant: "contained" as const,
    },

    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        borderRadius: "var(--app-border-radius)",
        paddingInline: theme.spacing(2),
        fontWeight: 700,
        whiteSpace: "nowrap",
      }),
    },
  },

  RazethTableCreateButton: {
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        "&&:not(.Mui-disabled)": {
          // Keep white text readable through the lightest part of the gradient.
          backgroundColor: `color-mix(in srgb, ${theme.vars.palette.primary.main} 76%, black)`,
          "&:hover, &:focus-visible, &:active": {
            backgroundColor: `color-mix(in srgb, ${theme.vars.palette.primary.main} 68%, black)`,
          },
        },
      }),
    },
  },

  /**
   * ================================================================
   * DataTable leaf filter presentation
   * ================================================================
   *
   * Table filters are compact data-manipulation controls rather than full
   * application forms. Keep their appearance independent from RazethTextField
   * / RazethSelectField so form styling can evolve without changing tables.
   */
  RazethDataTableTextFilter: {
    defaultProps: {
      variant: "filled" as const,
      margin: "none" as const,
      size: "small" as const,
    },
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        margin: 0,
        "& .MuiFilledInput-root": {
          minHeight: 36,
          borderRadius: 5,
          backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.035),
          "&:hover, &.Mui-focused": {
            backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.06),
          },
        },
        "& .MuiFilledInput-input": {
          paddingTop: theme.spacing(1.75),
          paddingBottom: theme.spacing(0.5),
        },
        "& .MuiInputLabel-root": {
          fontSize: "0.8125rem",
        },
      }),
    },
  },

  RazethDataTableNumberFilter: {
    defaultProps: {
      variant: "filled" as const,
      margin: "none" as const,
      size: "small" as const,
    },
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        margin: 0,
        "& .MuiFilledInput-root": {
          minHeight: 36,
          borderRadius: 5,
          backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.035),
        },
        "& .MuiFilledInput-input": {
          paddingTop: theme.spacing(1.75),
          paddingBottom: theme.spacing(0.5),
        },
        "& .MuiInputLabel-root": {
          fontSize: "0.8125rem",
        },
      }),
    },
  },

  RazethDataTableNumberRangeFilter: {
    defaultProps: {
      variant: "filled" as const,
      margin: "none" as const,
      size: "small" as const,
    },
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        margin: 0,
        gap: theme.spacing(0.5),
        "& .MuiFilledInput-root": {
          minHeight: 36,
          borderRadius: 5,
          backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.035),
        },
        "& .MuiFilledInput-input": {
          paddingTop: theme.spacing(1.75),
          paddingBottom: theme.spacing(0.5),
        },
        "& .MuiInputLabel-root": {
          fontSize: "0.8125rem",
        },
      }),
    },
  },

  RazethDataTableBooleanFilter: {
    defaultProps: {
      variant: "filled" as const,
      margin: "none" as const,
      size: "small" as const,
    },
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        margin: 0,
        "& .MuiFilledInput-root": {
          minHeight: 36,
          borderRadius: 5,
          backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.035),
        },
        "& .MuiSelect-select": {
          paddingTop: theme.spacing(1.75),
          paddingBottom: theme.spacing(0.5),
        },
        "& .MuiInputLabel-root": {
          fontSize: "0.8125rem",
        },
      }),
    },
  },

  RazethDataTableSelectFilter: {
    defaultProps: {
      variant: "filled" as const,
      margin: "none" as const,
      size: "small" as const,
    },
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        margin: 0,
        "& .MuiFilledInput-root": {
          minHeight: 36,
          borderRadius: 5,
          backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.035),
          "&:hover, &.Mui-focused": {
            backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.06),
          },
        },
        "& .MuiSelect-select": {
          paddingTop: theme.spacing(1.75),
          paddingBottom: theme.spacing(0.5),
        },
        "& .MuiInputLabel-root": {
          fontSize: "0.8125rem",
        },
        "& .MuiFormHelperText-root": {
          marginInline: 0,
          marginTop: theme.spacing(0.25),
        },
      }),
    },
  },

  /**
   * ================================================================
   * TranslationKey create/edit form layout
   * ================================================================
   */
  RazethTranslationKeyForm: {
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => resourceFormStyles(theme),

      footer: ({ theme }: { theme: Theme }) => formActionsStyles(theme),
    },
  },

  /**
   * ================================================================
   * TranslationKey table resource shell
   * ================================================================
   */
  RazethTranslationKeyTable: {
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        display: "flex",
        flexDirection: "column",
        gap: theme.spacing(1),
        minWidth: 0,
      }),

      card: ({ theme }: { theme: Theme }) => ({
        minHeight: 360,
        display: "grid",
        placeItems: "center",
        padding: theme.spacing(4),
        borderRadius: typeof theme.shape.borderRadius === "number" ? theme.shape.borderRadius * 9 : "var(--app-border-radius)",
        overflow: "hidden",
      }),

      content: ({ theme }: { theme: Theme }) => ({
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: theme.spacing(2),
      }),

      keyCell: {
        fontFamily: "monospace",
        fontWeight: 600,
      },

      main: {
        minWidth: 0,

        /**
         * Presentation viewport geometry is generic DataTable behavior.
         *
         * Keep this resource slot free of table-only height caps so:
         *
         * - card and table modes share one viewport contract,
         * - fullscreen can consume the complete shell,
         * - resource theme styling cannot accidentally override fullscreen.
         */
      },
    },
  },

  /**
   * ================================================================
   * TranslationValue detail panel
   * ================================================================
   *
   * This is application/resource presentation rendered inside the
   * generic DataTable detail-panel region.
   *
   * No row/translation resource data is placed into ownerState.
   */
  RazethTranslationValuesPanel: {
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        width: "100%",
        maxWidth: "none",
        boxSizing: "border-box",
        padding: theme.spacing(1.5, 2),
        minWidth: 0,
        backgroundColor: theme.vars.palette.background.paper,
      }),

      /**
       * Detail content can be hosted by a narrow card while the browser itself
       * is still desktop-sized. Keep this layout intrinsic to its own width
       * rather than relying on viewport breakpoints.
       */
      heading: ({ theme }: { theme: Theme }) => ({
        display: "grid",
        gridTemplateColumns: "auto minmax(0, 1fr)",
        alignItems: "center",
        gap: theme.spacing(1.25),
        minWidth: 0,
        paddingBottom: theme.spacing(1.25),
        borderBottom: `1px solid ${theme.vars.palette.divider}`,
        color: theme.vars.palette.text.primary,
      }),

      main: {
        minWidth: 0,
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
      },

      content: {
        display: "grid",
        gap: 0,
      },

      item: ({ theme }: { theme: Theme }) => ({
        display: "grid",
        gridTemplateColumns: "minmax(84px, auto) minmax(0, 1fr)",
        alignItems: "center",
        columnGap: theme.spacing(1.5),
        rowGap: theme.spacing(0.75),
        padding: theme.spacing(1.25, 1),
        border: 0,
        borderBottom: `1px solid ${theme.vars.palette.divider}`,
        borderRadius: 0,
        backgroundImage: "none",
        backgroundColor: "transparent",
        "&:hover": {
          backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.06),
        },
      }),

      wrapper: {
        minWidth: 0,
      },

      caption: ({ theme }: { theme: Theme }) => ({
        gridColumn: "2",
        margin: 0,
        padding: 0,
        whiteSpace: "normal",
        color: theme.vars.palette.text.secondary,
        '&[data-empty="true"]': {
          gridColumn: "1 / -1",
          padding: theme.spacing(2),
          textAlign: "center",
        },
      }),

      label: {
        justifySelf: "start",
      },

      button: ({ theme }: { theme: Theme }) => ({
        gridColumn: "2",
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "flex-start",
        alignItems: "center",
        gap: theme.spacing(1.25),
        minWidth: 0,
      }),
    },
  },
} as const;

const defaultThemeInvariants = {
  typography: {
    // fontFamily: "var(--font-siemreap)",
    // h5: {
    //   fontFamily: "var(--font-siemreap)",
    // },
    fontFamily: [
      "var(--font-inter)",
      "Helvetica",
      "sans-serif",
      "var(--font-interkhmerloopless)",
      "var(--font-mef1)",
      "var(--font-mef2)",
      "var(--font-siemreap)",
    ].join(","),
    h6: {
      fontWeight: 700,
      fontFamily: "var(--font-inter), var(--font-mef2), Helvetica, sans-serif",
    },
  },
  sidebar: {
    width: 240,
    closedWidth: 50,
  },
  components: {
    ...standardizedFormComponents,

    /**
     * ==============================================================
     * DataTable application presentation
     * ==============================================================
     *
     * Renderer components expose structure and live TanStack state.
     * Product-level visual tuning belongs here so hover strength,
     * utility controls and footer layout can change without editing
     * table renderers.
     */
    RazethDataTable: {
      /**
       * Keep the application default aligned with the MRT table.
       *
       * DataTableDensityProvider still has its own compact fallback so
       * isolated/test themes behave consistently, while this remains
       * the public application-level default.
       */
      defaultProps: {
        density: "compact",
      },

      styleOverrides: {
        bodyRow: ({ theme }: { theme: Theme }) => ({
          /**
           * Keep the stronger application hover until the MRT color is
           * inspected directly and tuned from the real rendered value.
           */
          "--DataTable-row-hover-background": theme.alpha(
            theme.vars.palette.text.primary,
            0.1,
          ),
          "--DataTable-row-selected-background": theme.alpha(
            theme.vars.palette.primary.main,
            0.16,
          ),
          "--DataTable-row-selected-hover-background": theme.alpha(
            theme.vars.palette.primary.main,
            0.24,
          ),
        }),

        // cardContainer: ({ theme }: { theme: Theme }) => ({
        //   gap: theme.spacing(2.25),
        //   padding: theme.spacing(2.25),
        // }),

        // cardItem: ({ theme }: { theme: Theme }) => ({
        //   border: `1px solid ${theme.alpha(
        //     theme.vars.palette.text.primary,
        //     0.06,
        //   )}`,
        //   borderRadius: theme.spacing(2),
        //   backgroundImage: "none",
        //   backgroundColor: theme.alpha(
        //     theme.vars.palette.background.paper,
        //     0.96,
        //   ),
        //   boxShadow: theme.vars.palette.customShadows.dataTableCard,
        //   transition: theme.transitions.create(
        //     ["transform", "box-shadow", "background-color"],
        //     { duration: theme.transitions.duration.shortest },
        //   ),
        //   "&:hover": {
        //     transform: "translateY(-1px)",
        //   },
        //   '&[data-selected="true"]': {
        //     backgroundColor: theme.alpha(theme.vars.palette.primary.main, 0.08),
        //   },
        // }),

        // cardHeader: ({ theme }: { theme: Theme }) => ({
        //   padding: theme.spacing(1.25, 1.5),
        //   backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.025),
        // }),

        // cardBody: ({ theme }: { theme: Theme }) => ({
        //   padding: theme.spacing(1.5),
        // }),

        // cardMetadata: ({ theme }: { theme: Theme }) => ({
        //   padding: theme.spacing(0, 1.5, 1.25),
        // }),

        // cardExpansion: ({ theme }: { theme: Theme }) => ({
        //   padding: theme.spacing(0, 1.25, 0.75),
        // }),

        // cardActions: ({ theme }: { theme: Theme }) => ({
        //   minHeight: 40,
        //   padding: theme.spacing(0.75, 1.25),
        //   backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.025),
        // }),

        cardDetail: ({ theme }: { theme: Theme }) => ({
          margin: theme.spacing(0, 1.25, 1.25),
          padding: theme.spacing(1),
          borderTop: 0,
          borderRadius: theme.spacing(1.5),
          backgroundColor: theme.alpha(
            theme.vars.palette.background.default,
            0.35,
          ),
          boxShadow: theme.vars.palette.customShadows.dataTableInset,
        }),

        expandRowButton: ({ theme }: { theme: Theme }) => ({
          opacity: 1,
          color: theme.vars.palette.text.primary,
          "&:hover": {
            color: theme.vars.palette.primary.main,
            backgroundColor: theme.alpha(theme.vars.palette.primary.main, 0.12),
          },
        }),

        expandAllButton: ({ theme }: { theme: Theme }) => ({
          opacity: 1,
          color: theme.vars.palette.text.primary,
          "&:hover": {
            color: theme.vars.palette.primary.main,
            backgroundColor: theme.alpha(theme.vars.palette.primary.main, 0.12),
          },
        }),

        /**
         * Match MRT's bottom selection alert information color.
         *
         * Both the generic selected-count Typography and any resource-owned
         * leading identity content live under SelectionBarStart, so one
         * inherited color keeps the complete information cluster coherent.
         *
         * Keep this in the application theme rather than the DataTable
         * renderer: the renderer owns structure, while product presentation
         * remains configurable through the public RazethDataTable slots.
         */
        selectionBarStart: {
          color: "var(--app-palette-Alert-infoColor)",
        },

        /**
         * Footer command geometry.
         *
         * MUI buttons already use inline-flex, but custom fonts can make the
         * label's line box sit perceptibly higher than a start icon. Keep the
         * complete control on one centered 28px row so selected-count text,
         * resource identity, icons, and command labels share one visual axis.
         */
        selectionBarStatus: {
          minHeight: 28,
          display: "flex",
          alignItems: "center",
          lineHeight: 1,
        },

        bulkActionButton: {
          minHeight: 28,
          alignItems: "center",
          lineHeight: 1,

          "& .MuiButton-startIcon": {
            display: "flex",
            alignItems: "center",
            alignSelf: "center",
            marginBlock: 0,
          },
        },

        selectionClearButton: {
          minHeight: 28,
          alignItems: "center",
          lineHeight: 1,

          "& .MuiButton-startIcon": {
            display: "flex",
            alignItems: "center",
            alignSelf: "center",
            marginBlock: 0,
          },
        },

        pagination: ({ theme }: { theme: Theme }) => ({
          /**
           * The complete pagination/selection footer is one surface.
           * Selection state belongs on the footer root so the background does
           * not stop at the embedded SelectionBar content.
           */
          backgroundColor: theme.vars.palette.background.paper,
          '&[data-has-selection="true"]': {
            backgroundColor: theme.vars.palette.action.selected,
          },
        }),

        paginationStart: {
          minWidth: 0,
          flex: "1 1 auto",
        },

        paginationControls: ({ theme }: { theme: Theme }) => ({
          marginInlineStart: "auto",
          flexWrap: "wrap",
          justifyContent: "flex-end",
          rowGap: theme.spacing(0.5),
        }),

        /**
         * ==============================================================
         * Card presentation — premium neumorphic surface
         * ==============================================================
         *
         * Reuses the app's existing soft-UI shadow tokens
         * (customShadows.neumorphic / inset / circleWell) so light/dark
         * parity comes for free through CSS variables, matching the
         * treatment already used for the auth divider, social buttons,
         * day/night switch and avatar frame.
         *
         * Uses dedicated DataTable shell and inset shadows so the dark
         * surfaces stay crisp while retaining the application's soft-UI
         * design language. Chip accents retain the shared theme treatment.
         */
        cardGrid: ({ theme }: { theme: Theme }) => ({
          gap: theme.spacing(2.5),
          padding: theme.spacing(2.5),
        }),

        cardItem: ({ theme }: { theme: Theme }) => ({
          border: `1px solid ${theme.alpha(theme.vars.palette.text.primary, 0.06)}`,
          borderRadius: 20,
          backgroundColor: theme.vars.palette.background.paper,
          // boxShadow: theme.vars.palette.customShadows.dataTableCard,
          boxShadow: theme.vars.palette.customShadows.neumorphic,
          height: `clamp(250px, 25vh, 325px)`,
          transition: theme.transitions.create(
            ["transform", "box-shadow", "background-color"],
            { duration: theme.transitions.duration.short },
          ),
          willChange: "transform",

          "&:hover": {
            transform: "translateY(-3px)",
          },

          "&:active": {
            transform: "translateY(-1px) scale(0.995)",
            boxShadow: theme.vars.palette.customShadows.inset,
            // boxShadow: theme.vars.palette.customShadows.dataTableInset,
          },

          '&[data-selected="true"]': {
            outline: `2px solid ${theme.vars.palette.primary.main}`,
            outlineOffset: 0,
            backgroundColor: theme.alpha(theme.vars.palette.primary.main, 0.04),
            boxShadow: `${theme.vars.palette.customShadows.inset}, 0 0 0 4px ${theme.alpha(
              // boxShadow: `${theme.vars.palette.customShadows.dataTableInset}, 0 0 0 4px ${theme.alpha(
              theme.vars.palette.primary.main,
              0.14,
            )}`,
          },

          "&:focus-visible": {
            outline: `2px solid ${theme.vars.palette.primary.main}`,
            outlineOffset: 2,
          },

          /**
           * Chips (locale tags, translation-count badges) read as soft
           * engraved pills rather than flat solid swatches.
           */
          "& .MuiChip-root": {
            fontWeight: 600,
            letterSpacing: 0.2,
            borderRadius: "var(--app-border-radius)",
            boxShadow: theme.vars.palette.customShadows.circleWell,
          },
          "& .MuiChip-outlined": {
            backgroundColor: theme.vars.palette.background.paper,
            borderColor: theme.alpha(theme.vars.palette.text.primary, 0.12),
          },
        }),

        cardHeader: ({ theme }: { theme: Theme }) => ({
          alignItems: "center",
          gap: theme.spacing(1),
          padding: theme.spacing(1.75, 2, 1.25),
          backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.025),
          borderBottom: `1px solid ${theme.alpha(theme.vars.palette.text.primary, 0.06)}`,
        }),

        cardSelection: {
          display: "flex",
          alignItems: "center",
        },

        cardBody: ({ theme }: { theme: Theme }) => ({
          padding: theme.spacing(1.5, 2),
          gap: theme.spacing(1),
        }),

        cardMetadata: ({ theme }: { theme: Theme }) => ({
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: theme.spacing(1),
          padding: theme.spacing(0, 2, 1.5),
          color: theme.vars.palette.text.secondary,
        }),

        cardExpansion: ({ theme }: { theme: Theme }) => ({
          padding: theme.spacing(0, 1, 1),

          "& .MuiIconButton-root": {
            borderRadius: "50%",
            backgroundColor: theme.vars.palette.background.paper,
            boxShadow: theme.vars.palette.customShadows.circleWell,
            transition: theme.transitions.create([
              "box-shadow",
              "transform",
              "color",
            ]),

            "&:hover": {
              color: theme.vars.palette.primary.main,
              boxShadow: theme.vars.palette.customShadows.neumorphic,
            },
            "&:active": {
              boxShadow: theme.vars.palette.customShadows.inset,
              transform: "scale(0.92)",
            },
          },
        }),

        cardActions: ({ theme }: { theme: Theme }) => ({
          marginTop: "auto",
          display: "flex",
          justifyContent: "flex-end",
          gap: theme.spacing(0.75),
          padding: theme.spacing(...ROW_ACTION_CARD_PADDING),
          backgroundColor: theme.alpha(theme.vars.palette.text.primary, 0.025),
          borderTop: `1px solid ${theme.alpha(theme.vars.palette.text.primary, 0.06)}`,

          "& .MuiIconButton-root": {
            borderRadius: "50%",
            backgroundColor: theme.vars.palette.background.paper,
            boxShadow: theme.vars.palette.customShadows.circleWell,
            transition: theme.transitions.create([
              "box-shadow",
              "transform",
              "color",
            ]),

            "&:hover": {
              color: theme.vars.palette.primary.main,
              boxShadow: theme.vars.palette.customShadows.neumorphic,
            },
            "&:active": {
              boxShadow: theme.vars.palette.customShadows.inset,
              transform: "scale(0.92)",
            },
          },
        }),
      },
    },

    MuiAutocomplete: {
      defaultProps: {
        fullWidth: true,
      },
      variants: [
        {
          props: {},
          style: ({ theme }: { theme: Theme }) => ({
            [theme.breakpoints.down("sm")]: { width: "100%" },
          }),
        },
      ],
    },
    MuiTextField: {
      defaultProps: {
        variant: "filled" as const,
        margin: "dense" as const,
        size: "small" as const,
        fullWidth: true,
      },
      variants: [
        {
          props: {},
          style: ({ theme }: { theme: Theme }) => ({
            [theme.breakpoints.down("sm")]: { width: "100%" },
          }),
        },
      ],
    },
    MuiFormControl: {
      defaultProps: {
        variant: "filled" as const,
        margin: "dense" as const,
        size: "small" as const,
        fullWidth: true,
      },
    },
    RaSimpleFormIterator: {
      defaultProps: {
        fullWidth: true,
      },
    },
    RaTranslatableInputs: {
      defaultProps: {
        fullWidth: true,
      },
    },
  },
};

export const RazethBaseTheme = (): RaThemeOptions =>
  createTheme({
    cssVariables: {
      cssVarPrefix: "app",
      // nativeColor: true, // Uses CSS color-mix()
      colorSchemeSelector: "class",
    },
    // cssVariables: true,
    // cssVarPrefix: "app", // all vars will start with --app-
    custom: {
      sideImage: getSideImageConfig(),
      meteor: getMeteorConfig(),
      lines: [
        { color: "#FF4500", delay: "0.5s" },
        { color: "#32CD32", delay: "1s" },
        { color: "#1E90FF", delay: "1.5s" },
        { color: "#FFD700", delay: "2s" },
        { color: "#8A2BE2", delay: "2.5s" },
        { color: "#20B2AA", delay: "3s" },
        { color: "#DC143C", delay: "3.5s" },
        { color: "#00FA9A", delay: "4s" },
        { color: "#FF1493", delay: "4.5s" },
        { color: "#00BFFF", delay: "5s" },
      ],
      paper: "#aaaaaa",
    },
    palette: {
      // primary: {
      //   main: "#e1232e",
      //   dark: "#e1232e",
      //   light: "#DC143C",
      //   contrastText: "#fff",
      // },
      // secondary: { main: "#007bff" },
      // error: { main: "#f58700" },
      // warning: { main: "#FFD22B" },
      // info: { main: "#f89696" },
      // success: { main: "#2ece71", contrastText: "#fff" },
      primary: {
        dark: "#ef4444",
        main: "#dc2626",
        light: "#DC143C",
        contrastText: "#fff",
      },
      secondary: { dark: "#2563eb", main: "#3b82f6", contrastText: "#fff" },
      error: { dark: "#f58700", main: "#c26a00", contrastText: "#fff" },
      warning: { light: "#a39124", main: "#827400", dark: "#625700", contrastText: "#fff" },
      // info: { dark: "#9333ea", main: "#7e22ce", contrastText: "#fff" },
      info: { dark: "#6366f1", main: "#4338ca", contrastText: "#fff" },
      success: { dark: "#22c55e", main: "#16a34a", contrastText: "#fff" },
      common: {
        white: "#ffffff",
        whiteChannel: "255 255 255", // Add this
        black: "#000000",
        blackChannel: "0 0 0", // Add this
      },
      // divider: "rgba(0, 0, 0, 0.12)",

      // mode: "dark",
      action: {
        disabled: "rgba(0, 0, 0, 0.3)",
      },
      // background: { default: "#f4f6f8", paper: "#ecf0f3" },
      // background: { default: "#d1d9e6", paper: "#dfeafd" },
      background: { default: "#d3e1f7", paper: "#e0eafd" },
      // background: { default: "#d3e1f7", paper: "#e6e9ef" },
      customShadows: {
        neumorphic: `-7px -7px 15px rgba(255, 255, 255, 1), 7px 7px 15px rgba(174, 174, 192, 0.4)`,
        inset: `inset -5px -5px 10px rgba(255, 255, 255, 1), inset 5px 5px 10px rgba(174, 174, 192, 0.4)`,
        dataTableCard:
          "0 8px 20px rgba(61, 76, 105, 0.18), 0 1px 2px rgba(255, 255, 255, 0.9)",
        dataTableInset:
          "inset 0 1px 0 rgba(255, 255, 255, 0.8), inset 0 0 0 1px rgba(104, 120, 148, 0.12), inset 0 6px 14px rgba(94, 109, 137, 0.08)",
        circleWell:
          // "inset 6px 6px 15px rgba(163, 177, 198, 0.5), inset -6px -6px 15px rgba(255, 255, 255, 1)",
          "-7px -7px 15px rgba(255,255,255,1), 7px 7px 15px rgba(174, 174, 192, 0.75)",
        // "-8px -8px 16px #ffffff, 8px 8px 16px #b8bcc2",
      },
      dynamic: {
        background: "#211111",
      },
      card: "#adc4eb", // White for dark mode
      // background: {
      //   default: mode === "dark" ? "#121212" : "#f4f6f8",
      //   paper: mode === "dark" ? "#1e1e1e" : "#ffffff",
      // },
      // text: { primary: "#ffffff", secondary: "#aaaaaa" },
      passwordStrength: ["#aaaaaa", "#e76f51", "#f58700", "#0668d1", "#4caf50"],
      link: {
        hover: "#b91c1c",
      },
    },
    // colorSchemes: {
    //   light: true, // MUI's default mode
    //   dark: true,
    // },
    // Move ALL mode-specific colors here
    // colorSchemes: {
    //   light: {
    //     palette: {
    //       background: {
    //         default: "#f4f6f8",
    //         paper: "#ffffff",
    //       },
    //       text: {
    //         primary: "#1A2027", // Dark text for light mode
    //         secondary: "#3E5060",
    //       },
    //     },
    //   },
    //   dark: {
    //     palette: {
    //       background: {
    //         default: "#121212",
    //         paper: "#1e1e1e",
    //       },
    //       text: {
    //         primary: "#ffffff",
    //         secondary: "#aaaaaa",
    //       },
    //     },
    //   },
    // },
    // ── colorSchemes: ALL color values go here so MUI generates
    //    the channel variables ──────────────────────────────────────────────────
    colorSchemes: {
      dark: {
        palette: {
          // primary: {
          //   main: "#e1232e",
          //   dark: "#e1232e",
          //   light: "#DC143C",
          //   contrastText: "#fff",
          // },
          // secondary: { main: "#007bff" },
          // error: { main: "#f58700" },
          // warning: { main: "#FFD22B" },
          // info: { main: "#f89696" },
          // success: { main: "#2ece71", contrastText: "#fff" },
          primary: {
            main: "#ef4444",
            dark: "#dc2626",
            light: "#DC143C",
            contrastText: "#fff",
          },
          secondary: { main: "#2563eb", dark: "#3b82f6", contrastText: "#fff" },
          error: { main: "#f58700", dark: "#c26a00", contrastText: "#fff" },
          warning: { light: "#b3a13d", main: "#857500", dark: "#6b5e00", contrastText: "#fff" },
          // info: { main: "#9333ea", dark: "#7e22ce", contrastText: "#fff" },
          info: { main: "#6366f1", dark: "#4338ca", contrastText: "#fff" },
          success: { main: "#22c55e", dark: "#16a34a", contrastText: "#fff" },
          common: {
            white: "#ffffff",
            whiteChannel: "255 255 255", // Add this
            black: "#000000",
            blackChannel: "0 0 0", // Add this
          },
          action: {
            disabled: "rgba(255, 255, 255, 0.3)",
          },
          background: {
            // default: "#121212",
            // paper: "#1e1e1e",
            default: "#26282b",
            paper: "#31363b",
          },
          // Define custom shadow variables for dark mode
          customShadows: {
            neumorphic:
              "-7px -7px 15px rgba(255, 255, 255, 0.05), 7px 7px 15px rgba(0, 0, 0, 0.5)",
            inset:
              "inset -5px -5px 10px rgba(255, 255, 255, 0.05), inset 5px 5px 10px rgba(0, 0, 0, 0.5)",
            dataTableCard:
              "0 10px 24px rgba(0, 0, 0, 0.38), 0 1px 0 rgba(255, 255, 255, 0.05)",
            dataTableInset:
              "inset 0 1px 0 rgba(255, 255, 255, 0.04), inset 0 0 0 1px rgba(255, 255, 255, 0.05), inset 0 8px 18px rgba(0, 0, 0, 0.20)",
            circleWell:
              // "inset 6px 6px 15px rgba(0, 0, 0, 0.6), inset -6px -6px 15px rgba(255, 255, 255, 0.05)",
              "-7px -7px 15px rgba(255,255,255,0.125), 7px 7px 15px rgba(0, 0, 0, 0.75)",
            // "-8px -8px 16px #4b5563, 8px 8px 16px #111827",
          },
          dynamic: {
            background: "#000",
          },
          text: {
            primary: "#ffffff",
            secondary: "#aaaaaa",
          },
          // divider: "rgba(255, 255, 255, 0.12)",
          card: "#272935", // Black for Dark mode
          link: {
            hover: "#f87171",
          },
        },
      },
      light: {
        palette: {
          // common: {
          //   white: "#ffffff",
          //   whiteChannel: "255 255 255",
          //   black: "#000000",
          //   blackChannel: "0 0 0",
          // },
          background: {
            // default: "#f4f6f8",
            default: "#d1d9e6",
            paper: "#dfeafd",
          },
          // Define custom shadow variables for light mode
          customShadows: {
            neumorphic:
              "-7px -7px 15px rgba(255, 255, 255, 1), 7px 7px 15px rgba(174, 174, 192, 0.4)",
            inset:
              "inset -5px -5px 10px rgba(255, 255, 255, 1), inset 5px 5px 10px rgba(174, 174, 192, 0.4)",
            dataTableCard:
              "0 8px 20px rgba(61, 76, 105, 0.18), 0 1px 2px rgba(255, 255, 255, 0.9)",
            dataTableInset:
              "inset 0 1px 0 rgba(255, 255, 255, 0.8), inset 0 0 0 1px rgba(104, 120, 148, 0.12), inset 0 6px 14px rgba(94, 109, 137, 0.08)",
            circleWell: `
              inset 7px 7px 15px rgba(0, 0, 0, 0.6), 
              inset -7px -7px 15px rgba(255, 255, 255, 0.05)
            `,
          },
          text: {
            primary: "#111111",
            secondary: "#555555",
          },
          card: "#3a3e53", // White for dark mode
        },
      },
    },
    shape: {
      // borderRadius: 50,
    },
    // mixins: {
    //   toolbar: { marginTop: "65px" },
    // },
    breakpoints: {
      values: {
        xs: 0,
        sm: 600,
        md: 900,
        lg: 1200,
        xl: 1536,
      },
    },
    typography: {
      fontFamily: [
        "var(--font-inter)",
        "Helvetica",
        "sans-serif",
        // "var(--font-interkhmerloopless)",
        // "var(--font-google)",
        // "var(--font-interkhmer)",
        // "var(--font-mef1)",
        "var(--font-siemreap)",
        "var(--font-mef2)",
        "var(--font-moul)",
        "var(--font-kantumruy)",
      ].join(","),
      h6: {
        fontFamily: "var(--font-inter), var(--font-mef2), Helvetica, sans-serif",
        fontSize: "1rem",
      },
      h5: {
        fontFamily: "var(--font-mef2)", // Use Moul for headers like "Kingdom of Cambodia"
        fontSize: "1.15rem",
      },
      h4: {
        fontFamily: "var(--font-inter), var(--font-kantumruy), Helvetica, sans-serif",
        fontSize: "1.3rem",
      },
    },
    components: {
      RazethLogin: RazethLoginOptimized,

      // ============================================ //
      // STAR COMPONENTS - MINIMAL OVERRIDES          //
      // ============================================ //
      RazethShootingStar: RazethShootingStarOptimized,
      RazethTwinkleStar: RazethTwinkleStarOptimized,
      RazethMeteor: RazethMeteorOptimized,

      // ============================================ //
      //          SIDE IMAGE - SIMPLIFIED             //
      // ============================================ //
      RazethSideImage: RazethSideImageOptimized,

      // ============================================ //
      //          AVATAR - KEEP ESSENTIALS            //
      // ============================================ //
      RazethAvatar: RazethAvatarOptimized,
      RazethLoginForm: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            // ["& .MuiCardContent-root"]: {
            //   minWidth: 300,
            //   padding: `${props.theme.spacing(0)}`,
            // },
          }),
          content: (props: { theme: Theme }) => ({
            // display: "flex",
            // flexDirection: "column",
            // gap: props.theme.spacing(0),
            // input: {
            //   transition: props.theme.transitions.create("color", {
            //     easing: props.theme.transitions.easing.easeInOut,
            //     duration: props.theme.transitions.duration.short,
            //   }),
            //   "&:focus": {
            //     // color: "#e1232e", // focused
            //     color: props.theme.palette.primary.main, // focused
            //   },
            // },
            // // Apply custom styles to the last child element inside this container
            // "& > :last-child": {
            //   // For example, you could add extra margin to the button
            //   // if it's the last item. Let's override its default top margin.
            //   marginTop: props.theme.spacing(1),
            // },
          }),
          password: (props: { theme: Theme }) => ({
            // display: "flex",
            // flexDirection: "column",
            // width: "100%",
            // gap: props.theme.spacing(0),
          }),
          footer: (props: { theme: Theme }) => ({
            // display: "flex",
            // justifyContent: "space-between",
            // alignItems: "center",
            // fontWeight: 500,
            // marginTop: "-0.5rem",
            // marginBottom: "-0.5rem",
            // width: "100%",
            // gap: props.theme.spacing(0),
          }),
          // button: (props: { theme: Theme }) => ({
          //   marginTop: props.theme.spacing(1),
          //   fontWeight: 700,
          //   fontSize: "1rem",
          //   ["& .MuiSvgIcon-root"]: { margin: props.theme.spacing(0.3) },
          // }),
        },
      },
      RazethAuthForm: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            // ["& .MuiCardContent-root"]: {
            //   minWidth: 300,
            //   padding: `${props.theme.spacing(0)}`,
            // },
          }),
          content: (props: { theme: Theme }) => ({
            // display: "flex",
            // flexDirection: "column",
            // gap: props.theme.spacing(0),
            // input: {
            //   transition: props.theme.transitions.create("color", {
            //     easing: props.theme.transitions.easing.easeInOut,
            //     duration: props.theme.transitions.duration.short,
            //   }),
            //   "&:focus": {
            //     // color: "#e1232e", // focused
            //     color: props.theme.palette.primary.main, // focused
            //   },
            // },
            // // Apply custom styles to the last child element inside this container
            // "& > :last-child": {
            //   // For example, you could add extra margin to the button
            //   // if it's the last item. Let's override its default top margin.
            //   marginTop: props.theme.spacing(1),
            // },
          }),
          password: (props: { theme: Theme }) => ({
            // display: "flex",
            // flexDirection: "column",
            // width: "100%",
            // gap: props.theme.spacing(0),
          }),
          // footer: (props: { theme: Theme }) => ({
          //   display: "flex",
          //   justifyContent: "space-between",
          //   alignItems: "center",
          //   fontWeight: 500,
          //   marginTop: "-0.5rem",
          //   width: "100%",
          //   gap: props.theme.spacing(0),
          // }),
          // button: (props: { theme: Theme }) => ({
          //   marginTop: props.theme.spacing(1),
          //   fontWeight: 700,
          //   ["& .MuiSvgIcon-root"]: {
          //     margin: props.theme.spacing(0.3),
          //     fontSize: 18,
          //   },
          // }),
        },
      },
      RazethValidatedButton: {
        // styleOverrides: {
        //   root: (props: { theme: Theme }) => ({
        //     // fontWeight: 700,
        //     // fontSize: "0.9375rem",
        //     // fontSize: "2.5rem",
        //     button: {
        //       // borderRadius: "2.5rem",
        //       fontWeight: 700,
        //       fontSize: "0.9375rem",
        //       // fontSize: "2.5rem",
        //       // ["& .MuiSvgIcon-root"]: {
        //       //   margin: props.theme.spacing(0.3),
        //       //   // fontSize: 18,
        //       // },
        //     },
        //   }),
        // },
      },
      RazethDivider: {
        // styleOverrides: {
        //   root: (props: { theme: Theme }) => ({
        //     position: "relative",
        //     display: "flex",
        //     alignItems: "center",
        //     marginTop: props.theme.spacing(2),
        //     marginBottom: props.theme.spacing(2),
        //     ["& .MuiDivider-root"]: { flex: 1 },
        //     ["& .MuiTypography-root"]: {
        //       paddingLeft: props.theme.spacing(2),
        //       paddingRight: props.theme.spacing(2),
        //       backgroundColor: props.theme.palette.background.paper,
        //       color: props.theme.palette.text.secondary,
        //     },
        //   }),
        // },
      },
      RazethSocialLogin: {
        styleOverrides: {
          content: (props: { theme: Theme }) => ({
            // button: {
            //   display: "flex",
            //   alignItems: "center",
            //   justifyContent: "center",
            //   gap: props.theme.spacing(1),
            //   width: "100%",
            //   padding: props.theme.spacing(1),
            //   textTransform: "none",
            //   border: `1px solid ${props.theme.palette.divider}`,
            //   transition: props.theme.transitions.create(
            //     ["transform", "background-color"],
            //     {
            //       duration: props.theme.transitions.duration.standard,
            //       easing: props.theme.transitions.easing.easeInOut,
            //     },
            //   ),
            //   "&:hover": {
            //     border: `1px solid ${props.theme.palette.divider}`,
            //     backgroundColor: props.theme.palette.action.hover,
            //     transform: "scale(1.05)", // enlarge smoothly
            //     boxShadow: props.theme.shadows[3],
            //   },
            //   "& svg": {
            //     width: props.theme.spacing(2),
            //     height: props.theme.spacing(2),
            //   },
            // },
          }),
        },
      },
      RazethSocialButton: {
        styleOverrides: {
          label: (props: { theme: Theme }) => ({
            // fontWeight: "500",
            // display: "none", // Hide by default
            // [props.theme.breakpoints.up("sm")]: {
            //   display: "block", // This applies for 'sm' and larger breakpoints
            // },
          }),
        },
      },
      RazethAuthNavigation: {
        // styleOverrides: {
        //   root: (props: { theme: Theme }) => ({
        //     display: "flex",
        //     alignItems: "center",
        //     justifyContent: "center",
        //     gap: props.theme.spacing(0.5), // The space is now handled by the gap property
        //     textAlign: "center",
        //     marginTop: props.theme.spacing(2),
        //     color: props.theme.palette.text.secondary,
        //     button: {
        //       textTransform: "uppercase",
        //       display: "inline-flex",
        //       alignItems: "center",
        //       svg: {
        //         marginLeft: props.theme.spacing(0.5),
        //         fontSize: "1rem",
        //       },
        //     },
        //   }),
        // },
      },
      RazethFooter: {
        // styleOverrides: {
        //   root: (props: { theme: Theme }) => ({
        //     textAlign: "center",
        //     marginTop: props.theme.spacing(1),
        //     color: props.theme.palette.text.secondary,
        //     position: "relative",
        //     ["& .MuiTypography-root"]: {
        //       marginTop: props.theme.spacing(0.5),
        //       fontSize: "0.75rem",
        //       display: "flex",
        //       alignItems: "center",
        //       justifyContent: "center",
        //       gap: props.theme.spacing(0.5), // The space is now handled by the gap property
        //       a: {
        //         margin: props.theme.spacing(0),
        //         display: "inline-flex",
        //         alignItems: "center",
        //       },
        //       "& > :last-child::after": {
        //         color: props.theme.palette.text.secondary,
        //         textDecoration: "none",
        //         marginLeft: props.theme.spacing(-0.5),
        //         content: '"."',
        //       },
        //       "& > :last-child:hover::after": {
        //         textDecoration: "none",
        //       },
        //     },
        //   }),
        // },
      },

      /***** MUI's COMPONENTs *****/
      MuiAppBar: {
        styleOverrides: {
          root: ({ theme }) => ({
            // backgroundColor: "#c40316", // Customize the AppBar background color
            backgroundColor: "#e1232e", // Customize the AppBar background color
            // backgroundImage: "linear-gradient(45deg, #190a05 0%, #870000 100%)",
            color: theme.vars.palette.common.white,
            // Optional: apply a different background image/color for light mode
            // ...(props.theme.palette.mode === "light" && {
            //   // Shorthand prevents the dark-mode elevation overlay bleeding in
            // background: `linear-gradient(45deg, rgb(187, 17, 17) 0%, #820000 100%)`,
            //   backgroundColor: `blue`,
            //   backgroundImage: "none",
            //   color: props.theme.palette.text.primary,
            // }),
            // // Apply the background image specifically for dark mode
            // ...(props.theme.palette.mode === "dark" && {
            //   // Shorthand resets backgroundColor + backgroundImage together
            // backgroundImage: `linear-gradient(45deg, ${theme.vars.palette.background.paper} 0%, ${theme.vars.palette.error.main} 50%, #870000 100%)`,
            backgroundImage: `linear-gradient(45deg, #870000 0%, ${theme.vars.palette.error.main} 50%, ${theme.vars.palette.background.paper} 100%)`,
            borderBottom: `1px solid ${theme.alpha(theme.vars.palette.text.primary, 0.125)}`,
            // backgroundImage: `linear-gradient(45deg, #190a05 0%, #870000 100%)`,
            //   backgroundColor: "red",
            //   color: props.theme.palette.text.primary,
            // }),
            ...theme.applyStyles("dark", {
              color: theme.vars.palette.text.primary,
              // backgroundImage: `linear-gradient(45deg, #1e1e1e 0%, #870000 100%)`,
              backgroundImage: `linear-gradient(45deg, ${theme.vars.palette.background.paper} 0%, ${theme.vars.palette.error.main} 50%, #870000 100%)`,
            }),
          }),
          // colorPrimary: ({ theme }: { theme: Theme }) => ({
          //   ...(theme.palette.mode === "light" && {
          //     backgroundColor: theme.palette.primary.main,
          //     backgroundImage: "none",
          //   }),
          //   ...(theme.palette.mode === "dark" && {
          //     backgroundColor: "#481dac",
          //     // background: `linear-gradient(45deg, #190a05 0%, #870000 100%)`,
          //   }),
          // }),
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            "&.shake span": {
              animation: `${shake} 0.5s ease-in-out`,
              display: "inline-block",
              position: "relative",
            },
            "&.Mui-disabled": {
              cursor: "not-allowed",
            },
          }),
        },
      },
      MuiTextField: {
        defaultProps: {
          variant: "outlined",
        },
        // styleOverrides: {
        //   root: {
        //     // Use this to ensure the container itself has the radius
        //     "& .MuiOutlinedInput-root": {
        //       borderRadius: 50,
        //     },
        //   },
        // },
      },
      MuiFormControl: {
        styleOverrides: {
          root: {
            marginTop: "0.5em",
            marginBottom: "0.5em",
            // textAlign: "center",
            // label: {
            //   display: "flex",
            //   justifyContent: "center" /* Centers horizontally */,
            //   alignItems: "center" /* Centers vertically */,
            //   textAlign: "center",
            //   width: "100%",
            // },
          },
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: {
            marginTop: "0.5em",
            marginBottom: "-0.5em",
            "&.hideHelper": {
              lineHeight: "0",
              marginTop: "0",
              marginBottom: "0",
            },
            "&.showHelper": {
              marginTop: "0.5em",
            },
            "&.Mui-error": {
              marginBottom: "-0.5em", // Negative margin adjustment
              marginTop: "0.5em",
            },
          },
        },
      },
      MuiTypography: {
        styleOverrides: {
          root: {
            fontFamily: [
              "var(--font-inter)",
              "Helvetica",
              "sans-serif",
              "var(--font-interkhmerloopless)",
              "var(--font-google)",
              "var(--font-interkhmer)",
              "var(--font-mef1)",
              "var(--font-mef2)",
              "var(--font-siemreap)",
              "var(--font-moul)",
            ].join(","),

            // h4: {
            //   fontFamily: "--fonts-moul",
            // },
            // h3: {
            //   fontFamily: "--fonts-moul",
            // },
            // h2: {
            //   fontFamily: "--fonts-moul",
            // },
            // h1: {
            //   fontFamily: "--fonts-moul",
            // },
            // "&.MuiTypography-caption": {},
            "&.MuiTypography-body1": {
              fontSize: "0.875rem",
            },
          },
          h6: {
            fontFamily: [
              "var(--font-inter)",
              "var(--font-moul)",
              "var(--font-google)",
              "Helvetica",
              "sans-serif",
            ].join(","),
          },
          h5: {
            fontFamily: [
              "var(--font-inter)",
              "Helvetica",
              "sans-serif",
              "var(--font-moul)",
            ].join(","),
          },
          h4: {
            fontFamily: [
              "var(--font-inter)",
              "var(--font-kantumruy)",
              "Helvetica",
              "sans-serif",
            ].join(","),
            fontWeight: "inherit",
          },
        },
      },
      MuiInputBase: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            borderRadius: "var(--app-border-radius)",
            "&.Mui-focused .MuiSvgIcon-root": {
              color: props.theme.palette.primary.main,
              borderRadius: "var(--app-border-radius)",
            },
            "&.Mui-error .MuiSvgIcon-root": {
              color: props.theme.palette.error.main,
            },
          }),
        },
      },
      MuiFilledInput: {
        styleOverrides: {
          root: {
            borderRadius: "var(--app-border-radius)",
            backgroundColor: "rgba(0, 0, 0, 0.04)",
            "&$disabled": {
              backgroundColor: "rgba(0, 0, 0, 0.04)",
            },
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            borderRadius: "var(--app-border-radius)",
            "&.Mui-focused .MuiSvgIcon-root": {
              color: props.theme.palette.primary.main,
            },
            "&.Mui-error .MuiSvgIcon-root": {
              color: props.theme.palette.error.main,
            },
            // TARGET THE INPUT TEXT COLOR HERE
            "&.Mui-focused.Mui-error": {
              // Target the actual input element inside the root
              "& .MuiOutlinedInput-input": {
                color: props.theme.palette.error.main,
                // Use WebkitTextFillColor to ensure compatibility with some browser defaults
                WebkitTextFillColor: props.theme.palette.error.main,
              },
            },
            // Targets the root container when disabled
            "&.Mui-disabled": {
              backgroundColor: "#7974745c",
              // 1. Set cursor for standard TextFields
              pointerEvents: "auto",
              cursor: "not-allowed",
              // Styles the inner input text
              "& .MuiOutlinedInput-input": {
                WebkitTextFillColor: "#666666",
                cursor: "not-allowed",
              },
              // 2. Set cursor specifically for Select components
              "& .MuiSelect-select": {
                cursor: "not-allowed",
              },
              // Styles the border
              "& .MuiOutlinedInput-notchedOutline": {
                // borderColor: "rgba(0, 0, 0, 0.12) !important",
              },
              // 3. Ensure the border doesn't react to hover
              "&:hover .MuiOutlinedInput-notchedOutline": {
                borderColor: "rgba(0, 0, 0, 0.12) !important",
              },
            },
          }),
          notchedOutline: {
            /**
             * Keep the physical fieldset radius consistent even when a
             * specialized input changes the root radius. In particular,
             * multiline description fields should read as rounded panels,
             * not oversized capsules.
             */
            borderRadius: "calc(3 * var(--app-spacing))",
          },
        },
      },
      // MuiDateCalendar: {
      //   styleOverrides: {
      //     root: {
      //       borderRadius: 50,
      //     },
      //   },
      // },
      MuiButtonBase: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            "&.MuiButton-root": {
              color: props.theme.vars.palette.text.primary,
            },
          }),
        },
      },
      MuiLink: {
        styleOverrides: {
          root: ({ theme }) => ({
            color: theme.vars.palette.primary.main,
            textDecoration: "none",
            transition: theme.transitions.create(["color"], {
              duration: theme.transitions.duration.short, // Fast, natural UI response (~250ms)
            }),
            "&:hover": {
              cursor: "pointer",
              textDecoration: "underline",
              textUnderlineOffset: theme.spacing(0.5),
              // color: "#9d1820ff",
              color: theme.vars.palette.link.hover,
            },
          }),
        },
      },
      // MuiCheckbox: {
      //   // defaultProps: {
      //   //   // Swap default square icons with rounded icons theme-wide
      //   //   icon: <RadioButtonUncheckedIcon />,
      //   //   checkedIcon: <CheckCircleIcon />,
      //   //   indeterminateIcon: <IndeterminateCheckBoxIcon />,
      //   // },
      //   styleOverrides: {
      //     root: ({ theme }) => ({
      //       // Add global styling like padding or base colors here
      //       borderRadius: "50%",
      //       // '&.Mui-checked': {
      //       //   // Target checked state globally if needed
      //       // },
      //     }),
      //   },
      // },
      MuiCssBaseline: {
        styleOverrides: (theme) => globalStyles(theme),
      },
      MuiCard: {
        styleOverrides: {
          root: {
            "&.MuiBox-root": {
              margin: "0px",
            },
          },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: ({ theme }) => ({
            height: 5,
            borderRadius: 5,
          }),
        },
      },
      MuiTable: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            backgroundColor: props.theme.vars.palette.background.default, // Set your default table background
          }),
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            // Chain the class twice to increase specificity weight
            "&.MuiTableRow-root.MuiTableRow-root": {
              backgroundColor: props.theme.vars.palette.background.paper,
            },
            "&.MuiTableRow-root": {
              '& td[data-pinned="true"]': {
                "&:before": {
                  backgroundColor: props.theme.vars.palette.background.paper,
                },
              },
            },
          }),
          head: (props: { theme: Theme }) => ({
            backgroundColor: props.theme.vars.palette.background.paper, // Set your default table row background
          }),
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            // backgroundColor: props.theme.vars.palette.background.default, // Set your default table header background
            // Targets cells specifically within the header
            '& .MuiTableCell-root[data-pinned="true"]:before': {
              backgroundColor: props.theme.vars.palette.background.default,
              opacity: 1, // Ensures it's not semi-transparent
              backdropFilter: "none",
            },
          }),
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: (props: { theme: Theme }) => ({
            backgroundColor: props.theme.vars.palette.background.paper, // Set your default table header background
            borderBottom: `1px solid ${props.theme.alpha(props.theme.vars.palette.text.primary, 0.125)}`,
            // Targets TableCell specifically when it is a 'head' cell
            "&.MuiTableCell-head": {
              backgroundColor: props.theme.vars.palette.background.default,
            },
            "&.MuiTableCell-body": {
              backgroundColor: props.theme.vars.palette.background.paper,
            },
            '[data-pinned="true"]:before': {
              backgroundColor: props.theme.vars.palette.background.paper,
            },
          }),
          head: (props: { theme: Theme }) => ({
            backgroundColor: props.theme.vars.palette.background.default, // Specific background for header cells
            color: props.theme.vars.palette.text.primary,
            // Targets the specific internal MRT class
            // "& .Mui-TableHeadCell-Content": {
            //   backgroundColor: props.theme.vars.palette.background.default, // Specific background for header cells
            //   color: props.theme.vars.palette.text.primary,
            // },
            // You can also target the label and actions specifically
            // "& .Mui-TableHeadCell-Content-Labels": {
            //   fontWeight: "bold",
            // },
          }),
        },
      },
      MuiTableSortLabel: {
        styleOverrides: {
          root: ({ theme }) => ({
            // 1. Target the icon specifically to beat the library's !important
            "&.MuiTableSortLabel-root .MuiTableSortLabel-icon": {
              color: `${theme.vars.palette.text.secondary} !important`,
              // opacity: 0.5, // Default opacity for inactive icons
            },
            // // 2. Target the active state icon
            // "&.Mui-active .MuiTableSortLabel-icon": {
            //   color: `${theme.vars.palette.primary.main} !important`,
            //   opacity: 1,
            // },
            // // 3. Optional: Hover state for the icon
            // "&:hover .MuiTableSortLabel-icon": {
            //   opacity: 0.8,
            // },
          }),
        },
      },
      MuiMenu: {
        styleOverrides: {
          // Target the 'list' slot specifically
          // list: ({ theme }) => ({
          //   // Double class to increase specificity without !important
          //   "&.MuiMenu-list": {
          //     backgroundColor: theme.vars.palette.background.paper,
          //   },
          // }),
          paper: ({ theme }) => ({
            backgroundColor: theme.vars.palette.background.paper,
            "& .MuiMenu-list": {
              backgroundColor: "inherit", // Force the list to follow the paper color
            },
          }),
        },
      },
    },
  });

// Merge custom base theme with defaults const
export const darkTheme: RaThemeOptions = deepmerge(
  defaultThemeInvariants,
  RazethBaseTheme(),
);

export const lightTheme = deepmerge(defaultTheme, {
  palette: {
    primary: red,
    secondary: blue,
    error: {
      main: "#ffa000",
      light: "#f58700",
      dark: "#FFD22B",
    },
    warning: {
      main: "#ffa000", // Custom color for warning
    },
    success: {
      main: "#079e0f", // Custom color for success
    },
  },

  components: {
    ...standardizedFormComponents,
    MuiTextField: {
      defaultProps: {
        variant: "outlined",
      },
    },
    MuiFormControl: {
      defaultProps: {
        variant: "outlined",
      },
    },
    MuiFilledInput: {
      styleOverrides: {
        root: {
          backgroundColor: "rgba(0, 0, 0, 0.04)",
          "&$disabled": {
            backgroundColor: "rgba(0, 0, 0, 0.04)",
          },
        },
      },
    },
  },
});

export const darkTheme1 = deepmerge(defaultDarkTheme, {
  palette: {
    primary: {
      mode: "dark",

      main: "#e60023",
      contrastText: "#fff",
    },
    secondary: { main: "#03dac6" },
    text: { primary: "#ffffff", secondary: "#aaaaaa" },
    background: { default: "#313131" },
  },
  components: {
    MuiTextField: {
      defaultProps: {
        variant: "outlined",
      },
    },
    MuiFormControl: {
      defaultProps: {
        variant: "outlined",
      },
    },
    MuiFilledInput: {
      styleOverrides: {
        root: {
          backgroundColor: "rgba(0, 0, 0, 0.04)",
          "&$disabled": {
            backgroundColor: "rgba(0, 0, 0, 0.04)",
          },
        },
      },
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: (props: { theme: Theme }) => ({
          borderColor: props.theme.palette.error.main,
          "&.Mui-focused .MuiInputAdornment-root .MuiSvgIcon-root": {
            color: (theme: Theme) => theme.palette.primary.main,
          },
          "&.Mui-focused .MuiSvgIcon-root": {
            color: props.theme.palette.primary.main,
          },
          "&.Mui-error .MuiSvgIcon-root": {
            color: props.theme.palette.error.main,
          },
          // TARGET THE INPUT TEXT COLOR HERE
          "&.Mui-focused.Mui-error": {
            // Target the actual input element inside the root
            "& .MuiOutlinedInput-input": {
              color: props.theme.palette.error.main,
              // Use WebkitTextFillColor to ensure compatibility with some browser defaults
              WebkitTextFillColor: props.theme.palette.error.main,
            },
          },
        }),
      },
    },
  },
});
