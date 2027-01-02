// auth.schema.ts

import { PASSWORD_REGEX } from "@/types/constants";
import { z } from "zod";

// ── Identifier: accepts either an email or a username ────────────────────────
const refinedIdentifier = z
  .string()
  .min(1, "Username cannot be empty!")
  .superRefine((val, ctx) => {
    if (val.includes("@")) {
      const result = z.email().safeParse(val);
      if (!result.success) {
        ctx.addIssue({
          code: "custom",
          message: "Invalid email format",
        });
      }
    } else {
      if (val.length < 3) {
        ctx.addIssue({
          code: "custom",
          message: "Username must be at least 3 characters",
        });
      }
    }
  });

// ── Login ────────────────────────────────────────────────────────────────────
export const loginSchema = z.object({
  identifier: refinedIdentifier,
  password: z.string().min(1, "Password cannot be empty!"),
});

// ── Register ─────────────────────────────────────────────────────────────────
// NOTE: Async email-uniqueness check intentionally removed from this schema.
//
// Keeping it here caused the API to be called on every onChange keystroke via
// zodResolver. Instead, use useAsyncFieldRule("email") on the email TextField
// for real-time UX feedback — the hook debounces and cancels stale requests.
// The schema is now purely synchronous: structural + cross-field checks only.
export const registerSchema = z
  .object({
    // Full name — rendered as "Full Name" field in the form
    name: z.string().min(2, "Name must be at least 2 characters").max(100),
    username: z
      .string()
      .min(1, "Username is required!") // Catches empty strings first
      .min(5, "Username must be at least 5 characters")
      .max(50).regex(/^[a-zA-Z0-9_.]+$/, "Use only letters, numbers, underscores and periods. Spaces are not allowed."),
    email: z.email("Invalid email address"),
    password: z
      .string()
      .trim()
      .min(1, "Password is required!") // Catches empty strings first
      .min(10, "Password must be at least 10 characters")
      .regex(
        PASSWORD_REGEX,
        "Password must include uppercase, lowercase, number, and special character",
      ),
    confirmPassword: z.string(),
  })
  .superRefine((data, ctx) => {
    // 🔥 async email check
    // const exists = await authService.checkEmail(data.email);

    // if (exists) {
    //   ctx.addIssue({
    //     code: z.ZodIssueCode.custom,
    //     path: ["email"],
    //     message: "Email already in use",
    //   });
    // }

    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Confirm Passwords do not match",
      });
    }
  });

export const verifySchema = z.object({
  activationCode: z.string().trim().regex(/^[a-fA-F0-9]{32}$/, "Enter the 32-character activation code"),
  officialId: z
    .string("Official ID cannot be empty!")
    .length(10, "Official ID must be 10 digits long")
    .regex(/^\d+$/, "Official ID must contain numbers only"), // Ensures only 0-9 characters are allowed
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type VerifyValues = z.infer<typeof verifySchema>;
