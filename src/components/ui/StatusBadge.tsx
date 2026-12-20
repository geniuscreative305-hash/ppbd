import type { RegistrationStatus } from "@/db/schema";
import { STATUS_META } from "@/lib/formatters";

export function StatusBadge({ status }: { status: RegistrationStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
    >
      {meta.label}
    </span>
  );
}

