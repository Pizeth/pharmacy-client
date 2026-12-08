export interface TurnstileProps {
  siteKey: string;
  resetVersion?: number;
  /** Synchronous guard for an authentication attempt that has reserved a token. */
  isSubmitting?: () => boolean;
  /** Duration of each theme transition step, in milliseconds. */
  fadeDuration?: number;
  onSuccess: (token: string) => void;
  onExpire?: () => void;
  onError?: () => void;
}
