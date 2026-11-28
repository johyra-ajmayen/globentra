import { useState } from "react";
import { assetUrl } from "../../lib/api";
import { uploadImageFile, validateImageFile } from "../../lib/uploadImage";

// A reusable image picker: drag & drop or browse, live preview, replace and remove.
// It uses the SHARED admin upload endpoint (via uploadImageFile) so there is only
// one upload system in the whole app. onChange receives the stored path ("" when removed).
export default function ImagePicker({ value, onChange, label = "Image", hint, aspect = "aspect-[16/9]" }) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const handleFile = (file) => {
    setError("");
    const problem = validateImageFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setUploading(true);
    setProgress(0);
    uploadImageFile(file, setProgress)
      .then((data) => onChange(data.image))
      .catch((err) => setError(err.message))
      .finally(() => setUploading(false));
  };

  return (
    <div>
      {label && <p className="mb-1 text-sm font-medium text-ink">{label}</p>}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        className="rounded-xl border-2 border-dashed border-line bg-page p-4 text-center"
      >
        {value ? (
          <div>
            <div className={`mx-auto w-full max-w-xs overflow-hidden rounded-lg border border-line bg-surface ${aspect}`}>
              <img
                src={assetUrl(value)}
                alt="Preview"
                className="h-full w-full object-cover"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <label className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-brand-soft">
                Replace
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                    e.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => { setError(""); onChange(""); }}
                className="rounded-lg border border-danger-text/40 px-3 py-1.5 text-sm font-medium text-danger-text transition hover:bg-danger-bg"
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <label className="block cursor-pointer">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = "";
              }}
            />
            <span className="text-sm font-medium text-ink">
              Drag &amp; drop an image, or <span className="text-brand-text">browse</span>
            </span>
            <span className="mt-1 block text-xs text-ink-muted">JPG, PNG or WebP, up to 5 MB</span>
          </label>
        )}
        {uploading && <p className="mt-2 text-xs text-ink-muted">Uploading… {progress}%</p>}
        {error && <p role="alert" className="mt-2 text-xs text-danger-text">{error}</p>}
      </div>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}