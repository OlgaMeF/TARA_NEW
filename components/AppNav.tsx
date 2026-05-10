"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";

export function AppNav() {
  const { data: session, status } = useSession();

  return (
    <header className="border-b border-neutral-200 bg-white/80 backdrop-blur-sm dark:border-neutral-800 dark:bg-neutral-950/80">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link
          href="/"
          className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100"
        >
          TARA Tool
        </Link>

        <div className="ml-auto flex items-center gap-4 text-sm text-neutral-600 dark:text-neutral-400">
          {status === "loading" ? (
            <span className="animate-pulse">Sitzung wird geladen…</span>
          ) : status === "authenticated" && session?.user ? (
            <>
              <span>
                Eingeloggt als{" "}
                <span className="font-medium text-neutral-900 dark:text-neutral-100">
                  {session.user.email}
                </span>
              </span>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-neutral-800 transition hover:bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
              >
                Abmelden
              </button>
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}
