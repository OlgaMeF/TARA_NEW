"use client";

import { useCallback, useEffect, useState } from "react";

import type { AssetRow } from "@/lib/asset-types";
import type { AssetPropertyImpactRow } from "@/lib/asset-property-impact-types";
import { STRIDE_TYPES, strideToProperty } from "@/lib/stride";
import type { ThreatRow } from "@/lib/threat-types";

const SFOP_OPTIONS = ["S0", "S1", "S2", "S3"] as const;

type ThreatIdentificationStepProps = {
  projectId: number;
};

async function authRedirect(res: Response) {
  if (res.status === 401) {
    window.location.href = "/login";
    return true;
  }
  return false;
}

export function ThreatIdentificationStep({
  projectId,
}: ThreatIdentificationStepProps) {
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [threats, setThreats] = useState<ThreatRow[]>([]);
  const [impacts, setImpacts] = useState<AssetPropertyImpactRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [modalAsset, setModalAsset] = useState<AssetRow | null>(null);
  const [threatScenarioId, setThreatScenarioId] = useState("");
  const [strideType, setStrideType] = useState<string>(STRIDE_TYPES[0]);
  const [damageScenario, setDamageScenario] = useState("");
  const [safetyImpact, setSafetyImpact] = useState<string>("S0");
  const [financialImpact, setFinancialImpact] = useState<string>("S0");
  const [operationalImpact, setOperationalImpact] = useState<string>("S0");
  const [privacyImpact, setPrivacyImpact] = useState<string>("S0");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setListError(null);
    setLoading(true);
    try {
      const [aRes, tRes, iRes] = await Promise.all([
        fetch(`/api/assets?project_id=${projectId}`, { credentials: "include" }),
        fetch(`/api/threats?project_id=${projectId}`, { credentials: "include" }),
        fetch(`/api/asset-property-impacts?project_id=${projectId}`, {
          credentials: "include",
        }),
      ]);

      if (
        (await authRedirect(aRes)) ||
        (await authRedirect(tRes)) ||
        (await authRedirect(iRes))
      ) {
        return;
      }

      if (!aRes.ok || !tRes.ok || !iRes.ok) {
        throw new Error("Daten konnten nicht geladen werden.");
      }

      setAssets((await aRes.json()) as AssetRow[]);
      setThreats((await tRes.json()) as ThreatRow[]);
      setImpacts((await iRes.json()) as AssetPropertyImpactRow[]);
    } catch (e) {
      setListError(e instanceof Error ? e.message : "Ladefehler");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function openModal(asset: AssetRow) {
    setModalAsset(asset);
    setThreatScenarioId("");
    setStrideType(STRIDE_TYPES[0]);
    setDamageScenario("");
    setSafetyImpact("S0");
    setFinancialImpact("S0");
    setOperationalImpact("S0");
    setPrivacyImpact("S0");
    setFormError(null);
  }

  function closeModal() {
    setModalAsset(null);
    setFormError(null);
  }

  const derivedProperty = strideType ? strideToProperty(strideType) : null;

  async function onSubmitThreat(e: React.FormEvent) {
    e.preventDefault();
    if (!modalAsset) return;

    setFormError(null);

    const tid = threatScenarioId.trim();
    if (!tid) {
      setFormError("Threat Scenario ID ist Pflicht.");
      return;
    }

    const prop = strideToProperty(strideType);
    if (!prop) {
      setFormError("STRIDE-Typ konnte keiner Eigenschaft zugeordnet werden.");
      return;
    }

    setSubmitting(true);
    let createdThreatId: number | null = null;

    try {
      const threatRes = await fetch("/api/threats", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          threat_scenario_id: tid,
          asset_id: modalAsset.asset_id,
          stride_type: strideType,
          damage_scenario: damageScenario.trim() || undefined,
        }),
      });

      if (await authRedirect(threatRes)) return;

      const threatPayload = (await threatRes.json().catch(() => null)) as
        | ThreatRow
        | { error?: string }
        | null;

      if (!threatRes.ok) {
        setFormError(
          threatPayload && "error" in threatPayload && threatPayload.error
            ? threatPayload.error
            : "Threat konnte nicht gespeichert werden.",
        );
        return;
      }

      const threatRow = threatPayload as ThreatRow;
      createdThreatId = threatRow.id;

      const impactRes = await fetch("/api/asset-property-impacts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          asset_id: modalAsset.asset_id,
          property: prop,
          damage_scenario: damageScenario.trim() || undefined,
          safety_impact: safetyImpact,
          financial_impact: financialImpact,
          operational_impact: operationalImpact,
          privacy_impact: privacyImpact,
        }),
      });

      if (await authRedirect(impactRes)) {
        if (createdThreatId !== null) {
          await fetch(`/api/threats/${createdThreatId}`, {
            method: "DELETE",
            credentials: "include",
          });
        }
        return;
      }

      if (!impactRes.ok) {
        const errJson = (await impactRes.json().catch(() => null)) as {
          error?: string;
        } | null;
        if (createdThreatId !== null) {
          await fetch(`/api/threats/${createdThreatId}`, {
            method: "DELETE",
            credentials: "include",
          });
        }
        setFormError(
          errJson?.error ??
            "Impact konnte nicht gespeichert werden; Threat wurde zurückgenommen.",
        );
        return;
      }

      closeModal();
      await loadAll();
    } catch {
      if (createdThreatId !== null) {
        await fetch(`/api/threats/${createdThreatId}`, {
          method: "DELETE",
          credentials: "include",
        });
      }
      setFormError("Netzwerkfehler. Bitte erneut versuchen.");
    } finally {
      setSubmitting(false);
    }
  }

  function threatsForAsset(assetId: string) {
    return threats.filter((t) => t.asset_id === assetId);
  }

  function impactsForAsset(assetId: string) {
    return impacts.filter((i) => i.asset_id === assetId);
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

  if (assets.length === 0) {
    return (
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Keine Assets vorhanden. Bitte zuerst im Schritt „Assets“ Komponenten
        erfassen.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Threat Identification &amp; Impact (STRIDE / SFOP)
        </h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Ordnen Sie jedem Asset Bedrohungsszenarien zu und bewerten Sie den
          Schaden nach Safety, Financial, Operational und Privacy (S0–S3).
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
        <table className="min-w-full divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
          <thead className="bg-neutral-50 dark:bg-neutral-900/50">
            <tr>
              <th className={thCls}>Asset-ID</th>
              <th className={thCls}>Name</th>
              <th className={thCls}>Threats</th>
              <th className={thCls}>Impact-Zeilen</th>
              <th className={thCls} />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 bg-white dark:divide-neutral-800 dark:bg-neutral-950">
            {assets.map((a) => (
              <tr key={a.id}>
                <td className={tdCls}>{a.asset_id}</td>
                <td className={tdCls}>{a.asset_name}</td>
                <td className={tdCls}>{threatsForAsset(a.asset_id).length}</td>
                <td className={tdCls}>{impactsForAsset(a.asset_id).length}</td>
                <td className={`${tdCls} text-right`}>
                  <button
                    type="button"
                    onClick={() => openModal(a)}
                    className="rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-neutral-100 dark:text-neutral-900"
                  >
                    Threat hinzufügen
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {threats.length > 0 ? (
        <section>
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            Erfasste Threat-Szenarien
          </h3>
          <div className="mt-3 overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
            <table className="min-w-full divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
              <thead className="bg-neutral-50 dark:bg-neutral-900/50">
                <tr>
                  <th className={thCls}>Scenario-ID</th>
                  <th className={thCls}>Asset</th>
                  <th className={thCls}>STRIDE</th>
                  <th className={thCls}>Damage Scenario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 bg-white dark:divide-neutral-800 dark:bg-neutral-950">
                {threats.map((t) => (
                  <tr key={t.id}>
                    <td className={tdCls}>{t.threat_scenario_id}</td>
                    <td className={tdCls}>{t.asset_id}</td>
                    <td className={tdCls}>{t.stride_type}</td>
                    <td className={`${tdCls} max-w-md truncate`}>
                      {t.damage_scenario ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {modalAsset ? (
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
            aria-labelledby="threat-modal-title"
          >
            <h2
              id="threat-modal-title"
              className="text-lg font-semibold text-neutral-900 dark:text-neutral-100"
            >
              Threat für {modalAsset.asset_id}
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              {modalAsset.asset_name}
            </p>

            <form
              onSubmit={(e) => void onSubmitThreat(e)}
              className="mt-6 space-y-4"
            >
              <div>
                <label className={labelCls}>Threat Scenario ID *</label>
                <input
                  required
                  value={threatScenarioId}
                  onChange={(e) => setThreatScenarioId(e.target.value)}
                  className={selectCls}
                  placeholder="z. B. T-01"
                />
              </div>

              <div>
                <label className={labelCls}>STRIDE-Typ *</label>
                <select
                  value={strideType}
                  onChange={(e) => setStrideType(e.target.value)}
                  className={selectCls}
                >
                  {STRIDE_TYPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900/50">
                <span className="font-medium text-neutral-700 dark:text-neutral-300">
                  Abgeleitete Eigenschaft (property):
                </span>{" "}
                <span className="text-neutral-900 dark:text-neutral-100">
                  {derivedProperty ?? "—"}
                </span>
              </div>

              <div>
                <label className={labelCls}>Damage Scenario Description</label>
                <textarea
                  rows={3}
                  value={damageScenario}
                  onChange={(e) => setDamageScenario(e.target.value)}
                  className={selectCls}
                  placeholder="Beschreibung des Schadensszenarios…"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <SfopSelect
                  label="Safety"
                  value={safetyImpact}
                  onChange={setSafetyImpact}
                  selectCls={selectCls}
                />
                <SfopSelect
                  label="Financial"
                  value={financialImpact}
                  onChange={setFinancialImpact}
                  selectCls={selectCls}
                />
                <SfopSelect
                  label="Operational"
                  value={operationalImpact}
                  onChange={setOperationalImpact}
                  selectCls={selectCls}
                />
                <SfopSelect
                  label="Privacy"
                  value={privacyImpact}
                  onChange={setPrivacyImpact}
                  selectCls={selectCls}
                />
              </div>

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

const thCls =
  "px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400";

const tdCls = "px-3 py-2 text-neutral-800 dark:text-neutral-200";

function SfopSelect({
  label,
  value,
  onChange,
  selectCls,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  selectCls: string;
}) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={selectCls}
      >
        {SFOP_OPTIONS.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}
