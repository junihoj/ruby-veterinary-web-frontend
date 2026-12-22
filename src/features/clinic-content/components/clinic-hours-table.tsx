import { cn } from "@/shared/utils/cn";
import type { ClinicHoursRow } from "@/shared/config/clinic-shell";

export interface ClinicHoursTableProps {
  rows: readonly ClinicHoursRow[];
  caption?: string;
}

export function ClinicHoursTable({
  rows,
  caption = "Opening hours",
}: ClinicHoursTableProps) {
  return (
    <div className="overflow-hidden rounded-lg border border-border-primary bg-bg-elevated">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-bg-secondary text-xs uppercase tracking-wide text-text-secondary">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Day
            </th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">
              Hours
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.weekday}
              className={cn(
                "border-t border-border-primary",
                row.isToday && "bg-sage-50 dark:bg-bg-secondary",
              )}
            >
              <th scope="row" className="px-4 py-2.5 font-medium text-text-primary">
                {row.label}
                {row.isToday ? (
                  <span className="ml-2 rounded-full bg-sage-100 px-2 py-0.5 text-xs font-medium text-sage-800 dark:bg-sage-900/50 dark:text-sage-300">
                    Today
                  </span>
                ) : null}
              </th>
              <td className="px-4 py-2.5 text-right text-text-secondary">
                {row.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
