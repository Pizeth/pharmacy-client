"use client";
import type { ReactNode } from "react";
import { ResourceBadge as Chip } from "@/components/Tables/ResourceBadge";
import { UserAccountStatus, UserEmailVerificationBadge } from "./UserAccountStatus";
import NextLink from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertTitle, Button, Divider, Link, Stack, Typography } from "@mui/material";
import { PersonOutlined, AccountCircleOutlined, VpnKeyOutlined, LoginOutlined, Fingerprint, BadgeOutlined, ShareOutlined, DeleteOutlined, LinkOutlined, LinkOffOutlined } from "@mui/icons-material";
import { RecordCard, RecordFacts } from "@/components/Tables/ResourceRecordPage";
import * as S from "@/components/Tables/resourceRecordStyles";
import { formatAdminDate } from "@/lib/utils/adminDate";
import { socialApi } from "../social/api";
import { RoleBadge, getAccountProviderLabel } from "./UserIdentity";
import { SocialProfileLinks } from "./SocialProfileLinks";
import { UserProfileHeader } from "./UserProfileHeader";
import { usersApi, type AdminUserDetail } from "./api";

function UserProfileContact({ user }: { user: AdminUserDetail }) {
  const name = user.profile ? `${user.profile.firstName} ${user.profile.lastName}`.trim() : null;
  return <RecordCard title="Profile & contact" icon={<PersonOutlined />} description="Personal details attached to the account.">
        {user.profile ? <><RecordFacts items={[{ label: "Full name", value: name || "Not set" }, { label: "Phone", value: user.profile.phone || "Not set" }, { label: "Profile email", value: user.profile.email || "Not set" }]} /><div><Typography component="h3" variant="subtitle2">Biography</Typography><S.Prose variant="body2" color="text.secondary">{user.profile.bio || "No biography has been provided."}</S.Prose></div></> : <Alert severity="info">No profile linked to this user.</Alert>}
      </RecordCard>;
}

function ConnectedAccount({ account }: { account: AdminUserDetail["accounts"][number] }) {
  return <S.ListItem>
    <S.Badges><Chip color="info" size="small" icon={<LoginOutlined />} label={getAccountProviderLabel(account.providerId)} /></S.Badges>
    <RecordFacts items={[{ label: "Connected", value: account.createdAt ? formatAdminDate(account.createdAt) : "Date not provided" }]} />
  </S.ListItem>;
}

function UserConnectedAccounts({ user }: { user: AdminUserDetail }) {
  const numericId = Number(user.id);
  const profiles = useQuery({ queryKey: ["admin-social", "user-profiles", user.id], queryFn: ({ signal }) => socialApi.profiles(numericId, signal), enabled: Number.isSafeInteger(numericId) && numericId > 0, retry: false });
  return <>
      <RecordCard title="Connected sign-in accounts" icon={<VpnKeyOutlined />} description="Registered authentication connections. Passwords and provider tokens are never shown here.">
        {user.accounts.length ? <S.List>{user.accounts.map(account => <ConnectedAccount key={account.id} account={account} />)}</S.List> : <Typography color="text.secondary">No linked accounts.</Typography>}
      </RecordCard>
      <RecordCard title="Social profiles" icon={<ShareOutlined />} description="Public profile links associated with this account, separate from sign-in connections.">
        {profiles.isLoading ? <Typography data-record-print-pending color="text.secondary">Loading social profiles...</Typography> : profiles.error ? <Alert severity="warning" action={<Button onClick={() => { profiles.refetch().catch(console.error); }}>Retry</Button>}>Social profiles could not be loaded.</Alert> : profiles.data?.length ? <SocialProfileLinks profiles={profiles.data} /> : <Typography color="text.secondary">No social profiles recorded.</Typography>}
      </RecordCard>
  </>;
}

function UserSecurityActions({ userId, children }: { userId: string; children?: ReactNode }) {
  return <Stack spacing={1} component="section" aria-label="Security actions">
          <Divider />
          <Typography component="h3" variant="subtitle2">Security actions</Typography>
          {children}
          <Button component={NextLink} href={`/admin/users/delete/${encodeURIComponent(userId)}`} variant="outlined" color="primary" startIcon={<DeleteOutlined />}>Delete user</Button>
        </Stack>;
}

function useRecordMetadata(id: string) {
  return useQuery({ queryKey: ["admin-users", "record-metadata", id], queryFn: () => usersApi.get(id), retry: false });
}

