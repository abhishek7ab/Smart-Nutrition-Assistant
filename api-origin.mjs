export function resolveApiOrigin(configured, development) {
  const value = configured?.trim();
  if (!value) return development ? "http://127.0.0.1:8000" : null;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && !(development && url.protocol === "http:")) return null;
    if (url.username || url.password || url.search || url.hash) return null;
    return url.href.replace(/\/+$/, "");
  } catch {
    return null;
  }
}
