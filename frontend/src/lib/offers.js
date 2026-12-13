// Offers (Admin -> Pricing -> Offers): the same sum the server does when it creates an order,
// so the price a student sees matches what they will pay. The SERVER is still the one that charges.

// The biggest running offer that covers this service, or null.
export function bestOffer(offers = [], serviceType) {
  return offers
    .filter((o) => o.services?.includes(serviceType))
    .reduce((best, o) => (!best || o.percentOff > best.percentOff ? o : best), null);
}

// The discount on `amount` (whole units, rounded up in the customer's favour; never the full price).
export function discountFor(amount, offer) {
  if (!offer || !(amount > 0)) return 0;
  return Math.min(amount - 1, Math.ceil((amount * offer.percentOff) / 100));
}

// Whole days left until `endsAt` (0 = ends today), counted from `now`.
export function daysLeft(endsAt, now = Date.now()) {
  return Math.max(0, Math.floor((new Date(endsAt).getTime() - now) / (24 * 60 * 60 * 1000)));
}
