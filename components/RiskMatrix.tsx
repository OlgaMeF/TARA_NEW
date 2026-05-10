"use client";

import type { AttackFeasibilityRating } from "@/lib/risk";
import {
  FEASIBILITY_MATRIX_AXIS,
  formatImpactLevel,
  getRiskValue,
  type MaxImpactLevel,
} from "@/lib/risk";

export type RiskMatrixHighlight = {
  impactLevel: MaxImpactLevel;
  feasibility: AttackFeasibilityRating;
};

type RiskMatrixProps = {
  highlight?: RiskMatrixHighlight | null;
};

const IMPACT_ROWS: MaxImpactLevel[] = [3, 2, 1, 0];

function cellTone(value: number): string {
  switch (value) {
    case 5:
      return "bg-red-600 text-white dark:bg-red-700";
    case 4:
      return "bg-orange-500 text-white dark:bg-orange-600";
    case 3:
      return "bg-amber-400 text-neutral-900 dark:bg-amber-500 dark:text-neutral-900";
    case 2:
      return "bg-lime-300 text-neutral-900 dark:bg-lime-400";
    default:
      return "bg-emerald-500 text-white dark:bg-emerald-600";
  }
}

export function RiskMatrix({ highlight }: RiskMatrixProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
      <table className="min-w-[320px] border-collapse text-center text-xs sm:text-sm">
        <thead>
          <tr>
            <th className="border border-neutral-200 bg-neutral-100 px-2 py-2 dark:border-neutral-700 dark:bg-neutral-900">
              Impact \ Feasibility
            </th>
            {FEASIBILITY_MATRIX_AXIS.map((f) => (
              <th
                key={f}
                className="max-w-[88px] border border-neutral-200 bg-neutral-100 px-1 py-2 font-medium leading-tight text-neutral-700 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
              >
                {f}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {IMPACT_ROWS.map((impact) => (
            <tr key={impact}>
              <th className="border border-neutral-200 bg-neutral-50 px-2 py-2 font-medium text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900/60 dark:text-neutral-200">
                {formatImpactLevel(impact)}
              </th>
              {FEASIBILITY_MATRIX_AXIS.map((feas) => {
                const v = getRiskValue(impact, feas);
                const isHi =
                  highlight &&
                  highlight.impactLevel === impact &&
                  highlight.feasibility === feas;
                return (
                  <td
                    key={`${impact}-${feas}`}
                    className={`border border-neutral-200 px-1 py-2 font-semibold tabular-nums transition dark:border-neutral-700 ${cellTone(v)} ${
                      isHi ? "ring-2 ring-neutral-900 ring-offset-2 dark:ring-white dark:ring-offset-neutral-950" : ""
                    }`}
                  >
                    {v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-neutral-200 px-3 py-2 text-[10px] text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
        Orientierung: höhere Machbarkeit (rechts) und höherer Impact (oben) → höherer
        Risk Value (1–5). Auswahl eines Pfads hebt die Zelle hervor.
      </p>
    </div>
  );
}
