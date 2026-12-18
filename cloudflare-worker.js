/**
 * MI-AS Wealth - Cloudflare Worker Market Proxy
 *
 * Deploy Steps (Free, No CLI Needed):
 * 1. Go to https://dash.cloudflare.com -> Workers & Pages -> Create -> Create Worker
 * 2. Name it (e.g. "wealth-proxy"), click Deploy, then click "Edit code"
 * 3. Paste this entire file into worker.js and click "Deploy"
 * 4. Copy your Worker URL (e.g. https://wealth-proxy.your-name.workers.dev)
 *    and paste it into `marketProxyUrl` in appsettings.js & appsettings.json
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    // Health check
    if (pathname === "/" || pathname === "") {
      return jsonResponse({ status: "MI-AS Wealth Market Proxy Running" });
    }

    // Mutual Fund Latest NAV Proxy: /api/mf/:code
    if (pathname.startsWith("/api/mf/")) {
      const code = pathname.replace("/api/mf/", "").replace(/[^0-9]/g, "");
      if (!code) return jsonResponse({ error: "Invalid scheme code" }, 400);

      try {
        const res = await fetch(`https://api.mfapi.in/mf/${code}/latest`, {
          headers: { "User-Agent": "MI-AS-Wealth-Proxy/1.0" },
        });
        const data = await res.json();
        return jsonResponse(data, res.status);
      } catch (err) {
        return jsonResponse({ error: err.message }, 502);
      }
    }

    // Equity Stock Price Proxy: /api/stock/:symbol
    if (pathname.startsWith("/api/stock/")) {
      const rawSym = decodeURIComponent(pathname.replace("/api/stock/", ""))
        .trim()
        .toUpperCase();
      if (!rawSym) return jsonResponse({ error: "Invalid stock symbol" }, 400);

      const candidates = rawSym.includes(".")
        ? [rawSym]
        : [`${rawSym}.NS`, `${rawSym}.BO`, rawSym];
      const hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];

      for (const sym of candidates) {
        for (const host of hosts) {
          try {
            const res = await fetch(
              `https://${host}/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=5d`,
              { headers: { "User-Agent": "Mozilla/5.0" } }
            );
            if (!res.ok) continue;
            const parsed = await res.json();
            const result = parsed?.chart?.result?.[0];
            const meta = result?.meta;
            const closes = result?.indicators?.quote?.[0]?.close || [];
            const validCloses = closes.filter(
              (c) => typeof c === "number" && !isNaN(c)
            );
            const prevDayClose =
              validCloses.length >= 2
                ? validCloses[validCloses.length - 2]
                : validCloses[0] || null;
            const lastPrice =
              meta?.regularMarketPrice ||
              validCloses[validCloses.length - 1] ||
              null;

            if (lastPrice) {
              return jsonResponse({
                symbol: sym,
                price: Number(lastPrice.toFixed(2)),
                previousClose: prevDayClose
                  ? Number(prevDayClose.toFixed(2))
                  : Number(lastPrice.toFixed(2)),
              });
            }
          } catch (e) {
            // Try next host/candidate
          }
        }
      }
      return jsonResponse({ error: `Symbol ${rawSym} not found` }, 404);
    }

    return jsonResponse({ error: "Not Found" }, 404);
  },
};
