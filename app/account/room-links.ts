// Notification links are internal view identifiers, never arbitrary redirect URLs.
const returnViews = new Set(["home","schedule","chat","profile","requests","papers","payments"]);
export function roomReturnView(value: unknown): string {
  return typeof value === "string" && returnViews.has(value) ? value : "";
}
