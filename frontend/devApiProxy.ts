export function isPublicApiRequest(url: string): boolean {
  const path = url.split("?")[0];
  if (!path.startsWith("/api/") || /[%\\;]/.test(path)) return false;
  const normalized = new URL(path, "http://localhost").pathname;
  return /^\/api\/(auth|builds|build-recommendations|saved-builds|collection|comments|racers|machines|machine-parts|gadgets|maps|game-versions|stats|news|community)(\/|$)/.test(normalized);
}

export const publicApiProxy = {
  "/api": {
    target: "http://127.0.0.1:8080",
    bypass: (request: { url?: string }) => isPublicApiRequest(request.url ?? "") ? undefined : false as const,
  },
};
