"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { AssetTable } from "@/components/AssetTable";
import { AttackPathStep } from "@/components/AttackPathStep";
import { ExportStep } from "@/components/ExportStep";
import { RiskAssessmentStep } from "@/components/RiskAssessmentStep";
import { ThreatIdentificationStep } from "@/components/ThreatIdentificationStep";
import type { ProjectRow } from "@/lib/project-types";

const STEPS = [
  "Projekt",
  "Assets",
  "Threats",
  "Attack Paths",
  "Risk Assessment",
  "Export",
] as const;

export function TaraWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawId = searchParams.get("projectId");
  const projectId = rawId ? Number.parseInt(rawId, 10) : NaN;
  const validId = Number.isFinite(projectId) && projectId > 0;

  const [activeStep, setActiveStep] = useState(0);
  const [project, setProject] = useState<ProjectRow | null>(null);
  const [projectLoading, setProjectLoading] = useState(false);
  const [projectError, setProjectError] = useState<string | null>(null);

  useEffect(() => {
    if (!validId) {
      router.replace("/");
    }
  }, [validId, router]);

  const loadProject = useCallback(async () => {
    if (!validId) return;
    setProjectLoading(true);
    setProjectError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        credentials: "include",
      });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "Projekt nicht ladbar.");
      }
      setProject((await res.json()) as ProjectRow);
    } catch (e) {
      setProjectError(e instanceof Error ? e.message : "Unbekannter Fehler");
      setProject(null);
    } finally {
      setProjectLoading(false);
    }
  }, [projectId, validId]);

  useEffect(() => {
    if (validId && activeStep === 0) {
      void loadProject();
    }
  }, [validId, activeStep, loadProject]);

  if (!validId) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-neutral-500 dark:text-neutral-400">
        Weiterleitung zum Dashboard…
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="text-sm font-medium text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            ← Dashboard
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            TARA-Wizard
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Projekt-ID: {projectId}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={activeStep === 0}
            onClick={() => setActiveStep((s) => Math.max(0, s - 1))}
            className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-800 disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100"
          >
            Zurück
          </button>
          <button
            type="button"
            disabled={activeStep >= STEPS.length - 1}
            onClick={() =>
              setActiveStep((s) => Math.min(STEPS.length - 1, s + 1))
            }
            className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40 dark:bg-neutral-100 dark:text-neutral-900"
          >
            Weiter
          </button>
        </div>
      </div>

      <nav
        aria-label="TARA-Schritte"
        className="mb-8 flex gap-1 overflow-x-auto rounded-xl border border-neutral-200 bg-neutral-50 p-1 dark:border-neutral-800 dark:bg-neutral-900/40"
      >
        {STEPS.map((label, index) => {
          const isActive = index === activeStep;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setActiveStep(index)}
              className={`shrink-0 rounded-lg px-3 py-2 text-left text-xs font-medium transition sm:text-sm ${
                isActive
                  ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-950 dark:text-neutral-100"
                  : "text-neutral-600 hover:bg-white/60 dark:text-neutral-400 dark:hover:bg-neutral-950/60"
              }`}
            >
              <span className="text-neutral-400 dark:text-neutral-500">
                {index + 1}.
              </span>{" "}
              {label}
            </button>
          );
        })}
      </nav>

      <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
        {activeStep === 0 ? (
          <ProjectStepContent
            loading={projectLoading}
            error={projectError}
            project={project}
            onRetry={() => void loadProject()}
          />
        ) : activeStep === 1 ? (
          <AssetTable projectId={projectId} />
        ) : activeStep === 2 ? (
          <ThreatIdentificationStep projectId={projectId} />
        ) : activeStep === 3 ? (
          <AttackPathStep projectId={projectId} />
        ) : activeStep === 4 ? (
          <RiskAssessmentStep projectId={projectId} />
        ) : activeStep === 5 ? (
          <ExportStep projectId={projectId} />
        ) : (
          <PlaceholderStep stepLabel={STEPS[activeStep]} />
        )}
      </div>
    </div>
  );
}

function ProjectStepContent({
  loading,
  error,
  project,
  onRetry,
}: {
  loading: boolean;
  error: string | null;
  project: ProjectRow | null;
  onRetry: () => void;
}) {
  if (loading) {
    return <p className="text-sm text-neutral-500">Projektdaten werden geladen…</p>;
  }
  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-600"
        >
          Erneut versuchen
        </button>
      </div>
    );
  }
  if (!project) {
    return (
      <p className="text-sm text-neutral-500">Keine Projektdaten verfügbar.</p>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          {project.name}
        </h2>
        {project.description ? (
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            {project.description}
          </p>
        ) : null}
      </div>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-neutral-500 dark:text-neutral-400">
            Item Boundary
          </dt>
          <dd className="mt-1 text-neutral-900 dark:text-neutral-100">
            {project.item_boundary_description ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-neutral-500 dark:text-neutral-400">
            Operational Environment
          </dt>
          <dd className="mt-1 text-neutral-900 dark:text-neutral-100">
            {project.operational_environment_assumptions ?? "—"}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-neutral-500 dark:text-neutral-400">
            Angelegt
          </dt>
          <dd className="mt-1 text-neutral-900 dark:text-neutral-100">
            {project.created_at}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function PlaceholderStep({ stepLabel }: { stepLabel: string }) {
  return (
    <div className="py-12 text-center">
      <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
        {stepLabel}
      </p>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        Dieser Schritt wird in einer späteren Phase implementiert.
      </p>
    </div>
  );
}
