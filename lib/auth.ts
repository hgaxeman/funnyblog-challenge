import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins/admin";
import { db } from "./db";
import * as schema from "./db/schema";
import { sendEmailLink } from "./email";

export const auth = betterAuth({
  appName: "FunnyBlog",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      rateLimit: schema.rateLimit,
    },
  }),
  rateLimit: {
    enabled: true,
    storage: "database",
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url }) =>
      sendEmailLink({
        to: user.email,
        subject: "Reset your FunnyBlog password",
        heading: "Reset your password",
        intro:
          "We received a request to reset your FunnyBlog password. This link expires in 1 hour.",
        link: url,
        buttonLabel: "Reset password",
      }),
  },
  emailVerification: {
    sendOnSignUp: false,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) =>
      sendEmailLink({
        to: user.email,
        subject: "Verify your FunnyBlog email",
        heading: "Verify your email",
        intro:
          "Welcome to FunnyBlog. Confirm this email address to activate your account.",
        link: url,
        buttonLabel: "Verify email",
      }),
  },
  plugins: [admin()],
});

export type AuthUser = typeof auth.$Infer.Session.user;
