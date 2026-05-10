import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";

import { getDb } from "@/lib/db";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "E-Mail", type: "email" },
        password: { label: "Passwort", type: "password" },
      },
      async authorize(credentials) {
        const rawEmail = credentials?.email;
        const password = credentials?.password;
        if (!rawEmail || !password) return null;

        const email = normalizeEmail(rawEmail);
        const db = getDb();

        const row = db
          .prepare(
            `SELECT id, email, password_hash, is_admin FROM users WHERE email = ?`,
          )
          .get(email) as
          | {
              id: number;
              email: string;
              password_hash: string;
              is_admin: number;
            }
          | undefined;

        if (row) {
          const ok = await bcrypt.compare(password, row.password_hash);
          if (!ok) return null;
          return {
            id: String(row.id),
            email: row.email,
            is_admin: row.is_admin === 1,
          };
        }

        const bootEmail = process.env.AUTH_BOOTSTRAP_EMAIL?.trim().toLowerCase();
        const bootPassword = process.env.AUTH_BOOTSTRAP_PASSWORD;
        if (
          bootEmail &&
          bootPassword !== undefined &&
          bootPassword !== "" &&
          email === bootEmail &&
          password === bootPassword
        ) {
          const hash = await bcrypt.hash(password, 10);
          const result = db
            .prepare(
              `INSERT INTO users (email, password_hash, is_admin) VALUES (?, ?, 1)`,
            )
            .run(email, hash);

          const id =
            typeof result.lastInsertRowid === "bigint"
              ? Number(result.lastInsertRowid)
              : result.lastInsertRowid;

          return {
            id: String(id),
            email,
            is_admin: true,
          };
        }

        return null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.is_admin = user.is_admin;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.is_admin = Boolean(token.is_admin);
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
};
