import { Image as ImageIcon } from "lucide-react";

// A photo with a soft placeholder behind it.
// If the file is missing or still loading, the placeholder shows instead of a broken image.
// className = size, shape and position of the frame. imgClassName = extra classes for the picture itself.
export default function Photo({
  src,
  alt,                       // use alt="" for purely decorative photos
  width,
  height,                    // real pixel size of the file: lets the browser reserve space (no page jump)
  priority = false,          // true only for the first big photo on the page
  className = "",
  imgClassName = "",
  placeholderClass = "bg-brand-soft",
  iconClass = "text-brand-text/40",
}) {
  // The frame must be "positioned" so the icon can be centered inside it.
  // If the caller already positions it (absolute / fixed / sticky), we must NOT add "relative" too.
  const selfPositioned = /\b(absolute|fixed|sticky)\b/.test(className);

  return (
    <div className={`${selfPositioned ? "" : "relative"} min-h-0 overflow-hidden ${placeholderClass} ${className}`}>
      <ImageIcon
        aria-hidden="true"
        size={36}
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${iconClass}`}
      />
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? "eager" : "lazy"}        // lazy = only load when it is near the screen
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className={`relative h-full w-full object-cover ${imgClassName}`}
        // If the file does not exist, hide the broken image so the placeholder shows
        onError={(e) => { e.currentTarget.style.display = "none"; }}
      />
    </div>
  );
}