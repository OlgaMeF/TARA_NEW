"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { AttackPathWithRiskAssessment } from "@/lib/attack-path-types";
import {
  calculateFeasibilityScore,
  type FeasibilityParamKey,
  getFeasibilityRating,
} from "@/lib/risk";
import type { ThreatRow } from "@/lib/threat-types";

import { AttackSliders } from "./AttackSliders";

type AttackPathStepProps = {
  projectId: number;
};

const EMPTY_FEAS: Record<FeasibilityParamKey, number> = {
  elapsed_time: 0,
  specialist_expertise: 0,
  knowledge_item: 0,
  window_opportunity: 0,
  equipment: 0,
};

async function authRedirect(res: Response) {
  if (res.status === 401) {
    window.location.href = "/login";
    return true;
  }
  return false;
}

export function AttackPathStep({ projectId }: AttackPathStepProps) {
  const [threats, setThreats] = useState<ThreatRow[]>([]);
  const [paths, setPaths] = useState<AttackPathWithRiskAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [modalThreat, setModalThreat] = useState<ThreatRow | null>(null);
  const [attackPathId, setAttackPathId] = useState("");
  const [description, setDescription] = useState("");
  const [feasValues, setFeasValues] =
    useState<Record<FeasibilityParamKey, number>>(EMPTY_FEAS);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const liveScore = useMemo(
    () => calculateFeasibilityScore(feasValues),
    [feasValues],
  );
  const liveRating = useMemo(() => getFeasibilityRating(liveScore), [liveScore]);

  const loadAll = useCallback(async () => {
    setListError(null);
    setLoading(true);
    try {
      const [tRes, pRes] = await Promise.all([
        fetch(`/api/threats?project_id=${projectId}`, { credentials: "include" }),
        fetch(`/api/attack-path?project_id=${projectId}`, {
          credentials: "include",
        }),
      ]);

      if ((await authRedirect(tRes)) || (await authRedirect(pRes))) return;

      if (!tRes.ok || !pRes.ok) {
        throw new Error("Daten konnten nicht geladen werden.");
      }

      setThreats((await tRes.json()) as ThreatRow[]);
      setPaths((await pRes.json()) as AttackPathWithRiskAssessment[]);
    } catch (e) {
      setListError(e instanceof Error ? e.message : "Ladefehler");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function openModal(t: ThreatRow) {
    setModalThreat(t);
    setAttackPathId("");
    setDescription("");
    setFeasValues({ ...EMPTY_FEAS });
    setFormError(null);
  }

  function closeModal() {
    setModalThreat(null);
    setFormError(null);
  }

  function setFeas(key: FeasibilityParamKey, value: number) {
    setFeasValues((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!modalThreat) return;

    const apId = attackPathId.trim();
    if (!apId) {
      setFormError("Attack-Path-ID ist Pflicht.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const res = await fetch("/api/attack-path", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          attack_path_id: apId,
          threat_scenario_id: modalThreat.threat_scenario_id,
          asset_id: modalThreat.asset_id,
          description: description.trim() || undefined,
          elapsed_time: feasValues.elapsed_time,
          specialist_expertise: feasValues.specialist_expertise,
          knowledge_item: feasValues.knowledge_item,
          window_opportunity: feasValues.window_opportunity,
          equipment: feasValues.equipment,
        }),
      });

      if (await authRedirect(res)) return;

      const payload = (await res.json().catch(() => null)) as
        | AttackPathWithRiskAssessment
        | { error?: string }
        | null;

      if (!res.ok) {
        setFormError(
          payload && "error" in payload && payload.error
            ? payload.error
            : "Speichern fehlgeschlagen.",
        );
        return;
      }

      closeModal();
      await loadAll();
    } catch {
      setFormError("Netzwerkfehler. Bitte erneut versuchen.");
    } finally {
      setSubmitting(false);
    }
  }

  async function onDelete(id: number, label: string) {
    if (
      !window.confirm(`Angriffspfad „${label}“ wirklich löschen?`)
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/attack-path/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (await authRedirect(res)) return;
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        alert(err?.error ?? "Löschen fehlgeschlagen.");
        return;
      }
      await loadAll();
    } catch {
      alert("Netzwerkfehler beim Löschen.");
    }
  }

  const thCls =
    "px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400";
  const tdCls = "px-3 py-2 text-neutral-800 dark:text-neutral-200";

  if (loading) {
    return (
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        Daten werden geladen…
      </p>
    );
  }

  if (listError) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600 dark:text-red-400">{listError}</p>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-600"
        >
          Erneut laden
        </button>
      </div>
    );
  }

  if (threats.length === 0) {
    return (
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Keine Threat-Szenarien vorhanden. Bitte zuerst Schritt „Threats“
        bearbeiten.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Attack Path Analysis (Annex G)
        </h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Ordnen Sie jedem Threat einen oder mehrere Angriffspfade zu und
          bewerten Sie die Machbarkeit über fünf ISO-Parameter (je Stufe 0–5).
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
        <table className="min-w-full divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
          <thead className="bg-neutral-50 dark:bg-neutral-900/50">
            <tr>
              <th className={thCls}>Threat-ID</th>
              <th className={thCls}>Asset</th>
              <th className={thCls}>STRIDE</th>
              <th className={thCls}>Angriffspfade</th>
              <th className={thCls} />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 bg-white dark:divide-neutral-800 dark:bg-neutral-950">
            {threats.map((t) => {
              const count = paths.filter(
                (p) =>
                  p.threat_scenario_id === t.threat_scenario_id &&
                  p.asset_id === t.asset_id,
              ).length;
              return (
                <tr key={t.id}>
                  <td className={tdCls}>{t.threat_scenario_id}</td>
                  <td className={tdCls}>{t.asset_id}</td>
                  <td className={tdCls}>{t.stride_type}</td>
                  <td className={tdCls}>{count}</td>
                  <td className={`${tdCls} text-right`}>
                    <button
                      type="button"
                      onClick={() => openModal(t)}
                      className="rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-neutral-100 dark:text-neutral-900"
                    >
                      Neuer Angriffspfad
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {paths.length > 0 ? (
        <section>
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            Erfasste Angriffspfade
          </h3>
          <div className="mt-3 overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
            <table className="min-w-full divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
              <thead className="bg-neutral-50 dark:bg-neutral-900/50">
                <tr>
                  <th className={thCls}>Pfad-ID</th>
                  <th className={thCls}>Threat</th>
                  <th className={thCls}>Asset</th>
                  <th className={thCls}>Score</th>
                  <th className={thCls}>Rating</th>
                  <th className={thCls} />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 bg-white dark:divide-neutral-800 dark:bg-neutral-950">
                {paths.map((p) => (
                  <tr key={p.id}>
                    <td className={tdCls}>{p.attack_path_id}</td>
                    <td className={tdCls}>{p.threat_scenario_id}</td>
                    <td className={tdCls}>{p.asset_id}</td>
                    <td className={tdCls}>{p.feasibility_score}</td>
                    <td className={tdCls}>{p.feasibility_rating}</td>
                    <td className={`${tdCls} text-right`}>
                      <button
                        type="button"
                        onClick={() => void onDelete(p.id, p.attack_path_id)}
                        className="text-red-600 hover:underline dark:text-red-400"
                      >
                        Löschen
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {modalThreat ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-neutral-200 bg-white p-6 shadow-lg dark:border-neutral-800 dark:bg-neutral-950"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ap-modal-title"
          >
            <h2
              id="ap-modal-title"
              className="text-lg font-semibold text-neutral-900 dark:text-neutral-100"
            >
              Neuer Angriffspfad
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Threat {modalThreat.threat_scenario_id} · Asset{" "}
              {modalThreat.asset_id}
            </p>

            <div className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900/50">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">
                Feasibility (live):
              </span>{" "}
              <span className="tabular-nums font-semibold">{liveScore}</span>
              <span className="text-neutral-500"> / 25 · </span>
              <span className="font-medium">{liveRating}</span>
            </div>

            <form onSubmit={(e) => void onSubmit(e)} className="mt-6 space-y-4">
              <div>
                <label className={labelCls}>Attack Path ID *</label>
                <input
                  required
                  value={attackPathId}
                  onChange={(e) => setAttackPathId(e.target.value)}
                  className={inputCls}
                  placeholder="z. B. AP-01"
                />
              </div>
              <div>
                <label className={labelCls}>Beschreibung</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={inputCls}
                  placeholder="Beschreibung des Angriffspfads…"
                />
              </div>

              <AttackSliders
                values={feasValues}
                onChange={setFeas}
                disabled={submitting}
              />

              {formError ? (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                  {formError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-md border border-neutral-300 px-4 py-2 text-sm dark:border-neutral-600"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900"
                >
                  {submitting ? "Speichern…" : "Speichern"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const labelCls =
  "block text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400";

const inputCls =
  "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100";
