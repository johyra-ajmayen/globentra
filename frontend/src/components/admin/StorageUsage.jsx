import { Database, TriangleAlert } from "lucide-react";

// Phase 4: how full the database is (the free MongoDB Atlas plan holds 512 MB for records AND
// uploaded files together). The numbers come from /admin/stats -> stats.storage
// (backend/src/utils/storageUsage.js). Admin pages are in English only.

const mb = (value) => `${value.toLocaleString("en-GB", { maximumFractionDigits: 1 })} MB`;

// What to do when it is getting full, in plain words.
const advice =
  "Free space by deleting unused uploads and old drafts, or move files to free object storage (docs/DEPLOYMENT.md, \"When files outgrow the database\"). " +
  "Atlas's paid plans also hold more.";

// The banner at the top of the dashboard: only from 80% ("warning") or 95% ("critical").
export function StorageWarning({ storage }) {
  if (!storage || storage.level === "ok") return null;
  const critical = storage.level === "critical";
  return (
    <div
      role={critical ? "alert" : "status"}
      className={`mb-5 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${critical ? "border-danger-text/40 bg-danger-bg text-danger-text" : "border-warm bg-brand-soft text-ink"}`}
    >
      <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span>
        <span className="font-semibold">
          {critical ? "The database is almost full" : "The database is getting full"}: {storage.percent}% used ({mb(storage.usedMb)} of {mb(storage.limitMb)}).
        </span>{" "}
        {critical && "When it is full, sign-ups, applications and uploads stop working. "}
        {advice}
      </span>
    </div>
  );
}

// The meter in "At a glance": always shown, so the admin can see the trend.
export function StorageMeter({ storage }) {
  if (!storage) {
    return (
      <p className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
        <Database size={13} aria-hidden="true" /> Database size is not available right now.
      </p>
    );
  }
  const bar = storage.level === "critical" ? "bg-danger-text" : storage.level === "warning" ? "bg-warm" : "bg-brand";
  return (
    <div className="mt-3 rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Database size={15} aria-hidden="true" className="text-brand-text/70" /> Database storage
        </p>
        <p className="text-sm tabular-nums text-ink">
          {mb(storage.usedMb)} of {mb(storage.limitMb)} <span className="text-ink-muted">({storage.percent}%)</span>
        </p>
      </div>
      <div
        role="meter"
        aria-label="Database storage used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={storage.percent}
        aria-valuetext={`${storage.percent}% used`}
        className="mt-2 h-2 overflow-hidden rounded-full bg-line"
      >
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(storage.percent, 1)}%` }} />
      </div>
      <p className="mt-1.5 text-[11px] text-ink-muted">
        Records and uploaded files together; files take {mb(storage.filesMb)}. From 80% a warning appears at the top of the dashboard.
      </p>
    </div>
  );
}
