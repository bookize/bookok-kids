import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// Rate limiting in-memory bucket (10분 윈도우)
const RATE_WINDOW_MS = 10 * 60 * 1000;
const localBuckets = new Map<string, number[]>();

function checkRateLimit(key: string, limit: number): boolean {
  const now = Date.now();
  const recent = (localBuckets.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= limit) return true;
  recent.push(now);
  localBuckets.set(key, recent);
  if (localBuckets.size > 2000) {
    for (const [k, v] of localBuckets) {
      if (v.every((t) => now - t >= RATE_WINDOW_MS)) localBuckets.delete(k);
    }
  }
  return false;
}

serve(async (req) => {
  // CORS Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || "anonymous";
    if (checkRateLimit(`ip:${clientIp}`, 60)) {
      return new Response(
        JSON.stringify({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    let apiType = "";
    let isbn = "";
    let libCodesStr = "";
    let region = "";
    let dtl_region = "";

    // 1. Try to read from POST JSON body first
    if (req.method === "POST") {
      try {
        const body = await req.clone().json();
        apiType = body.apiType || "";
        isbn = body.isbn || "";
        libCodesStr = body.libCodes || "";
        region = body.region || "";
        dtl_region = body.dtl_region || "";
      } catch {
        // Ignore
      }
    }

    // 2. Fallback to URL search parameters
    const urlObj = new URL(req.url);
    apiType = apiType || urlObj.searchParams.get("apiType") || "";
    isbn = isbn || urlObj.searchParams.get("isbn") || "";
    libCodesStr = libCodesStr || urlObj.searchParams.get("libCodes") || "";
    region = region || urlObj.searchParams.get("region") || "";
    dtl_region = dtl_region || urlObj.searchParams.get("dtl_region") || "";

    const API_KEY = Deno.env.get("DATA4LIBRARY_API_KEY") || Deno.env.get("data4library_api_key") || "";
    if (!API_KEY) {
      return new Response(
        JSON.stringify({ error: "DATA4LIBRARY_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Helper for fast fetching with timeout
    const fetchWithTimeout = async (url: string, timeoutMs: number = 3500) => {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(id);
        return res;
      } catch {
        clearTimeout(id);
        return null;
      }
    };

    if (apiType === "book-status" || isbn) {
      if (!isbn) {
        return new Response(
          JSON.stringify({ error: "isbn parameter is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!libCodesStr) {
        return new Response(
          JSON.stringify({ results: [] }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const libCodes = libCodesStr.split(",").map((code) => code.trim()).filter(Boolean).slice(0, 20);

      const fetchPromises = libCodes.map(async (libCode) => {
        try {
          const existUrl = `https://data4library.kr/api/bookExist?authKey=${API_KEY}&libCode=${libCode}&isbn13=${isbn}&format=json`;
          const existRes = await fetchWithTimeout(existUrl, 4000);
          if (!existRes || !existRes.ok) {
            return {
              libCode,
              hasBook: "N",
              loanAvailable: "N",
            };
          }
          const existData = await existRes.json();
          const result = existData.response?.result || {};

          return {
            libCode,
            hasBook: result.hasBook || "N",
            loanAvailable: result.loanAvailable || "N",
          };
        } catch {
          return {
            libCode,
            hasBook: "N",
            loanAvailable: "N",
            error: "fetch_failed",
          };
        }
      });

      const results = await Promise.all(fetchPromises);
      return new Response(
        JSON.stringify({ results }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } else {
      let fetchUrl = `https://data4library.kr/api/libSrch?authKey=${API_KEY}&format=json&pageSize=150`;
      if (region) fetchUrl += `&region=${region}`;
      if (dtl_region) fetchUrl += `&dtl_region=${dtl_region}`;

      const response = await fetch(fetchUrl);
      if (!response.ok) {
        throw new Error(`Data4Library API failed with status ${response.status}`);
      }

      const data = await response.json();

      const libsData = (data.response?.libs || []) as Record<string, any>[];
      const libraries = libsData.map((item) => {
        const lib = (item.doc || item.lib || {}) as Record<string, any>;
        return {
          libCode: String(lib.libCode || ""),
          libName: String(lib.libName || ""),
          address: String(lib.address || ""),
        };
      }).filter((lib) => lib.libCode && lib.libName);

      return new Response(
        JSON.stringify({ libraries }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

  } catch (error: any) {
    console.error("Library function error:", error);
    return new Response(
      JSON.stringify({ error: "도서관 정보를 불러오는 중 일시적인 오류가 발생했습니다." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
