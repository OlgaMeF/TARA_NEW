"use client";

import type { FeasibilityParamKey } from "@/lib/risk";
import {
  FEASIBILITY_PARAM_KEYS,
  FEASIBILITY_PARAM_MAX,
  FEASIBILITY_PARAM_MIN,
} from "@/lib/risk";

const LABELS: Record<FeasibilityParamKey, string> = {
  elapsed_time: "Elapsed Time",
  specialist_expertise: "Specialist Expertise",
  knowledge_item: "Knowledge of Item",
  window_opportunity: "Window of Opportunity",
  equipment: "Equipment",
};

export type AttackSlidersProps = {
  values: Record<FeasibilityParamKey, number>;
  onChange: (key: FeasibilityParamKey, value: number) => void;
  disabled?: boolean;
};

export function AttackSliders({
  values,
  onChange,
  disabled,
}: AttackSlidersProps) {
  return (
    <div className="space-y-5">
      {FEASIBILITY_PARAM_KEYS.map((key) => (
        <div key={key}>
          <div className="flex items-center justify-between gap-4">
            <label
              htmlFor={`feas-${key}`}
              className="text-xs font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400"
            >
              {LABELS[key]}
            </label>
            <span className="tabular-nums text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {values[key]}
            </span>
          </div>
          <input
            id={`feas-${key}`}
            type="range"
            min={FEASIBILITY_PARAM_MIN}
            max={FEASIBILITY_PARAM_MAX}
            step={1}
            disabled={disabled}
            value={values[key]}
            onChange={(e) => onChange(key, Number.parseInt(e.target.value, 10))}
            className="mt-2 h-2 w-full cursor-pointer accent-neutral-900 disabled:cursor-not-allowed dark:accent-neutral-100"
          />
          <div className="mt-1 flex justify-between text-[10px] text-neutral-400 dark:text-neutral-500">
            <span>{FEASIBILITY_PARAM_MIN}</span>
            <span>ISO-Stufen (0–{FEASIBILITY_PARAM_MAX})</span>
            <span>{FEASIBILITY_PARAM_MAX}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
