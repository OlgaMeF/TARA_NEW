"use client";

import { useCallback, useEffect, useState } from "react";

import type { AttackPathWithRiskAssessment } from "@/lib/attack-path-types";
import { formatImpactLevel } from "@/lib/risk";

import { RiskMatrix, type RiskMatrixHighlight } from "./RiskMatrix";

type RiskAssessmentStepProps = {
  projectId: number;
};

const TREATMENTS = ["Reduce", "Retain", "Avoid", "Share"] as const;

type TreatmentDraft = {
  decision: string;
  goal: string;
  claim: string;
};

async function authRedirect(res: Response) {
  if (res.status === 401) {
    window.location.href = "/login";
    return true;
  }
  return false;
}

export function RiskAssessmentStep({ projectId }: RiskAssessmentStepProps) {
  const [paths, setPaths] = useState<AttackPathWithRiskAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<number, TreatmentDraft>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [formErrors, setFormErrors] = useState<Record<number, string | null>>(
    {},
  );
  const [highlight, setHighlight] = useState<RiskMatrixHighlight | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/attack-path?project_id=${projectId}`, {
        credentials: "include",
      });
      if (await authRedirect(res)) return;
      if (!res.ok) throw new Error("Angriffspfade konnten nicht geladen werden.");
      const data = (await res.json()) as AttackPathWithRiskAssessment[];
      setPaths(data);

      const nextDrafts: Record<number, TreatmentDraft> = {};
      for (const p of data) {
        nextDrafts[p.id] = {
          decision: p.risk_treatment_decision ?? "",
          goal: p.cybersecurity_goal ?? "",
          claim: p.cybersecurity_claim ?? "",
        };
      }
      setDrafts(nextDrafts);

      if (data.length > 0) {
        setHighlight({
          impactLevel: data[0].max_impact_level,
          feasibility: data[0].feasibility_rating,
        });
      } else {
        setHighlight(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ladefehler");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  function updateDraft(id: number, patch: Partial<TreatmentDraft>) {
    setDrafts((prev) => {
      const base: TreatmentDraft = prev[id] ?? {
        decision: "",
        goal: "",
        claim: "",
      };
      return {
        ...prev,
        [id]: { ...base, ...patch },
      };
    });
  }

  async function onSave(path: AttackPathWithRiskAssessment) {
    const d = drafts[path.id];
    if (!d) return;

    setFormErrors((prev) => ({ ...prev, [path.id]: null }));

    if (!d.decision) {
      setFormErrors((prev) => ({
        ...prev,
        [path.id]: "Bitte eine Treatment-Entscheidung wählen.",
      }));
      return;
    }

    if (d.decision === "Reduce" && !d.goal.trim()) {
      setFormErrors((prev) => ({
        ...prev,
        [path.id]: "Cybersecurity Goal ist bei Reduce Pflicht.",
      }));
      return;
    }

    if (d.decision === "Retain" && !d.claim.trim()) {
      setFormErrors((prev) => ({
        ...prev,
        [path.id]: "Cybersecurity Claim ist bei Retain Pflicht.",
      }));
      return;
    }

    setSavingId(path.id);
    try {
      const res = await fetch(`/api/attack-path/${path.id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          risk_treatment_decision: d.decision,
          cybersecurity_goal: d.decision === "Reduce" ? d.goal.trim() : undefined,
          cybersecurity_claim:
            d.decision === "Retain" ? d.claim.trim() : undefined,
        }),
      });

      if (await authRedirect(res)) return;

      const payload = (await res.json().catch(() => null)) as
        | AttackPathWithRiskAssessment
        | { error?: string }
        | null;

      if (!res.ok) {
        setFormErrors((prev) => ({
          ...prev,
          [path.id]:
            payload && "error" in payload && payload.error
              ? payload.error
              : "Speichern fehlgeschlagen.",
        }));
        return;
      }

      await load();
    } catch {
      setFormErrors((prev) => ({
        ...prev,
        [path.id]: "Netzwerkfehler.",
      }));
    } finally {
      setSavingId(null);
    }
  }

  const selectCls =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100";

  if (loading) {
    return (
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        Daten werden geladen…
      </p>
    );
  }

  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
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

  if (paths.length === 0) {
    return (
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Keine Angriffspfade vorhanden. Bitte zuerst Schritt „Attack Paths“
        bearbeiten.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Risk Assessment &amp; Treatment
        </h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Risk Value und CAL ergeben sich aus maximalem SFOP-Impact des Assets
          und dem Feasibility-Rating des Pfads. Erfassen Sie die
          Risikobehandlung pro Pfad.
        </p>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
          Risiko-Matrix (Orientierung)
        </h3>
        <RiskMatrix highlight={highlight} />
      </section>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
        <table className="min-w-full divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
          <thead className="bg-neutral-50 dark:bg-neutral-900/50">
            <tr>
              <th className={thCls}>Pfad-ID</th>
              <th className={thCls}>Asset</th>
              <th className={thCls}>Threat</th>
              <th className={thCls}>Feasibility</th>
              <th className={thCls}>Max Impact</th>
              <th className={thCls}>Risk</th>
              <th className={thCls}>CAL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 bg-white dark:divide-neutral-800 dark:bg-neutral-950">
            {paths.map((p) => (
              <tr
                key={p.id}
                tabIndex={0}
                className="cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900/40"
                onClick={() =>
                  setHighlight({
                    impactLevel: p.max_impact_level,
                    feasibility: p.feasibility_rating,
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    setHighlight({
                      impactLevel: p.max_impact_level,
                      feasibility: p.feasibility_rating,
                    });
                  }
                }}
              >
                <td className={tdCls}>{p.attack_path_id}</td>
                <td className={tdCls}>{p.asset_id}</td>
                <td className={tdCls}>{p.threat_scenario_id}</td>
                <td className={tdCls}>{p.feasibility_rating}</td>
                <td className={tdCls}>
                  {formatImpactLevel(p.max_impact_level)}
                </td>
                <td className={tdCls}>{p.risk_value}</td>
                <td className={tdCls}>{p.cal}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="space-y-4">
        <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
          Treatment je Angriffspfad
        </h3>
        <div className="space-y-6">
          {paths.map((p) => {
            const d = drafts[p.id] ?? {
              decision: "",
              goal: "",
              claim: "",
            };
            return (
              <div
                key={p.id}
                className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-950"
                onMouseEnter={() =>
                  setHighlight({
                    impactLevel: p.max_impact_level,
                    feasibility: p.feasibility_rating,
                  })
                }
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium text-neutral-900 dark:text-neutral-100">
                    {p.attack_path_id}{" "}
                    <span className="text-sm font-normal text-neutral-500">
                      · {p.asset_id} · Risk {p.risk_value} ({p.cal})
                    </span>
                  </p>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Risk Treatment *</label>
                    <select
                      value={d.decision}
                      onChange={(e) =>
                        updateDraft(p.id, { decision: e.target.value })
                      }
                      className={selectCls}
                    >
                      <option value="">Bitte wählen…</option>
                      {TREATMENTS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  {d.decision === "Reduce" ? (
                    <div className="sm:col-span-2">
                      <label className={labelCls}>
                        Cybersecurity Goal (Pflicht) *
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={d.goal}
                        onChange={(e) =>
                          updateDraft(p.id, { goal: e.target.value })
                        }
                        className={selectCls}
                      />
                    </div>
                  ) : null}

                  {d.decision === "Retain" ? (
                    <div className="sm:col-span-2">
                      <label className={labelCls}>
                        Cybersecurity Claim (Pflicht) *
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={d.claim}
                        onChange={(e) =>
                          updateDraft(p.id, { claim: e.target.value })
                        }
                        className={selectCls}
                      />
                    </div>
                  ) : null}
                </div>

                {formErrors[p.id] ? (
                  <p className="mt-3 text-sm text-red-600 dark:text-red-400">
                    {formErrors[p.id]}
                  </p>
                ) : null}

                <button
                  type="button"
                  disabled={savingId === p.id}
                  onClick={() => void onSave(p)}
                  className="mt-4 rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900"
                >
                  {savingId === p.id ? "Speichern…" : "Speichern"}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

const thCls =
  "px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400";

const tdCls = "px-3 py-2 text-neutral-800 dark:text-neutral-200";

const labelCls =
  "block text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400";
