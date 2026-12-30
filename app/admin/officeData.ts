import { QueryClient } from "@tanstack/query-core";

const cache = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, gcTime: 30_000, retry: false } },
});
// A read started before a save must never repopulate the next view.
let revision = 0;
export function officeRevision(){return revision}
const shared = new Set([
  "/api/admin/submissions?view=home","/api/admin/submissions?view=inbox","/api/admin/submissions?view=stories",
  "/api/admin/member-applications","/api/admin/home-counts","/api/admin/member-applications?count=1",
  "/api/admin/submissions", "/api/admin/counseling-status",
  "/api/admin/operations", "/api/admin/clients",
  "/api/admin/clients?view=schedule", "/api/admin/assessment-hub",
]);

export function clearOfficeData() {
  cache.clear();
}

export async function officeFetch(url: string, init: RequestInit = {}) {
  const write = init.method && init.method !== "GET";
  if (write || !/^\/api\/admin\/(?:assessments\?kind=records&|assessment-hub\?detail=1&)clientId=[a-f0-9-]{36}$/.test(url)&&!shared.has(url)&&!/^\/api\/admin\/(?:clients\?client|assessment-hub\?clientId)=[a-f0-9-]{36}$/.test(url)) {
    const response = await fetch(url, init);
    if (response.status === 401) clearOfficeData();
    if (write && response.ok) {
      revision++;
      notifyTabs("changed");
    }
    return response;
  }

  // Share the in-flight request. Each consumer reads its own response body.
  const response = await cache.fetchQuery({
    staleTime:url.includes("?count=")?0:url.includes("member-applications")||url.endsWith("home-counts")?2000:15000,
    queryKey: [url, revision],
    queryFn: async ({ signal }) => {
      const result = await fetch(url, { cache: "no-store", signal });
      if (!result.ok) throw result;
      return result;
    },
  }).catch(error => {
    if (error instanceof Response) return error;
    throw error;
  });
  if (response.status === 401) clearOfficeData();
  return response.clone();
}

export function notifyTabs(event: "changed" | "logout") {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("aude-office");
  channel.postMessage(event);
  channel.close();
}

export function watchOfficeSession() {
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("aude-office") : null;
  if (channel) channel.onmessage = ({data}) => {
    if (data === "logout") {
      clearJournalDrafts();
      clearOfficeData();
      window.location.replace("/admin");
    } else if (data === "changed") revision++;
  };
  window.addEventListener("pagehide", clearOfficeData);
  return () => {
    window.removeEventListener("pagehide", clearOfficeData);
    channel?.close();
    clearOfficeData();
  };
}


export function clearJournalDrafts() {
  window.dispatchEvent(new Event("office-logout"));
  try {
    for (const k of Object.keys(sessionStorage)) {
      if (k.startsWith("aude:journal:")) sessionStorage.removeItem(k);
    }
  } catch { /* Storage may be blocked. */ }
}
