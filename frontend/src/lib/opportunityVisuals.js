import { GraduationCap, Landmark, Globe, Microscope, Repeat, Laptop, Presentation } from "lucide-react";

// How each kind of opportunity looks when it has no photo of its own:
//  icon  the symbol shown on the admin thumbnail
//  tint  the background colour (brand palette only, so it works in light and dark mode)
// The public cover itself is drawn by OpportunityScene + CategoryMotif, so no
// image files are required and a missing photo can never produce a broken image.
export const typeVisuals = {
  scholarship: { icon: GraduationCap, tint: "bg-brand-soft" },
  university: { icon: Landmark, tint: "bg-warm/30" },
  destination: { icon: Globe, tint: "bg-lavender/20" },
  fellowship: { icon: Microscope, tint: "bg-brand-soft" },
  exchange: { icon: Repeat, tint: "bg-lavender/20" },
  course: { icon: Laptop, tint: "bg-warm/30" },
  event: { icon: Presentation, tint: "bg-brand-soft" },
};
