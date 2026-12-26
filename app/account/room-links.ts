// Only known member screens and document pages may be used as login return targets.
const returnViews = new Set(["home","schedule","chat","profile","requests","papers","payments","apply"]);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function roomIntent(value: unknown): string {
  return value === "assessment" || value === "counseling" ? value : "";
}
export function roomReturnView(value: unknown, apply?: unknown): string {
  return typeof value === "string" && returnViews.has(value) &&
    (value !== "apply" || !!roomIntent(apply)) ? value : "";
}
export function documentReturn(id: unknown, member: unknown, app?: unknown): string {
  if (typeof id !== "string" || typeof member !== "string" || !uuid.test(id) || !uuid.test(member)) return "";
  if (app !== undefined && app !== null && app !== "1") return "";
  const query = new URLSearchParams({id, member});
  if (app === "1") query.set("app","1");
  return "/forms?" + query;
}
export function roomReturnDocument(value: unknown): string {
  if (typeof value !== "string" || value.length > 300 || !value.startsWith("/forms?") || value.includes("#")) return "";
  const q = new URLSearchParams(value.slice("/forms?".length));
  if (Array.from(q.keys()).some(k => !["id","member","app"].includes(k) || q.getAll(k).length !== 1)) return "";
  return documentReturn(q.get("id"), q.get("member"), q.get("app"));
}
export function roomReturnQuery(view: unknown, apply: unknown, document?: unknown): string {
  const q = new URLSearchParams();
  const intent = roomIntent(apply), screen = roomReturnView(view,intent), target = roomReturnDocument(document);
  if (intent) q.set("apply",intent);
  if (screen) q.set("view",screen);
  if (target) q.set("return",target);
  return q.toString();
}
