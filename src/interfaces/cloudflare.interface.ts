export interface TurnstileProps {
  siteKey: string;
  resetVersion?: number;
  onSuccess: (token: string) => void;
  onExpire?: () => void;
  onError?: () => void;
}
