import { servicePhoto } from "../../lib/placePhotos";

// The photo at the top of a service card (homepage, /services): a real photo of the service
// (a hospital, an airport, a workplace...), softly tinted with the service's own colour so the six
// cards still read as one family. Without a photo, the colour alone is shown.
// kind: study | medical | travel | jobs | academic | relocation; banner: the colour classes.
export default function ServiceCover({ kind, banner, className = "h-40", children }) {
  const photo = servicePhoto(kind);
  return (
    <div className={`relative overflow-hidden bg-linear-to-br ${banner} ${className}`}>
      {photo && (
        // Decorative: the service name is written on the card
        <img src={photo.src} alt="" width={1200} height={675} loading="lazy" decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 motion-reduce:transform-none"
          onError={(e) => { e.currentTarget.style.display = "none"; }} />
      )}
      <div aria-hidden="true" className={`absolute inset-0 bg-linear-to-br ${banner} opacity-40`} />
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/50 via-black/5 to-transparent" />
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
}
