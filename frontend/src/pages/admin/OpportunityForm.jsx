import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { api } from "../../lib/api";
import { typeOptions, degreeOptions, fundingOptions } from "../../lib/opportunityOptions";

// What a brand-new form starts with
const emptyForm = {
  title: "", type: "scholarship", organization: "", country: "",
  degreeLevels: [], fundingType: "not-applicable",
  description: "", eligibility: "", deadline: "", officialLink: "", status: "draft",
};

// Input style. A red border appears when the field has an error.
const inputClass = (hasError) =>
  `w-full rounded-lg border ${hasError ? "border-danger-text" : "border-line"} bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40`;

// Same rule as the backend: a full web link
const isWebLink = (value) => /^https?:\/\/\S+$/i.test(value.trim());

// Friendly checks before we contact the server (the backend checks again).
// Returns an object like { title: "message", country: "message" } - empty if all is fine.
function validate(form) {
  const errors = {};
  if (form.title.trim().length < 3) errors.title = "Title must be at least 3 characters";
  if (form.country.trim().length < 2) errors.country = "Country is required";
  if (form.description.trim().length < 20) errors.description = "Description must be at least 20 characters";
  if (!isWebLink(form.officialLink)) errors.officialLink = "Enter the full official link, starting with http:// or https://";
  return errors;
}

// A label + the input + a hint or an error message, so we don't repeat this layout for every field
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

export default function OpportunityForm() {
  const { id } = useParams();     // the id from the URL. It exists only on the edit page.
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});         // field errors
  const [serverError, setServerError] = useState(""); // error from the backend
  const [loadingItem, setLoadingItem] = useState(isEdit); // true while loading an entry to edit
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);

  // EDIT MODE: load the entry and fill the form with it
  useEffect(() => {
    if (!isEdit) return;
    let ignore = false;

    async function loadItem() {
      try {
        const { opportunity: o } = await api(`/admin/opportunities/${id}`);
        if (ignore) return;
        setForm({
          title: o.title,
          type: o.type,
          organization: o.organization || "",
          country: o.country,
          degreeLevels: o.degreeLevels || [],
          fundingType: o.fundingType,
          description: o.description,
          eligibility: o.eligibility || "",
          // The date input wants "2027-03-31", so we cut the time part off
          deadline: o.deadline ? o.deadline.slice(0, 10) : "",
          officialLink: o.officialLink,
          status: o.status,
        });
      } catch (err) {
        if (!ignore) setLoadError(err.message);
      }
      if (!ignore) setLoadingItem(false);
    }

    loadItem();
    return () => { ignore = true; };
  }, [id, isEdit]);

  // Runs on every keystroke in any text input or dropdown.
  // It also clears that field's error as soon as the admin starts fixing it.
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
  };

  // Ticking / unticking a degree level adds or removes it from the list
  const toggleDegree = (value) => {
    setForm((f) => ({
      ...f,
      degreeLevels: f.degreeLevels.includes(value)
        ? f.degreeLevels.filter((d) => d !== value)
        : [...f.degreeLevels, value],
    }));
  };

  // Everything an input needs, in one object. {...bind("title")} spreads it onto the input.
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
      // Move the cursor to the first field with a problem
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }

    setSaving(true);
    try {
      await api(isEdit ? `/admin/opportunities/${id}` : "/admin/opportunities", {
        method: isEdit ? "PUT" : "POST",
        body: form,
      });
      // Go back to the list and show a success message there
      navigate("/admin/opportunities", {
        state: { notice: `"${form.title.trim()}" was ${isEdit ? "updated" : "added"}.` },
      });
    } catch (err) {
      setServerError(err.message);
      setSaving(false);
    }
  };

  // TEMPORARY return. We replace this with the real design in Step 39
    // While loading an entry to edit: grey placeholder blocks
  if (loadingItem) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-line" />
        ))}
      </div>
    );
  }

  // The entry could not be loaded (wrong id, or the server is down)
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

      {/* noValidate: we show our own friendly messages instead of the browser's pop-ups */}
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

            <div className="sm:col-span-2">
              <Field id="organization" label="Organization" hint="The university or the scholarship provider.">
                <input {...bind("organization")} maxLength={150} placeholder="Optional" />
              </Field>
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
                {degreeOptions.map((o) => (
                  <label
                    key={o.value}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm text-ink transition has-checked:border-brand-text has-checked:bg-brand-soft"
                  >
                    <input
                      type="checkbox"
                      checked={form.degreeLevels.includes(o.value)}
                      onChange={() => toggleDegree(o.value)}
                      className="accent-brand"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <Field id="fundingType" label="Funding">
              <select {...bind("fundingType")}>
                {fundingOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>

            <Field id="description" label="Description" required error={errors.description}
              hint={`A short summary students can scan quickly. ${form.description.length}/2000`}>
              <textarea {...bind("description")} rows={4} maxLength={2000} placeholder="What is it, and who is it for?" />
            </Field>

            <Field id="eligibility" label="Eligibility requirements"
              hint={`Copy the official requirements. ${form.eligibility.length}/3000`}>
              <textarea {...bind("eligibility")} rows={4} maxLength={3000} placeholder="Optional" />
            </Field>
          </div>
        </section>

        {/* SECTION 3: Deadline and source */}
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Deadline and official source</h2>
          <div className="space-y-4">

            <Field id="deadline" label="Application deadline" hint="Leave empty if there is no fixed deadline.">
              <div className="flex items-center gap-3">
                <input {...bind("deadline")} type="date" className={`${inputClass(false)} sm:w-56`} />
                {form.deadline && (
                  <button type="button" onClick={() => setForm((f) => ({ ...f, deadline: "" }))}
                    className="text-sm font-medium text-brand-text hover:underline">
                    Clear date
                  </button>
                )}
              </div>
            </Field>

            <Field id="officialLink" label="Official link" required error={errors.officialLink}
              hint="Link to the official page, not a third-party site.">
              <input {...bind("officialLink")} type="url" placeholder="https://" />
              {/* When the link looks valid, let the admin open it to double-check */}
              {isWebLink(form.officialLink) && (
                <a href={form.officialLink.trim()} target="_blank" rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand-text hover:underline">
                  Open link to check it <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </Field>
          </div>
        </section>

        {/* SECTION 4: Visibility */}
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Visibility</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { value: "draft", title: "Draft", text: "Only admins can see it." },
              { value: "published", title: "Published", text: "Visible to all students." },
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
        </section>

        {/* Action bar: stays at the bottom of the screen so Save is always reachable */}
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