import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowLeft, Pencil, ExternalLink, ShieldCheck, ShieldAlert, Archive, ArchiveRestore,
  Eye, EyeOff, Trash2, CalendarClock, GraduationCap, Landmark, Globe, CheckCircle2, Circle,
} from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import Photo from "../../components/Photo";
import ConfirmDialog from "../../components/ConfirmDialog";
import { LinkHealthPanel } from "../../components/admin/LinkHealth";
import {
  typeLabels, degreeLabels, fundingLabels, statusLabels, bdEligibilityLabels,
  formatDate, deadlineInfo, formatDeadline, formatOriginal,
} from "../../lib/opportunityOptions";

// One icon per opportunity type (used when an entry has no image yet)
const typeIcons = { scholarship: GraduationCap, university: Landmark, destination: Globe };

// A text section. Missing text is shown as "Not added yet", so the admin sees every gap.
const TextBlock = ({ title, text }) => (
  <section>
    <h2 className="font-sans text-base font-semibold text-ink">{title}</h2>
    {text ? (
      <p className="mt-1.5 whitespace-pre-line text-sm leading-7 text-ink-muted">{text}</p>
    ) : (
      <p className="mt-1.5 text-sm italic text-ink-muted/70">Not added yet</p>
    )}
  </section>
);

export default function AdminOpportunityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [reloadKey, setReloadKey] = useState(0);
  // The answer remembers which request it belongs to, so "loading" needs no manual switch
  const [result, setResult] = useState({ key: null, item: null, error: "" });
  const requestKey = `${id}|${reloadKey}`;
  const loading = result.key !== requestKey;

  const [dialog, setDialog] = useState(null);   // null, "delete" or "publish-unverified"
  const [busy, setBusy] = useState(false);      // an action is saving
  const [notice, setNotice] = useState("");     // success message
  const [actionError, setActionError] = useState("");

  // Load this opportunity (any status, because we are an admin)
  useEffect(() => {
    let ignore = false;
    api(`/admin/opportunities/${id}`)
      .then((data) => { if (!ignore) setResult({ key: requestKey, item: data.opportunity, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: requestKey, item: null, error: err.message }); });
    return () => { ignore = true; };
  }, [id, requestKey]);

  // The success message fades after 3.5 seconds
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // Sends ONLY the changed fields (our backend supports partial updates)
  const update = async (changes, message) => {
    setBusy(true);
    setActionError("");
    try {
      const data = await api(`/admin/opportunities/${id}`, { method: "PUT", body: changes });
      // The saved entry comes back without the link check (admin-only field): keep the one we have.
      setResult((r) => ({ ...r, item: { ...data.opportunity, linkCheck: r.item?.linkCheck ?? null } }));
      setNotice(message);
    } catch (err) {
      setActionError(err.message);
    }
    setBusy(false);
  };

  // Publishing something that was never verified asks for confirmation first
  const handlePublish = () => {
    if (result.item.verified) update({ status: "published" }, "Published. Students can now see it.");
    else setDialog("publish-unverified");
  };

  const confirmPublish = async () => {
    await update({ status: "published" }, "Published. Students can now see it.");
    setDialog(null);
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api(`/admin/opportunities/${id}`, { method: "DELETE" });
      navigate("/admin/opportunities", { state: { notice: `"${result.item.title}" was deleted.` } });
    } catch (err) {
      setActionError(err.message);
      setBusy(false);
      setDialog(null);
    }
  };

  // TEMPORARY return. We replace this with the real design in Step 1.3
    // Loading: grey placeholder blocks
  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-40 animate-pulse rounded-2xl bg-line" />
        <div className="h-8 w-2/3 animate-pulse rounded bg-line" />
        <div className="h-64 animate-pulse rounded-2xl bg-line" />
      </div>
    );
  }

  // Not found, or the server could not be reached
  if (result.error || !result.item) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <p role="alert" className="font-medium text-danger-text">{result.error || "Opportunity not found"}</p>
        <div className="mt-3 flex justify-center gap-4 text-sm">
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-medium text-brand-text hover:underline">Try again</button>
          <Link to="/admin/opportunities" className="font-medium text-brand-text hover:underline">Back to opportunities</Link>
        </div>
      </div>
    );
  }

  const o = result.item;
  const TypeIcon = typeIcons[o.type] || Globe;
  const deadline = deadlineInfo(o.deadline, undefined, o.deadlineTimeZone);
  const published = o.status === "published";
  const archived = o.status === "archived";

  // Colour of the Bangladesh eligibility box
  const bdTone = { confirmed: "brand", "not-eligible": "danger", "needs-verification": "warm" }[o.bangladeshEligibility?.status] || "muted";

  // A checklist that shows what is still missing before this entry is ready for students
  const checklist = [
    { label: "Description", done: Boolean(o.description) },
    { label: "Eligibility", done: Boolean(o.eligibility) },
    { label: "Required documents", done: o.requiredDocuments?.length > 0 },
    { label: "Application process", done: Boolean(o.applicationProcess) },
    { label: "Deadline or key dates", done: Boolean(o.deadline) || o.importantDates?.length > 0 },
    { label: "Image", done: Boolean(o.image) },
    { label: "Bangladesh eligibility checked", done: o.bangladeshEligibility?.status !== "needs-verification" },
    { label: "Verified on the official source", done: o.verified },
  ];
  const doneCount = checklist.filter((c) => c.done).length;

  const actionBtn = "inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-brand-soft disabled:opacity-50";

  return (
    <div>
      <Link to="/admin/opportunities" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand-text">
        <ArrowLeft size={15} aria-hidden="true" /> All opportunities
      </Link>

      {/* Header: image, badges, title */}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {o.image ? (
          <Photo src={o.image} alt="" width={1600} height={600} className="aspect-[16/6] w-full" />
        ) : (
          <div aria-hidden="true" className="flex aspect-[16/6] w-full items-center justify-center bg-brand-soft text-brand-text/40">
            <TypeIcon size={48} />
          </div>
        )}
        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={published ? "brand" : archived ? "danger" : "muted"}>{statusLabels[o.status]}</Badge>
            <Badge tone={o.verified ? "brand" : "warm"}>
              {o.verified ? <ShieldCheck size={12} aria-hidden="true" /> : <ShieldAlert size={12} aria-hidden="true" />}
              {o.verified ? "Verified" : "Not verified"}
            </Badge>
            <Badge>{typeLabels[o.type]}</Badge>
            <Badge tone={deadline.tone} title={deadline.title}><CalendarClock size={12} aria-hidden="true" /> {deadline.label}</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-semibold leading-tight text-ink">{o.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {[o.organization, o.location, o.country].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      {/* Messages */}
      {notice && <p role="status" className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{notice}</p>}
      {actionError && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{actionError}</p>}

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link to={`/admin/opportunities/${id}/edit`} className={actionBtn}><Pencil size={15} aria-hidden="true" /> Edit</Link>

        {published ? (
          <button disabled={busy} onClick={() => update({ status: "draft" }, "Unpublished. It is hidden from students.")} className={actionBtn}>
            <EyeOff size={15} aria-hidden="true" /> Unpublish
          </button>
        ) : (
          <button disabled={busy || archived} onClick={handlePublish} className={actionBtn} title={archived ? "Restore it first" : undefined}>
            <Eye size={15} aria-hidden="true" /> Publish
          </button>
        )}

        <button
          disabled={busy}
          onClick={() => update({ verified: !o.verified }, o.verified ? "Verification removed." : "Marked as verified. Today's date was recorded.")}
          className={actionBtn}
        >
          {o.verified ? <ShieldAlert size={15} aria-hidden="true" /> : <ShieldCheck size={15} aria-hidden="true" />}
          {o.verified ? "Remove verification" : "Mark verified"}
        </button>

        <button
          disabled={busy}
          onClick={() => update({ status: archived ? "draft" : "archived" }, archived ? "Restored as a draft." : "Archived. It is hidden from students but kept as a record.")}
          className={actionBtn}
        >
          {archived ? <ArchiveRestore size={15} aria-hidden="true" /> : <Archive size={15} aria-hidden="true" />}
          {archived ? "Restore" : "Archive"}
        </button>

        <a href={o.officialLink} target="_blank" rel="noopener noreferrer" className={actionBtn}>
          Official page <ExternalLink size={14} aria-hidden="true" />
        </a>
        {published && (
          <Link to={`/opportunities/${id}`} target="_blank" className={actionBtn}>Public page</Link>
        )}

        <button onClick={() => setDialog("delete")} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-danger-text/40 px-3 py-1.5 text-sm font-medium text-danger-text transition hover:bg-danger-bg">
          <Trash2 size={15} aria-hidden="true" /> Delete
        </button>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">

        {/* MAIN COLUMN: everything a student would read */}
        <div className="space-y-5 rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:col-span-2">
          <TextBlock title="About" text={o.description} />
          <TextBlock title="About the organization" text={o.aboutOrganization} />
          <TextBlock title="Eligibility" text={o.eligibility} />
          <TextBlock title="Academic requirements" text={o.academicRequirements} />
          <TextBlock title="English language requirements" text={o.englishRequirements} />
          <TextBlock title="Funding" text={o.fundingDetails} />
          <TextBlock title="Tuition and costs" text={o.tuitionInfo} />

          <section>
            <h2 className="font-sans text-base font-semibold text-ink">Required documents</h2>
            {o.requiredDocuments?.length > 0 ? (
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-6 text-ink-muted">
                {o.requiredDocuments.map((d) => <li key={d}>{d}</li>)}
              </ul>
            ) : (
              <p className="mt-1.5 text-sm italic text-ink-muted/70">Not added yet</p>
            )}
          </section>

          <TextBlock title="How to apply" text={o.applicationProcess} />

          {o.importantDates?.length > 0 && (
            <section>
              <h2 className="font-sans text-base font-semibold text-ink">Important dates</h2>
              <ul className="mt-1.5 space-y-1 text-sm text-ink-muted">
                {o.importantDates.map((d) => (
                  <li key={`${d.label}-${d.date}`}><span className="font-medium text-ink">{formatDate(d.date)}</span> · {d.label}</li>
                ))}
              </ul>
            </section>
          )}

          {o.sourceLinks?.length > 0 && (
            <section>
              <h2 className="font-sans text-base font-semibold text-ink">Official sources</h2>
              <ul className="mt-1.5 space-y-1 text-sm">
                {o.sourceLinks.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-text hover:underline">
                      {s.label || s.url} <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* SIDE COLUMN: facts, Bangladesh eligibility, verification, readiness */}
        {/* A name, so screen readers can tell it apart from the admin menu (also an aside) */}
        <aside aria-label="Facts and checks" className="space-y-4">

          {o.completeness && (
            <div className="rounded-2xl border border-line bg-surface p-4">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted">Listing completeness</h2>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{o.completeness.score}%</p>
              {o.completeness.missing.length > 0 ? (
                <>
                  <p className="mt-1 text-sm text-ink-muted">Students are matched on these, so add them (or write "not stated" in the matching text box):</p>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-ink">
                    {o.completeness.missing.map((m) => <li key={m.key}>{m.label}</li>)}
                  </ul>
                </>
              ) : (
                <p className="mt-1 text-sm text-ink-muted">Every matching field is filled in.</p>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted">Key facts</h2>
            <dl className="mt-2 divide-y divide-line text-sm">
              {[
                ["Country", o.country],
                ["Location", o.location],
                ["Degree levels", o.degreeLevels?.map((d) => degreeLabels[d]).join(", ")],
                ["Subjects", o.subjects?.join(", ")],
                ["Funding", fundingLabels[o.fundingType]],
                ["Minimum IELTS", o.ieltsMin ?? ""],
                ["Minimum TOEFL iBT", o.toeflMin ?? ""],
                ["Minimum Duolingo", o.duolingoMin ?? ""],
                ["Minimum CGPA", o.cgpaMin != null ? `${o.cgpaMin} / ${o.cgpaScale || 4}` : ""],
                ["Tuition per year", o.tuitionPerYear != null ? `${o.tuitionPerYear.toLocaleString("en")} ${o.costCurrency || ""}`.trim() : ""],
                ["Living cost per year", o.livingCostPerYear != null ? `${o.livingCostPerYear.toLocaleString("en")} ${o.costCurrency || ""}`.trim() : ""],
                ["Deadline", o.deadline ? `${formatOriginal(o.deadline, o.deadlineTimeZone)} · ${formatDeadline(o.deadline)} Bangladesh time` : o.rollingDeadline ? "No fixed deadline (all year)" : ""],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 py-2">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="text-right font-medium text-ink">{value || <span className="font-normal italic text-ink-muted/70">Not added</span>}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted">Bangladesh eligibility</h2>
            <div className="mt-2"><Badge tone={bdTone}>{bdEligibilityLabels[o.bangladeshEligibility?.status]}</Badge></div>
            {o.bangladeshEligibility?.note && <p className="mt-2 text-sm leading-6 text-ink-muted">{o.bangladeshEligibility.note}</p>}
          </div>

          <LinkHealthPanel
            opportunityId={id}
            officialLink={o.officialLink}
            linkCheck={o.linkCheck}
            onChecked={(linkCheck) => setResult((r) => ({ ...r, item: { ...r.item, linkCheck } }))}
          />

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted">Verification</h2>
            <p className="mt-2 text-sm text-ink">
              {o.verified && o.lastVerifiedAt ? `Verified on ${formatDate(o.lastVerifiedAt)}` : "Never verified"}
            </p>
            <p className="mt-1 text-xs leading-5 text-ink-muted">
              Before marking verified, open the official page and confirm the deadline, eligibility and funding.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Ready for students: {doneCount}/{checklist.length}
            </h2>
            <ul className="mt-2 space-y-1.5 text-sm">
              {checklist.map((c) => (
                <li key={c.label} className={`flex items-center gap-2 ${c.done ? "text-ink" : "text-ink-muted"}`}>
                  {c.done
                    ? <CheckCircle2 size={15} className="text-brand-text" aria-label="Done" />
                    : <Circle size={15} aria-label="Missing" />}
                  {c.label}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-ink-muted">
              Added {formatDate(o.createdAt)} · Updated {formatDate(o.updatedAt)}
            </p>
          </div>
        </aside>
      </div>

      {/* Confirmations */}
      <ConfirmDialog
        open={dialog === "publish-unverified"}
        busy={busy}
        title="Publish without verification?"
        message="This entry is not marked as verified. Students will see it, so check the official page first."
        confirmLabel="Publish anyway"
        onConfirm={confirmPublish}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        busy={busy}
        danger
        title="Delete this opportunity?"
        message={`"${o.title}" will be permanently removed, along with every student's saved copy. To only hide it from students, use Archive instead.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}