type MetadataProps = { user: AdminUserDetail; metadata: ReturnType<typeof useRecordMetadata> };

function UserRecordInformation({ metadata, user }: MetadataProps) {
  const createdAt = metadata.data?.createdAt ?? user.createdAt;
  const updatedAt = metadata.data?.updatedAt ?? user.updatedAt;
  return (
      <RecordCard title="Record information">
        <RecordFacts items={[{ label: "Created", value: createdAt ? formatAdminDate(createdAt) : "Date not provided" }, { label: "Last updated", value: updatedAt ? formatAdminDate(updatedAt) : "Date not provided" }]} />
        {metadata.isLoading && <Typography data-record-print-pending variant="caption" color="text.secondary">Loading account metadata...</Typography>}
        {metadata.error && <Alert severity="warning" action={<Button onClick={() => { metadata.refetch().catch(console.error); }}>Retry</Button>}>Additional account metadata could not be loaded.</Alert>}
      </RecordCard>
  );
}

function UserBanDetails({ metadata, user }: MetadataProps) {
  const banReason = metadata.data?.banReason === undefined ? user.banReason : metadata.data.banReason;
  const banExpires = metadata.data?.banExpires === undefined ? user.banExpires : metadata.data.banExpires;
  return (
    <Alert severity="error" variant="outlined" aria-label="Account banned">
      <AlertTitle>Account banned</AlertTitle>
      <RecordFacts items={[
        { label: "Ban reason", value: banReason?.trim() || (metadata.isLoading ? "Loading reason…" : metadata.error ? "Reason unavailable" : "No reason provided") },
        { label: "Ban expires", value: banExpires ? formatAdminDate(banExpires) : metadata.isLoading ? "Loading expiry…" : metadata.error ? "Expiry unavailable" : "No expiry recorded" },
      ]} />
    </Alert>
  );
}

export function UserRecordContent({ user, isSelf, canManageRole, accountActions, securityActions }: {
  readonly user: AdminUserDetail;
  readonly isSelf: boolean;
  readonly canManageRole: boolean;
  readonly accountActions?: ReactNode;
  readonly securityActions?: ReactNode;
}) {
  const metadata = useRecordMetadata(user.id);
  const verified = <UserEmailVerificationBadge verified={user.emailVerified} />;
  const profileStatus = <Chip size="small" color={user.profile ? "info" : "default"} icon={user.profile ? <LinkOutlined /> : <LinkOffOutlined />} label={user.profile ? "Linked" : "Not linked"} />;
  const main = <S.Main>
      <RecordCard title="Account identity" icon={<Fingerprint />} description="Account identity and sign-in status."><RecordFacts items={[{ label: "Username", value: user.username || "Not set" }, { label: "Display name", value: user.name }, { label: "Email address", value: <Link href={`mailto:${encodeURIComponent(user.email)}`}>{user.email}</Link> }, { label: "Account status", value: <UserAccountStatus user={user} /> }]} /></RecordCard>
      <UserProfileContact user={user} />
      <UserConnectedAccounts user={user} />
    </S.Main>;
  const aside = <S.Aside data-record-sidebar>
      <RecordCard title="Role & access" icon={<BadgeOutlined />}><S.Badges><RoleBadge role={user.userRole} fallback={user.role} /></S.Badges><S.Prose variant="body2" color="text.secondary">{user.userRole?.description || "No role description is available."}</S.Prose><RecordFacts items={[{ label: "Authentication role", value: user.role || "Not specified" }]} />{canManageRole && user.userRole && <Button component={NextLink} href={`/admin/roles/${user.userRole.id}`}>View role & permissions</Button>}</RecordCard>
      {(accountActions || !isSelf) && <RecordCard title="Account administration">
        {accountActions}
        {!isSelf && <UserSecurityActions userId={user.id}>{securityActions}</UserSecurityActions>}
      </RecordCard>}
      <UserRecordInformation metadata={metadata} user={user} />
    </S.Aside>;
  return <>
    <UserProfileHeader user={user} isSelf={isSelf} />
    {user.banned && <UserBanDetails metadata={metadata} user={user} />}
    <RecordCard title="Account overview" icon={<AccountCircleOutlined />}><RecordFacts inline items={[{ label: "Connected sign-in accounts", value: user.accounts.length }, { label: "Email verification", value: verified }, { label: "Profile", value: profileStatus }]} /></RecordCard>
    <S.Layout>{main}{aside}</S.Layout>
  </>;
}
