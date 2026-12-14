import { BlockOutlined, ErrorOutlined, HourglassEmptyOutlined, MarkEmailUnreadOutlined, VerifiedOutlined } from "@mui/icons-material";
import { ResourceBadge, ResourceStatusBadge } from "@/components/Tables/ResourceBadge";
import type { AdminUser } from "./api";

export function UserAccountStatus({ user }: {
  readonly user: Pick<AdminUser, "banned" | "emailVerified" | "isLinked" | "role">;
}) {
  if (user.banned) {
    return <ResourceBadge size="small" color="error" label="Banned" icon={<BlockOutlined />} />;
  }
  if (user.role !== "sys-admin" && user.emailVerified === false) {
    return <ResourceBadge size="small" color="error" label="Email not verified" icon={<MarkEmailUnreadOutlined />} />;
  }
  if (user.role !== "sys-admin" && user.isLinked !== true) {
    return <ResourceBadge size="small" color="warning" label="Pending ID verification" icon={<HourglassEmptyOutlined />} />;
  }
  return <ResourceStatusBadge active />;
}

export function UserEmailVerificationBadge({ verified }: { readonly verified?: boolean }) {
  const label = verified ? "Email verified" : "Email not verified";
  return <ResourceBadge role="img" data-icon-only="true" color={verified ? "success" : "warning"}
    aria-label={label} title={label} icon={verified ? <VerifiedOutlined /> : <ErrorOutlined />} />;
}
