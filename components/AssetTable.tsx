"use client";

import { useCallback, useEffect, useState } from "react";

import type { AssetRow, CySValue } from "@/lib/asset-types";

const labelCls =
  "block text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400";

const thCls =
  "px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400";

const tdCls = "px-3 py-2 text-neutral-800 dark:text-neutral-200";

type AssetTableProps = {
  projectId: number;
};

async function fetchAssets(projectId: number): Promise<AssetRow[]> {
  const res = await fetch(`/api/assets?project_id=${projectId}`, {
    credentials: "include",
  });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(err?.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<AssetRow[]>;
}

function cysDisplay(justification: string | null): "Ja" | "Nein" {
  return justification === null || justification === "" ? "Ja" : "Nein";
}

export function AssetTable({ projectId }: AssetTableProps) {
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [assetId, setAssetId] = useState("");
  const [assetName, setAssetName] = useState("");
  const [allocation, setAllocation] = useState("");
  const [descriptionInteraction, setDescriptionInteraction] = useState("");

  const [cysC, setCysC] = useState<CySValue>("yes");
  const [cysI, setCysI] = useState<CySValue>("yes");
  const [cysA, setCysA] = useState<CySValue>("yes");
  const [cysAu, setCysAu] = useState<CySValue>("yes");

  const [jC, setJC] = useState("");
  const [jI, setJI] = useState("");
  const [jA, setJA] = useState("");
  const [jAu, setJAu] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setListError(null);
    setLoading(true);
    try {
      const rows = await fetchAssets(projectId);
      setAssets(rows);
    } catch (e) {
      if (e instanceof Error && e.message !== "Unauthorized") {
        setListError(e.message);
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  function resetForm() {
    setAssetId("");
    setAssetName("");
    setAllocation("");
    setDescriptionInteraction("");
    setCysC("yes");
    setCysI("yes");
    setCysA("yes");
    setCysAu("yes");
    setJC("");
    setJI("");
    setJA("");
    setJAu("");
    setFormError(null);
  }

  function validateClient(): string | null {
    if (!assetId.trim() || !assetName.trim()) {
      return "Asset-ID und Asset-Name sind Pflichtfelder.";
    }
    if (cysC === "no" && !jC.trim()) {
      return "Begründung für Confidentiality ist Pflicht, wenn CyS = Nein.";
    }
    if (cysI === "no" && !jI.trim()) {
      return "Begründung für Integrity ist Pflicht, wenn CyS = Nein.";
    }
    if (cysA === "no" && !jA.trim()) {
      return "Begründung für Availability ist Pflicht, wenn CyS = Nein.";
    }
    if (cysAu === "no" && !jAu.trim()) {
      return "Begründung für Authenticity ist Pflicht, wenn CyS = Nein.";
    }
    return null;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const err = validateClient();
    if (err) {
      setFormError(err);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/assets", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          asset_id: assetId.trim(),
          asset_name: assetName.trim(),
          allocation_to_module: allocation.trim() || undefined,
          description_of_interaction: descriptionInteraction.trim() || undefined,
          cybersecurity_relevant_confidentiality: cysC,
          cybersecurity_relevant_integrity: cysI,
          cybersecurity_relevant_availability: cysA,
          cybersecurity_relevant_authenticity: cysAu,
          confidentiality_justification: cysC === "no" ? jC.trim() : undefined,
          integrity_justification: cysI === "no" ? jI.trim() : undefined,
          availability_justification: cysA === "no" ? jA.trim() : undefined,
          authenticity_justification: cysAu === "no" ? jAu.trim() : undefined,
        }),
      });

      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }

      const payload = (await res.json().catch(() => null)) as
        | AssetRow
        | { error?: string }
        | null;

      if (!res.ok) {
        setFormError(
          payload && "error" in payload && payload.error
            ? payload.error
            : "Asset konnte nicht gespeichert werden.",
        );
        return;
      }

      resetForm();
      await load();
    } catch {
      setFormError("Netzwerkfehler. Bitte erneut versuchen.");
    } finally {
      setSubmitting(false);
    }
  }

  async function onDelete(id: number, label: string) {
    if (
      !window.confirm(
        `Asset „${label}“ wirklich löschen? Verknüpfungen können davon abhängen.`,
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/assets/${id}`, {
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

  const selectCls =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100";

  const inputCls =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100";

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
        <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
          Neues Asset erfassen
        </h3>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Cybersecurity-Relevanz (CyS) je Eigenschaft: Bei „Nein“ ist eine
          ISO-konforme Begründung erforderlich.
        </p>

        <form onSubmit={(e) => void onSubmit(e)} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Asset-ID *</label>
              <input
                required
                value={assetId}
                onChange={(e) => setAssetId(e.target.value)}
                className={inputCls}
                placeholder="z. B. A-01"
              />
            </div>
            <div>
              <label className={labelCls}>Asset-Name *</label>
              <input
                required
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Zuordnung zum Modul</label>
            <input
              value={allocation}
              onChange={(e) => setAllocation(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Beschreibung der Interaktion</label>
            <textarea
              rows={2}
              value={descriptionInteraction}
              onChange={(e) => setDescriptionInteraction(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <CySBlock
              title="Confidentiality"
              value={cysC}
              onChange={setCysC}
              justification={jC}
              onJustificationChange={setJC}
              selectCls={selectCls}
              inputCls={inputCls}
            />
            <CySBlock
              title="Integrity"
              value={cysI}
              onChange={setCysI}
              justification={jI}
              onJustificationChange={setJI}
              selectCls={selectCls}
              inputCls={inputCls}
            />
            <CySBlock
              title="Availability"
              value={cysA}
              onChange={setCysA}
              justification={jA}
              onJustificationChange={setJA}
              selectCls={selectCls}
              inputCls={inputCls}
            />
            <CySBlock
              title="Authenticity"
              value={cysAu}
              onChange={setCysAu}
              justification={jAu}
              onJustificationChange={setJAu}
              selectCls={selectCls}
              inputCls={inputCls}
            />
          </div>

          {formError && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            {submitting ? "Speichern…" : "Asset speichern"}
          </button>
        </form>
      </section>

      <section>
        <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
          Erfasste Assets
        </h3>
        {listError && (
          <p className="mt-2 text-sm text-red-600 dark:text-red-400">{listError}</p>
        )}
        {loading ? (
          <p className="mt-4 text-sm text-neutral-500">Laden…</p>
        ) : assets.length === 0 ? (
          <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400">
            Noch keine Assets für dieses Projekt.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
            <table className="min-w-full divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
              <thead className="bg-neutral-50 dark:bg-neutral-900/50">
                <tr>
                  <th className={thCls}>Asset-ID</th>
                  <th className={thCls}>Name</th>
                  <th className={thCls}>Modul</th>
                  <th className={thCls}>C</th>
                  <th className={thCls}>I</th>
                  <th className={thCls}>A</th>
                  <th className={thCls}>Au</th>
                  <th className={thCls} />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 bg-white dark:divide-neutral-800 dark:bg-neutral-950">
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td className={tdCls}>{a.asset_id}</td>
                    <td className={tdCls}>{a.asset_name}</td>
                    <td className={`${tdCls} max-w-[160px] truncate`}>
                      {a.allocation_to_module ?? "—"}
                    </td>
                    <td className={tdCls}>{cysDisplay(a.confidentiality_justification)}</td>
                    <td className={tdCls}>{cysDisplay(a.integrity_justification)}</td>
                    <td className={tdCls}>{cysDisplay(a.availability_justification)}</td>
                    <td className={tdCls}>{cysDisplay(a.authenticity_justification)}</td>
                    <td className={`${tdCls} text-right`}>
                      <button
                        type="button"
                        onClick={() => void onDelete(a.id, a.asset_id)}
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
        )}
      </section>
    </div>
  );
}

type CySBlockProps = {
  title: string;
  value: CySValue;
  onChange: (v: CySValue) => void;
  justification: string;
  onJustificationChange: (v: string) => void;
  selectCls: string;
  inputCls: string;
};

function CySBlock({
  title,
  value,
  onChange,
  justification,
  onJustificationChange,
  selectCls,
  inputCls,
}: CySBlockProps) {
  return (
    <div className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <label className={labelCls}>
        CyS · {title}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as CySValue)}
        className={selectCls}
      >
        <option value="yes">Ja (relevant)</option>
        <option value="no">Nein</option>
      </select>
      {value === "no" ? (
        <div className="mt-3">
          <label className={labelCls}>Begründung (Pflicht) *</label>
          <textarea
            required
            rows={2}
            value={justification}
            onChange={(e) => onJustificationChange(e.target.value)}
            className={inputCls}
          />
        </div>
      ) : null}
    </div>
  );
}
