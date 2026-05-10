import { Suspense } from "react";

import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-neutral-500">
          Laden…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
