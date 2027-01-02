import { StyleComponent } from "@/types/classKey";
import { Theme } from "@emotion/react";
import { ButtonProps, SxProps } from "@mui/material";
import { CSSProperties, HtmlHTMLAttributes, MouseEventHandler, ReactNode } from "react";
import { Meteor, MeteorConfig, MeteorState } from "./theme.interface";
import { extend } from "lodash";
import { Field } from "react-hook-form";
import { AuthAction, FieldStatus } from "@/types/auth";

export interface LoginParams {
  // For form login
  credential?: string;
  password?: string;
  // For OIDC callback
  token?: string;
  // Other params
  [key: string]: unknown;
}

export interface SignUpParams extends LoginParams {
  confirmPassword?: string;
  agreeToTerms?: boolean;
}

export interface AuthTokens {
  accessToken?: string;
  refreshToken?: string;
  idToken?: string;
  expiresAt?: number;
}

export interface LoginProps extends HtmlHTMLAttributes<HTMLDivElement> {
  // Content: MUIStyledCommonProps<Theme>;
  // Card: MUIStyledCommonProps<Theme>;
  // Avatar: MUIStyledCommonProps<Theme>;
  effect?: ReactNode;
  avatarIcon?: ReactNode;
  backgroundImage?: string;
  image?: ReactNode;
  sideImage?: ReactNode;
  children?: ReactNode;
  divider?: ReactNode;
  social?: ReactNode;
  authNavigationLinks?: ReactNode;
  // enableTabs?: boolean; // New prop to enable tab mode
  // defaultTab?: "login" | "signup"; // New prop to set default tab
  enableToggle?: boolean; // Enable link-based toggle
  defaultMode?: AuthAction;
  // onSignUp?: (data: any) => void | Promise<void>;
  footer?: ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
  variant?: "compact" | "full";
  src?: string;
  alt?: string;
  heading?: string;
}

// export interface LoginFormProps {
//   content?: StyleComponent;
//   password?: StyleComponent;
//   footer?: StyleComponent;
//   formButton?: StyleComponent;
//   redirectTo?: string;
//   className?: string;
//   sx?: SxProps<Theme>;
//   children?: React.ReactNode;
//   forgotPassword?: string;
//   forgotPasswordUrl?: string;
// }

export interface AvatarProps extends HtmlHTMLAttributes<HTMLDivElement> {
  avatarIcon?: ReactNode;
  src?: string;
  //   backgroundImage?: string;
  //   children?: ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export interface SideImageProps extends HtmlHTMLAttributes<HTMLDivElement> {
  circle?: ReactNode;
  logo?: ReactNode;
  src?: string;
  circleSize?: string; // e.g. "33%", "200px"
  circleColor?: string; // e.g. "#1e40af", "red", "var(--mui-palette-primary-main)"
  logoOffset?: string; // e.g. "2%", "8px"
  className?: string;
  sx?: SxProps<Theme>;
}

export interface DividerProps extends HtmlHTMLAttributes<HTMLDivElement> {
  className?: string;
  title?: string;
  sx?: SxProps<Theme>;
}

export interface SocialLoginProps extends HtmlHTMLAttributes<HTMLDivElement> {
  allowTelegramSignup?: boolean;
  className?: string;
  children?: ReactNode;
  sx?: SxProps<Theme>;
}

// export interface SocialButtonProps extends ButtonProps /*ExtendButtonBase<ButtonTypeMap> & ButtonOwnProps */ {
export interface SocialButtonProps extends Omit<HtmlHTMLAttributes<HTMLDivElement>, "onClick"> /*ExtendButtonBase<ButtonTypeMap> & ButtonOwnProps */ {
  placeholder?: boolean;
  className?: string;
  icon?: ReactNode;
  label?: string;
  preText?: string;
  href?: string;
  size?: "small" | "medium" | "large";
  variant?: "text" | "outlined" | "contained";
  buttonType?: "button" | "iconButton";
  disabled?: boolean;
  sx?: SxProps<Theme>;
  children?: ReactNode;
  onClick?: MouseEventHandler<HTMLElement>;
}

export interface AuthNavigationProps extends HtmlHTMLAttributes<HTMLDivElement> {
  mode?: AuthAction; // Receives state from parent
  onToggle?: () => void; // Toggle handler from parent
  className?: string;
  message?: string;
  title?: string;
  icon?: ReactNode;
  sx?: SxProps<Theme>;
}

export interface FooterProps extends HtmlHTMLAttributes<HTMLDivElement> {
  className?: string;
  description?: string;
  termsOfService?: string;
  termsOfServiceUrl?: string;
  privacyPolicy?: string;
  privacyPolicyUrl?: string;
  copyright?: string;
  ampersand?: string;
  sx?: SxProps<Theme>;
}

export interface IconProps extends HtmlHTMLAttributes<SVGElement> {
  className?: string;
}

// Main MeteorShower component with props interface
export interface MeteorShowerProps extends Meteor {
  // configs?: MeteorConfig[];
  // interval?: number;
  // enabled?: boolean;
  className?: string;
  sx?: SxProps<Theme>;
}

export interface MeteorElementProps {
  meteor: MeteorState;
  containerHeight: number;
}

export interface EffectProps {
  shootingStarCount: number;
  twinkleStarCount: number;
  // shootingStarClass: string;
  // twinkleClass: string;
  // meteorEnabled?: boolean;
  // meteorVariant?: MeteorVariant;
  // customMeteorConfig?: Omit<MeteorShowerProps, "sx" | "className">;
  customMeteorConfig?: Meteor;
}

export interface MeteorVariables extends CSSProperties {
  "--m-left"?: string | number;
  "--m-top"?: string | number;
  "--m-z"?: number;
  "--m-transform"?: string;
  "--m-duration"?: string;
}

export interface ValidationState {
  message: string;
  status: "error" | "success" | "loading" | "idle" | "required" | "cancelled";
  // status: FieldStatus;
}

export interface PasswordResult extends ValidationState {
  score: number;
  warning?: string; // For the "required" or "regex" sync errors
  isPwned: boolean; // Specific flag for pwned check
}

export interface AuthProvidersConfig {
  base: string[];
  social: string[];
  generic: string[];
}
