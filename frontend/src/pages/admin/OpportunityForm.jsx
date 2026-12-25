import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, ExternalLink, Plus, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import ImagePicker from "../../components/admin/ImagePicker";
import { typeOptions, degreeOptions, fundingOptions, allTimeZones, zonedParts } from "../../lib/opportunityOptions";

// The full set of fields the backend model supports.
// Text lists (subjects, documents) are edited as one-per-line textareas and
// converted to arrays on save. Dates and links use small repeatable rows.
const emptyForm = {
  title: "",
  type: "scholarship",
  categories: [],
  organization: "",
  aboutOrganization: "",
  country: "",
  location: "",
  degreeLevels: [],
  subjectsText: "",
  fundingType: "not-applicable",
  fundingDetails: "",
  tuitionInfo: "",
  description: "",
  eligibility: "",
  academicRequirements: "",
  englishRequirements: "",
  ieltsMin: "",
  toeflMin: "",
  duolingoMin: "",
  cgpaMin: "",
  cgpaScale: "4",
  costCurrency: "",
  tuitionPerYear: "",
  livingCostPerYear: "",
  rollingDeadline: false,
  requiredDocsText: "",
  applicationProcess: "",
  deadline: "",
  deadlineTime: "23:59", // task 11: the closing time, in the zone below
  deadlineTimeZone: "", // "" = the country's usual time zone (chosen by the server)
  importantDates: [], // { label, date }
  officialLink: "",
  sourceLinks: [], // { label, url }
  bdStatus: "needs-verification",
  bdNote: "",
  verified: false,
  pinned: false,
  image: "",
  status: "draft",
};

const inputClass = (hasError) =>
  `w-full rounded-lg border ${hasError ? "border-danger-text" : "border-line"} bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40`;

const isWebLink = (value) => /^https?:\/\/\S+$/i.test(value.trim());

// "a\nb\n\n c" -> ["a", "b", "c"]
const toLines = (text) => text.split("\n").map((s) => s.trim()).filter(Boolean);

// Friendly checks before we contact the server (the backend validates again).
function validate(form) {
  const errors = {};
  if (form.title.trim().length < 3) errors.title = "Title must be at least 3 characters";
  if (form.country.trim().length < 2) errors.country = "Country is required";
  if (form.description.trim().length < 20) errors.description = "Description must be at least 20 characters";
  if (!isWebLink(form.officialLink)) errors.officialLink = "Enter the full official link, starting with http:// or https://";
  form.sourceLinks.forEach((s, i) => {
    if (s.url && !isWebLink(s.url)) errors[`source-${i}`] = "Link must start with http:// or https://";
  });
  return errors;
}

// A label + the input + a hint or an error message.
function Field({ id, label, required, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        {label}
        {required && <span className="text-danger-text"> *</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger-text">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>
      )}
    </div>
  );
}

// A list of repeatable rows (label + a date or a URL), with add/remove buttons.
function RowList({ rows, onChange, valueKey, valueType, valuePlaceholder, labelPlaceholder, addLabel }) {
  const update = (index, key, value) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, [key]: value } : r)));

  return (
    <div className="space-y-2">
      {rows.map((row, index) => (
        <div key={index} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={row.label}
            onChange={(e) => update(index, "label", e.target.value)}
            placeholder={labelPlaceholder}
            className={`${inputClass(false)} sm:flex-1`}
          />
          <input
            type={valueType}
            value={row[valueKey]}
            onChange={(e) => update(index, valueKey, e.target.value)}
            placeholder={valuePlaceholder}
            className={`${inputClass(false)} sm:w-56`}
          />
          <button
            type="button"
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
            aria-label="Remove row"
            className="flex h-9 w-9 shrink-0 items-center justify-center self-center rounded-lg border border-danger-text/40 text-danger-text transition hover:bg-danger-bg"
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...rows, { label: "", [valueKey]: "" }])}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-brand-text transition hover:bg-brand-soft"
      >
        <Plus size={15} aria-hidden="true" /> {addLabel}
      </button>
    </div>
  );
}

