"use client";

import type { Session } from "next-auth";
import { SessionProvider } from "next-auth/react";

type AuthProvidersProps = {
  children: React.ReactNode;
  session: Session | null;
};

export function AuthProviders({ children, session }: AuthProvidersProps) {
  return <SessionProvider session={session}>{children}</SessionProvider>;
}
