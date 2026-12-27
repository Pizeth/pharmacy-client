// src/lib/auth-client.ts
import { createAuthClient } from "better-auth/react";
import {
  usernameClient,
  twoFactorClient,
  multiSessionClient,
  oneTapClient,
  adminClient,
  jwtClient, // 👈 add this — it adds role to the inferred type
} from "better-auth/client/plugins";
import { createSentinelClientPlugin } from "@/lib/auth/sentinelClient";

import { passkeyClient } from "@better-auth/passkey/client";
import { API_URL, TOKEN_KEY } from "@/types/constants";
import { beginLoginAttempt, isLoginRequest, reportLoginFailure, reportLoginResponse, shouldReportLoginError } from "@/lib/auth/loginFeedback";

export const authClient = createAuthClient({
  // 👆 Just the origin — Better Auth appends /api/auth internally
  baseURL: API_URL, // 👈 talk directly to NestJS, not through the proxy
  // baseURL:
  //   typeof window !== "undefined"
  //     ? window.location.origin // 👈 same origin as Next.js
  //     : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:8080",
  // // 👆 Now points to Next.js itself — cookies land on localhost:8080
  cookiePolicy: "cross-origin",
  fetchOptions: {
    credentials: "include", // 👈 always send cookies cross-origin
    onRequest: (ctx) => {
      if (isLoginRequest(ctx.url.toString())) beginLoginAttempt();
    },
    onError: (ctx) => {
      // Sentinel's challenge is retried automatically, not a failed login.
      if (shouldReportLoginError(ctx.request.url.toString(), ctx.response.status)) {
        reportLoginFailure(ctx.error.message);
      }
    },
    // Better Auth's bearer plugin sends the session credential as set-auth-token.
    // set-auth-jwt is a separate access token. Cookie-only sessions recover via get-session.
    onSuccess: (ctx) => {
      const authToken = ctx.response.headers.get("set-auth-token");
      if (authToken) {
        try {
          sessionStorage.setItem(TOKEN_KEY, authToken);
        } catch {
          // Cookie sessions remain available when storage is blocked.
        }
      }
      reportLoginResponse(ctx.data);
    },
    // 👇 Auto-attach token to every request
    auth: {
      type: "Bearer",
      token: () => {
        try {
          return sessionStorage.getItem(TOKEN_KEY) || "";
        } catch {
          return "";
        }
      },
    },
  },
  plugins: [
    usernameClient(),
    jwtClient(),
    twoFactorClient(),
    passkeyClient(),
    multiSessionClient(),
    adminClient(), // 👈 this is what adds role to the session type
    createSentinelClientPlugin(),
    oneTapClient({
      clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID as string,
      // Optional client configuration:
      autoSelect: false,
      cancelOnTapOutside: true,
      context: "signin",
      additionalOptions: {
        // Pass the mandatory FedCM flag to the underlying Google initializer
        use_fedcm_for_prompt: true,
        // Any extra options for the Google initialize method
      },
      // Configure prompt behavior and exponential backoff:
      promptOptions: {
        baseDelay: 1000, // Base delay in ms (default: 1000)
        maxAttempts: 1, // Maximum number of attempts before triggering onPromptNotification (default: 5)
      },
    }),
  ],
});

export type ClientSession = typeof authClient.$Infer.Session;
export type ClientUser = ClientSession["user"] & {
  isLinked?: boolean;
  profileComplete?: boolean;
  roleId?: number;
  mustChangePassword?: boolean;
  isEnabled?: boolean;
  isLocked?: boolean;
  isActivated?: boolean;
};
