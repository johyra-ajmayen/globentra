import { useState } from "react";
import { Loader2 } from "lucide-react";
import { downloadProtectedFile } from "../lib/downloadFile";

// A button that downloads a private file (one that needs the login token).
// Shows a spinner while downloading and a short error message if it fails.
export default function ProtectedDownload({ apiPath, fileName, className = "", children, ...rest }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleClick = async () => {
    setError("");
    setBusy(true);
    try {
      await downloadProtectedFile(apiPath, fileName);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" onClick={handleClick} disabled={busy} className={`${className} disabled:opacity-60`} {...rest}>
        {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null}
        {children}
      </button>
      {error && (
        <span role="alert" className="mt-1 text-xs text-danger-text">
          {error}
        </span>
      )}
    </span>
  );
}
