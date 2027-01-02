import { api, ready } from "./api.js";
import { files } from "./assets.js";

export default {
  async fetch(req, env) {
    const { pathname, origin } = new URL(req.url);
    if (pathname.startsWith("/api/") || pathname.startsWith("/auth/"))
      return api(req, env);
    // Keep the original sign-in link working after a trial graduates.
    const file =
      pathname === "/telegram"
        ? (files["/telegram"] ?? files["/index.html"])
        : files[pathname === "/" ? "/index.html" : pathname];
    if (!file || !["GET", "HEAD"].includes(req.method))
      return new Response("Not found", { status: 404 });
    const [type, raw] = file;
    const trial = Boolean(files["/telegram"]);
    const enabled =
      ready(env) &&
      env.APP_ORIGIN === origin &&
      (!trial || pathname === "/telegram");
    let body =
      type === "image/png"
        ? Uint8Array.from(atob(raw), (c) => c.charCodeAt(0))
        : raw;
    if (type === "text/html" && enabled)
      body = body.replace(
        "<head>",
        '<head><meta name="rhythm-sync" content="telegram">',
      );
    return new Response(req.method === "HEAD" ? null : body, {
      headers: {
        "Content-Type": type + (type === "image/png" ? "" : "; charset=utf-8"),
        "Cache-Control": "no-cache",
        ...(trial && pathname === "/telegram"
          ? { "X-Robots-Tag": "noindex, nofollow" }
          : {}),
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin",
        "Content-Security-Policy":
          "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; connect-src 'self'; img-src 'self' data:; font-src 'self' data:",
      },
    });
  },
};
