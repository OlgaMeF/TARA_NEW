"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type { ProjectRow } from "@/lib/project-types";

async function fetchProjects(): Promise<ProjectRow[]> {
  const res = await fetch("/api/projects", { credentials: "include" });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(err?.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<ProjectRow[]>;
}

export function DashboardProjects() {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [itemBoundary, setItemBoundary] = useState("");
  const [operationalEnv, setOperationalEnv] = useState("");

  const load = useCallback(async () => {
    setListError(null);
    setLoading(true);
    try {
      const data = await fetchProjects();
      setProjects(data);
    } catch (e) {
      if (e instanceof Error && e.message !== "Unauthorized") {
        setListError(e.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function resetForm() {
    setName("");
    setDescription("");
    setItemBoundary("");
    setOperationalEnv("");
    setCreateError(null);
  }

  function closeModal() {
    setModalOpen(false);
    resetForm();
  }

  async function onCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          item_boundary_description: itemBoundary,
          operational_environment_assumptions: operationalEnv,
        }),
      });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const payload = (await res.json().catch(() => null)) as
        | ProjectRow
        | { error?: string }
        | null;
      if (!res.ok) {
        const msg =
          payload && "error" in payload && payload.error
            ? payload.error
            : "Projekt konnte nicht angelegt werden.";
        setCreateError(msg);
        return;
      }
      closeModal();
      await load();
    } catch {
      setCreateError("Netzwerkfehler. Bitte erneut versuchen.");
    } finally {
      setCreating(false);
    }
  }

  async function onDelete(id: number, projectName: string) {
    if (
      !window.confirm(
        `Projekt „${projectName}“ wirklich löschen? Zugehörige Daten werden mitgelöscht.`,
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        alert(err?.error ?? "Löschen fehlgeschlagen.");
        return;
      }
      await load();
    } catch {
      alert("Netzwerkfehler beim Löschen.");
    }
  }

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Projekte
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            TARA-Projekte verwalten und zum Wizard wechseln.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setModalOpen(true);
          }}
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          Neues Projekt
        </button>
      </div>

      {listError && (
        <p className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {listError}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Projekte werden geladen…
        </p>
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50/80 px-6 py-12 text-center dark:border-neutral-700 dark:bg-neutral-900/40">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Noch keine Projekte. Legen Sie das erste TARA-Projekt an.
          </p>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setModalOpen(true);
            }}
            className="mt-4 text-sm font-medium text-neutral-900 underline dark:text-neutral-100"
          >
            Projekt anlegen
          </button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <li
              key={p.id}
              className="flex flex-col rounded-xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950"
            >
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {p.name}
              </h2>
              {p.description ? (
                <p className="mt-2 line-clamp-3 text-sm text-neutral-600 dark:text-neutral-400">
                  {p.description}
                </p>
              ) : (
                <p className="mt-2 text-sm italic text-neutral-400 dark:text-neutral-500">
                  Keine Beschreibung
                </p>
              )}
              <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-500">
                Angelegt: {p.created_at}
              </p>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-neutral-100 pt-4 dark:border-neutral-800">
                <Link
                  href={`/tara?projectId=${p.id}`}
                  className="inline-flex flex-1 items-center justify-center rounded-md border border-neutral-300 bg-white px-3 py-2 text-center text-sm font-medium text-neutral-800 transition hover:bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
                >
                  Zum Projekt
                </Link>
                <button
                  type="button"
                  onClick={() => void onDelete(p.id, p.name)}
                  className="inline-flex flex-1 items-center justify-center rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 dark:border-red-900 dark:bg-neutral-900 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  Löschen
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-neutral-200 bg-white p-6 shadow-lg dark:border-neutral-800 dark:bg-neutral-950"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-project-title"
          >
            <h2
              id="new-project-title"
              className="text-lg font-semibold text-neutral-900 dark:text-neutral-100"
            >
              Neues TARA-Projekt
            </h2>
            <form onSubmit={(e) => void onCreateSubmit(e)} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="proj-name"
                  className="block text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400"
                >
                  Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="proj-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:ring-2 focus:ring-neutral-400 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100"
                />
              </div>
              <div>
                <label
                  htmlFor="proj-desc"
                  className="block text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400"
                >
                  Beschreibung
                </label>
                <textarea
                  id="proj-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:ring-2 focus:ring-neutral-400 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100"
                />
              </div>
              <div>
                <label
                  htmlFor="proj-boundary"
                  className="block text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400"
                >
                  Item Boundary
                </label>
                <textarea
                  id="proj-boundary"
                  rows={3}
                  value={itemBoundary}
                  onChange={(e) => setItemBoundary(e.target.value)}
                  placeholder="Beschreibung der Item Boundary …"
                  className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:ring-2 focus:ring-neutral-400 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100"
                />
              </div>
              <div>
                <label
                  htmlFor="proj-env"
                  className="block text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400"
                >
                  Operational Environment
                </label>
                <textarea
                  id="proj-env"
                  rows={3}
                  value={operationalEnv}
                  onChange={(e) => setOperationalEnv(e.target.value)}
                  placeholder="Annahmen zur operationalen Umgebung …"
                  className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:ring-2 focus:ring-neutral-400 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100"
                />
              </div>

              {createError && (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                  {createError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                >
                  {creating ? "Speichern…" : "Anlegen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
