"use client";

import { Suspense } from "react";

import { TaraWizard } from "@/components/TaraWizard";

export default function TaraPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-8 text-sm text-neutral-500 dark:text-neutral-400">
          Wizard wird geladen…
        </div>
      }
    >
      <TaraWizard />
    </Suspense>
  );
}
