"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type { ProjectRow } from "@/lib/project-types";

type ExportStepProps = {
  projectId: number;
};

async function authRedirect(res: Response) {
  if (res.status === 401) {
    window.location.href = "/login";
    return true;
  }
  return false;
}

export function ExportStep({ projectId }: ExportStepProps) {
  const [project, setProject] = useState<ProjectRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        credentials: "include",
      });
      if (await authRedirect(res)) return;
      if (!res.ok) {
        throw new Error("Projekt konnte nicht geladen werden.");
      }
      setProject((await res.json()) as ProjectRow);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ladefehler");
      setProject(null);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const excelHref = `/api/export/excel?project_id=${projectId}`;
  const pdfHref = `/api/export/pdf?project_id=${projectId}`;

  const btnCls =
    "flex flex-1 min-w-[200px] items-center justify-center rounded-xl border border-neutral-300 bg-white px-6 py-4 text-center text-sm font-semibold text-neutral-900 shadow-sm transition hover:bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800";

  if (loading) {
    return (
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        Projekt wird geladen…
      </p>
    );
  }

  if (error || !project) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600 dark:text-red-400">
          {error ?? "Keine Projektdaten."}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-600"
        >
          Erneut laden
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Export &amp; Audit-Report
        </h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Laden Sie die Traceability-Matrix für Audits nach ISO/SAE 21434
          (Clause 15) als Excel oder PDF herunter. Das PDF enthält zusätzlich
          separate Listen für Cybersecurity Goals und Claims.
        </p>
      </div>

      <section className="rounded-xl border border-neutral-200 bg-neutral-50/80 p-6 dark:border-neutral-800 dark:bg-neutral-900/40">
        <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          Projekt
        </h3>
        <p className="mt-2 text-base font-medium text-neutral-900 dark:text-neutral-100">
          {project.name}
        </p>
        {project.description ? (
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            {project.description}
          </p>
        ) : null}
        <dl className="mt-4 grid gap-2 text-sm text-neutral-700 dark:text-neutral-300 sm:grid-cols-2">
          <div>
            <dt className="text-neutral-500 dark:text-neutral-400">
              Projekt-ID
            </dt>
            <dd>{projectId}</dd>
          </div>
          <div>
            <dt className="text-neutral-500 dark:text-neutral-400">
              Angelegt
            </dt>
            <dd>{project.created_at}</dd>
          </div>
        </dl>
      </section>

      <div className="flex flex-wrap gap-4">
        <a href={excelHref} download className={btnCls}>
          Excel Export (.xlsx)
        </a>
        <a href={pdfHref} download className={btnCls}>
          PDF Audit Report
        </a>
      </div>

      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        Hinweis: Downloads nutzen Ihre aktive Sitzung (Cookies). Der Dateiname
        enthält den Projektnamen, soweit zeichenkompatibel.
      </p>

      <Link
        href="/"
        className="inline-block text-sm font-medium text-neutral-600 underline-offset-4 hover:underline dark:text-neutral-400"
      >
        ← Zurück zum Dashboard
      </Link>
    </div>
  );
}
