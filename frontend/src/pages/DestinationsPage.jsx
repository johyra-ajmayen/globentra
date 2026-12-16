import Destinations from "../components/home/Destinations";

// /destinations: every country GLOBENTRA has something in, with search, sorting and the same
// one-tap kind filters as the homepage. Each country opens its own page (/destinations/<name>).
export default function DestinationsPage() {
  return <Destinations full />;
}