export default function OpportunityForm() {
  const { id } = useParams(); // present only on the edit page
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(emptyForm);
  const [categories, setCategories] = useState([]); // only kind "category"
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loadingItem, setLoadingItem] = useState(isEdit);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);

  // Load the selectable categories (kind "category") once.
  useEffect(() => {
    let ignore = false;
    api("/categories")
      .then((data) => {
        if (!ignore) setCategories((data.categories || []).filter((c) => c.kind === "category"));
      })
      .catch(() => {}); // the form still works without the list
    return () => { ignore = true; };
  }, []);

  // EDIT MODE: load the entry and fill every field.
  useEffect(() => {
    if (!isEdit) return;
    let ignore = false;

    async function loadItem() {
      try {
        const { opportunity: o } = await api(`/admin/opportunities/${id}`);
        if (ignore) return;
        setForm({
          title: o.title || "",
          type: o.type || "scholarship",
          categories: o.categories || [],
          organization: o.organization || "",
          aboutOrganization: o.aboutOrganization || "",
          country: o.country || "",
          location: o.location || "",
          degreeLevels: o.degreeLevels || [],
          subjectsText: (o.subjects || []).join("\n"),
          fundingType: o.fundingType || "not-applicable",
          fundingDetails: o.fundingDetails || "",
          tuitionInfo: o.tuitionInfo || "",
          description: o.description || "",
          eligibility: o.eligibility || "",
          academicRequirements: o.academicRequirements || "",
          englishRequirements: o.englishRequirements || "",
          ieltsMin: o.ieltsMin != null ? String(o.ieltsMin) : "",
          toeflMin: o.toeflMin != null ? String(o.toeflMin) : "",
          duolingoMin: o.duolingoMin != null ? String(o.duolingoMin) : "",
          cgpaMin: o.cgpaMin != null ? String(o.cgpaMin) : "",
          cgpaScale: String(o.cgpaScale || 4),
          costCurrency: o.costCurrency || "",
          tuitionPerYear: o.tuitionPerYear != null ? String(o.tuitionPerYear) : "",
          livingCostPerYear: o.livingCostPerYear != null ? String(o.livingCostPerYear) : "",
          rollingDeadline: Boolean(o.rollingDeadline),
          requiredDocsText: (o.requiredDocuments || []).join("\n"),
          applicationProcess: o.applicationProcess || "",
          // The deadline as the provider wrote it, in its own time zone (task 11). An older
          // date-only deadline (no zone yet) is that date, closing at 23:59.
          deadline: o.deadline ? zonedParts(o.deadline, o.deadlineTimeZone || "UTC").date : "",
          deadlineTime: o.deadline && o.deadlineTimeZone ? zonedParts(o.deadline, o.deadlineTimeZone).time : "23:59",
          deadlineTimeZone: o.deadlineTimeZone || "",
          importantDates: (o.importantDates || []).map((d) => ({
            label: d.label || "",
            date: d.date ? String(d.date).slice(0, 10) : "",
          })),
          officialLink: o.officialLink || "",
          sourceLinks: (o.sourceLinks || []).map((s) => ({ label: s.label || "", url: s.url || "" })),
          bdStatus: o.bangladeshEligibility?.status || "needs-verification",
          bdNote: o.bangladeshEligibility?.note || "",
          verified: Boolean(o.verified),
          pinned: Boolean(o.pinned),
          image: o.image || "",
          status: o.status || "draft",
        });
      } catch (err) {
        if (!ignore) setLoadError(err.message);
      }
      if (!ignore) setLoadingItem(false);
    }

    loadItem();
    return () => { ignore = true; };
  }, [id, isEdit]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
  };

  const toggleInList = (name, value) => {
    setForm((f) => ({
      ...f,
      [name]: f[name].includes(value) ? f[name].filter((d) => d !== value) : [...f[name], value],
    }));
  };

  const bind = (name) => ({
    id: name,
    name,
    value: form[name],
    onChange: handleChange,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    className: inputClass(errors[name]),
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const firstKey = Object.keys(found)[0];
      // Source-link errors have no field of their own, so show them in the message box.
      if (firstKey.startsWith("source-")) setServerError(found[firstKey]);
      document.getElementById(firstKey.startsWith("source-") ? "officialLink" : firstKey)?.focus();
      return;
    }

    // Build the exact payload the backend expects.
    const payload = {
      title: form.title.trim(),
      type: form.type,
      categories: form.categories,
      organization: form.organization.trim(),
      aboutOrganization: form.aboutOrganization.trim(),
      country: form.country.trim(),
      location: form.location.trim(),
      degreeLevels: form.degreeLevels,
      subjects: toLines(form.subjectsText),
      fundingType: form.fundingType,
      fundingDetails: form.fundingDetails.trim(),
      tuitionInfo: form.tuitionInfo.trim(),
      description: form.description.trim(),
      eligibility: form.eligibility.trim(),
      academicRequirements: form.academicRequirements.trim(),
      englishRequirements: form.englishRequirements.trim(),
      ieltsMin: form.ieltsMin === "" ? null : Number(form.ieltsMin),
      toeflMin: form.toeflMin === "" ? null : Number(form.toeflMin),
      duolingoMin: form.duolingoMin === "" ? null : Number(form.duolingoMin),
      cgpaMin: form.cgpaMin === "" ? null : Number(form.cgpaMin),
      cgpaScale: Number(form.cgpaScale),
      costCurrency: form.costCurrency.trim().toUpperCase(),
      tuitionPerYear: form.tuitionPerYear === "" ? null : Number(form.tuitionPerYear),
      livingCostPerYear: form.livingCostPerYear === "" ? null : Number(form.livingCostPerYear),
      rollingDeadline: form.rollingDeadline,
      requiredDocuments: toLines(form.requiredDocsText),
      applicationProcess: form.applicationProcess.trim(),
      deadline: form.rollingDeadline ? null : form.deadline || null, // "no fixed deadline" wins
      deadlineTime: form.deadlineTime || "23:59",
      deadlineTimeZone: form.deadlineTimeZone,
      importantDates: form.importantDates
        .filter((d) => d.label.trim() && d.date)
        .map((d) => ({ label: d.label.trim(), date: d.date })),
      officialLink: form.officialLink.trim(),
      sourceLinks: form.sourceLinks
        .filter((s) => s.url.trim())
        .map((s) => ({ label: s.label.trim(), url: s.url.trim() })),
      bangladeshEligibility: { status: form.bdStatus, note: form.bdNote.trim() },
      verified: form.verified,
      pinned: form.pinned,
      image: form.image.trim(),
      status: form.status,
    };

    setSaving(true);
    try {
      await api(isEdit ? `/admin/opportunities/${id}` : "/admin/opportunities", {
        method: isEdit ? "PUT" : "POST",
        body: payload,
      });
      navigate("/admin/opportunities", {
        state: { notice: `"${payload.title}" was ${isEdit ? "updated" : "added"}.` },
      });
    } catch (err) {
      setServerError(err.message);
      setSaving(false);
    }
  };

  if (loadingItem) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-line" />
        ))}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-line bg-surface p-8 text-center">
        <p role="alert" className="font-medium text-danger-text">{loadError}</p>
        <Link to="/admin/opportunities" className="mt-3 inline-block text-sm font-medium text-brand-text hover:underline">
          ← Back to opportunities
        </Link>
      </div>
    );
  }

  const sectionClass = "rounded-xl border border-line bg-surface p-4 sm:p-5";
  const sectionTitle = "mb-3 font-sans text-sm font-semibold uppercase tracking-wide text-ink-muted";

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/admin/opportunities" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand-text">
        <ArrowLeft size={15} aria-hidden="true" /> Back to opportunities
      </Link>

      <h1 className="text-2xl font-semibold text-ink">{isEdit ? "Edit opportunity" : "Add opportunity"}</h1>
      <p className="mb-4 text-sm text-ink-muted">
        Copy details from the official source. Students are always told to confirm everything there.
      </p>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && (
          <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{serverError}</p>
        )}

        {/* SECTION 1: Basics */}
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Basics</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field id="title" label="Title" required error={errors.title}>
                <input {...bind("title")} maxLength={150} placeholder="e.g. Name of the scholarship or university" />
              </Field>
            </div>

            <Field id="type" label="Type" required>
              <select {...bind("type")}>
                {typeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>

            <Field id="country" label="Country" required error={errors.country}>
              <input {...bind("country")} placeholder="e.g. Germany" />
            </Field>

            <Field id="organization" label="Organization" hint="The university or scholarship provider.">
              <input {...bind("organization")} maxLength={150} placeholder="Optional" />
            </Field>

            <Field id="location" label="Location" hint="City or region, if useful.">
              <input {...bind("location")} maxLength={150} placeholder="Optional" />
            </Field>

            <div className="sm:col-span-2">
              <Field id="aboutOrganization" label="About the organization" hint="A short background on the provider.">
                <textarea {...bind("aboutOrganization")} rows={2} maxLength={2000} placeholder="Optional" />
              </Field>
            </div>

            {/* Categories: only kind "category" can be stored on a record */}
            <div className="sm:col-span-2">
              <p className="mb-1 text-sm font-medium text-ink">Categories</p>
              {categories.length === 0 ? (
                <p className="text-xs text-ink-muted">No categories yet. Add them with <code>npm run seed:categories</code>.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => {
                    const active = form.categories.includes(c.slug);
                    return (
                      <label
                        key={c.slug}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${
                          active ? "border-brand-text bg-brand-soft text-brand-text" : "border-line text-ink hover:bg-brand-soft"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleInList("categories", c.slug)}
                          className="accent-brand"
                        />
                        {c.name}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 2: Details */}
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Details</h2>
          <div className="space-y-4">

            <fieldset>
              <legend className="mb-1 text-sm font-medium text-ink">Degree levels</legend>
              <div className="flex flex-wrap gap-2">
                {degreeOptions.map((o) => {
                  const active = form.degreeLevels.includes(o.value);
                  return (
                    <label
                      key={o.value}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${
                        active ? "border-brand-text bg-brand-soft text-brand-text" : "border-line text-ink hover:bg-brand-soft"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleInList("degreeLevels", o.value)}
                        className="accent-brand"
                      />
                      {o.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <Field id="fundingType" label="Funding">
              <select {...bind("fundingType")}>
                {fundingOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>

            <Field id="description" label="Description" required error={errors.description}
              hint={`A short summary students can scan quickly. ${form.description.length}/3000`}>
              <textarea {...bind("description")} rows={4} maxLength={3000} placeholder="What is it, and who is it for?" />
            </Field>

            <Field id="eligibility" label="Eligibility requirements"
              hint={`Copy the official requirements. ${form.eligibility.length}/3000`}>
              <textarea {...bind("eligibility")} rows={4} maxLength={3000} placeholder="Optional" />
            </Field>

            <Field id="academicRequirements" label="Academic requirements">
              <textarea {...bind("academicRequirements")} rows={3} maxLength={2000} placeholder="Optional" />
            </Field>

            <Field id="englishRequirements" label="English language requirements">
              <textarea {...bind("englishRequirements")} rows={2} maxLength={1000} placeholder="Optional" />
            </Field>

            {/* Phase 1: the numbers students are matched on. Leave any of them empty if not stated. */}
            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="ieltsMin" label="Minimum IELTS" hint="Leave empty if not stated.">
                <input {...bind("ieltsMin")} type="number" min={0} max={9} step={0.5} placeholder="e.g. 6.5" className={inputClass(false)} />
              </Field>
              <Field id="toeflMin" label="Minimum TOEFL iBT" hint="0–120">
                <input {...bind("toeflMin")} type="number" min={0} max={120} step={1} placeholder="e.g. 88" className={inputClass(false)} />
              </Field>
              <Field id="duolingoMin" label="Minimum Duolingo" hint="10–160">
                <input {...bind("duolingoMin")} type="number" min={10} max={160} step={1} placeholder="e.g. 115" className={inputClass(false)} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="cgpaMin" label="Minimum CGPA" hint="Leave empty if not stated.">
                <input {...bind("cgpaMin")} type="number" min={0} max={Number(form.cgpaScale)} step={0.01} placeholder="e.g. 3.0" className={inputClass(false)} />
              </Field>
              <Field id="cgpaScale" label="CGPA scale">
                <select {...bind("cgpaScale")}>
                  {["4", "5", "10", "100"].map((v) => <option key={v} value={v}>{v === "100" ? "Percent (100)" : `Out of ${v}`}</option>)}
                </select>
              </Field>
            </div>

            <Field id="subjectsText" label="Subjects" hint="One per line.">
              <textarea {...bind("subjectsText")} rows={3} placeholder={"Computer Science\nPublic Health"} />
            </Field>

            <Field id="fundingDetails" label="Funding details">
              <textarea {...bind("fundingDetails")} rows={3} maxLength={2000} placeholder="What the funding covers." />
            </Field>

            <Field id="tuitionInfo" label="Tuition and costs">
              <textarea {...bind("tuitionInfo")} rows={2} maxLength={1000} placeholder="Optional" />
            </Field>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="tuitionPerYear" label="Tuition per year" hint="0 = no tuition">
                <input {...bind("tuitionPerYear")} type="number" min={0} step={1} placeholder="e.g. 0" className={inputClass(false)} />
              </Field>
              <Field id="livingCostPerYear" label="Living cost per year" hint="Official estimate">
                <input {...bind("livingCostPerYear")} type="number" min={0} step={1} placeholder="e.g. 11904" className={inputClass(false)} />
              </Field>
              <Field id="costCurrency" label="Currency" hint="3 letters, e.g. EUR">
                <input {...bind("costCurrency")} maxLength={3} placeholder="EUR" className={`${inputClass(false)} uppercase`} />
              </Field>
            </div>
          </div>
        </section>

        {/* SECTION 3: Documents & process */}
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Documents &amp; process</h2>
          <div className="space-y-4">
            <Field id="requiredDocsText" label="Required documents" hint="One per line.">
              <textarea {...bind("requiredDocsText")} rows={4} placeholder={"Passport\nTranscripts\nTwo references"} />
            </Field>
            <Field id="applicationProcess" label="How to apply">
              <textarea {...bind("applicationProcess")} rows={4} maxLength={3000} placeholder="Step-by-step application process." />
            </Field>
          </div>
        </section>

        {/* SECTION 4: Deadline and dates */}
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Deadline and key dates</h2>
          <div className="space-y-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.rollingDeadline}
                onChange={(e) => setForm((f) => ({ ...f, rollingDeadline: e.target.checked }))}
                className="accent-brand"
              />
              No fixed deadline (applications are accepted all year)
            </label>
            <Field id="deadline" label="Application deadline" hint="Leave empty if there is no fixed deadline. Enter the date and time exactly as the provider writes them; students see it in Bangladesh time.">
              <div className="flex flex-wrap items-center gap-3">
                <input {...bind("deadline")} type="date" className={`${inputClass(false)} sm:w-56`} />
                <label htmlFor="deadlineTime" className="sr-only">Deadline time</label>
                <input {...bind("deadlineTime")} type="time" disabled={!form.deadline} className={`${inputClass(false)} sm:w-32`} />
                <label htmlFor="deadlineTimeZone" className="sr-only">Deadline time zone</label>
                <select {...bind("deadlineTimeZone")} disabled={!form.deadline} className={`${inputClass(false)} sm:w-64`}>
                  <option value="">Country's usual time zone</option>
                  {allTimeZones().map((zone) => <option key={zone} value={zone}>{zone.replace(/_/g, " ")}</option>)}
                </select>
                {form.deadline && (
                  <button type="button" onClick={() => setForm((f) => ({ ...f, deadline: "" }))}
                    className="text-sm font-medium text-brand-text hover:underline">
                    Clear date
                  </button>
                )}
              </div>
            </Field>

            <div>
              <p className="mb-1 text-sm font-medium text-ink">Important dates</p>
              <RowList
                rows={form.importantDates}
                onChange={(rows) => setForm((f) => ({ ...f, importantDates: rows }))}
                valueKey="date"
                valueType="date"
                valuePlaceholder=""
                labelPlaceholder="e.g. Applications opened"
                addLabel="Add date"
              />
            </div>
          </div>
        </section>

        {/* SECTION 5: Official source */}
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Official source</h2>
          <div className="space-y-4">
            <Field id="officialLink" label="Official link" required error={errors.officialLink}
              hint="Link to the official page, not a third-party site.">
              <input {...bind("officialLink")} type="url" placeholder="https://" />
              {isWebLink(form.officialLink) && (
                <a href={form.officialLink.trim()} target="_blank" rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand-text hover:underline">
                  Open link to check it <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </Field>

            <div>
              <p className="mb-1 text-sm font-medium text-ink">Source links</p>
              <RowList
                rows={form.sourceLinks}
                onChange={(rows) => setForm((f) => ({ ...f, sourceLinks: rows }))}
                valueKey="url"
                valueType="url"
                valuePlaceholder="https://"
                labelPlaceholder="Label (optional)"
                addLabel="Add source link"
              />
            </div>

            <div>
              <p className="mb-1 text-sm font-medium text-ink">Cover image</p>
              {/* The same picker used by every admin form: one upload system, live preview,
                  drag & drop, replace and remove. */}
              <ImagePicker
                label=""
                value={form.image}
                onChange={(image) => setForm((f) => ({ ...f, image }))}
                hint="Recommended 1200×675 (16:9), under 5 MB. Leave empty to use the original category illustration."
              />
            </div>
          </div>
        </section>

        {/* SECTION 6: Bangladesh eligibility & verification */}
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Bangladesh eligibility &amp; verification</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="bdStatus" label="Bangladesh applicants">
              <select {...bind("bdStatus")}>
                <option value="needs-verification">Needs verification</option>
                <option value="confirmed">Confirmed (open to Bangladeshi applicants)</option>
                <option value="not-eligible">Not eligible</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field id="bdNote" label="Note" hint="Explain the decision, with the date you checked.">
                <textarea {...bind("bdNote")} rows={2} maxLength={500} placeholder="Optional" />
              </Field>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-ink sm:col-span-2">
              <input
                type="checkbox"
                checked={form.verified}
                onChange={(e) => setForm((f) => ({ ...f, verified: e.target.checked }))}
                className="accent-brand"
              />
              Mark as verified (today's date is recorded on save)
            </label>
          </div>
        </section>

        {/* SECTION 7: Visibility */}
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Visibility</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { value: "draft", title: "Draft", text: "Only admins can see it." },
              { value: "published", title: "Published", text: "Visible to all students." },
              { value: "archived", title: "Archived", text: "Hidden, kept as a record." },
            ].map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={form.status === o.value}
                onClick={() => setForm((f) => ({ ...f, status: o.value }))}
                className={`rounded-lg border p-3 text-left transition ${
                  form.status === o.value ? "border-brand-text bg-brand-soft" : "border-line hover:bg-brand-soft"
                }`}
              >
                <span className="block text-sm font-semibold text-ink">{o.title}</span>
                <span className="block text-xs text-ink-muted">{o.text}</span>
              </button>
            ))}
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.pinned}
              onChange={(e) => setForm((fm) => ({ ...fm, pinned: e.target.checked }))}
              className="accent-brand"
            />
            Pin to the top (always shown first on the Opportunities page)
          </label>
        </section>

        {/* Action bar */}
        <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-2 border-t border-line bg-page px-4 py-3 sm:mx-0">
          <Link to="/admin/opportunities"
            className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-brand-soft">
            Cancel
          </Link>
          <button type="submit" disabled={saving}
            className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
            {saving ? "Saving..." : isEdit ? "Save changes" : form.status === "published" ? "Save and publish" : "Save draft"}
          </button>
        </div>
      </form>
    </div>
  );
}