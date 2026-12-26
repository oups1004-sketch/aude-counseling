// Fixed server-side expiry; visiting the room never silently renews a session.
const hour = 60 * 60;
export function memberSessionPolicy(keep: boolean, preview: boolean, now = Date.now()) {
  const maxAge = keep && !preview ? 30 * 24 * hour : hour;
  return {
    until: new Date(now + maxAge * 1000).toISOString(),
    cookie: {
      httpOnly: true,
      sameSite: preview ? "strict" as const : "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge,
    },
  };
}
