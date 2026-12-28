/**
 * MyNear콕 — Global AI Watercolor Map Generator (Cloudflare Worker)
 *
 * Deploy:
 *   npm i -g wrangler
 *   wrangler login
 *   wrangler secret put GEMINI_API_KEY   (or OPENAI_API_KEY)
 *   wrangler deploy
 *
 * Security:
 * - API keys live ONLY in Cloudflare Worker secrets (never in frontend JS).
 * - CORS is locked to https://mynearkok.github.io (update for custom domain).
 * - Cache identical city/route requests in KV (MAP_CACHE) so repeat hits cost 0원.
 */

const ALLOWED_ORIGINS = new Set([
  "https://mynearkok.github.io",
  "http://localhost:8787",
]);

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : "https://mynearkok.github.io";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function buildWatercolorPrompt({ city, places, brief }) {
  const spotNames = (places || [])
    .slice(0, 10)
    .map((p, i) => `${i + 1}. ${p.name} (${p.cat || "spot"})`)
    .join(", ");
  const transport = brief && brief.transport ? brief.transport : "walking & public transit";
  const vibes = brief && Array.isArray(brief.vibes) && brief.vibes.length
    ? brief.vibes.join(", ")
    : "local food, scenic views, cozy streets";

  // Final map style standard: Shimonoseki detailed watercolor map —
  // recognizable building/place illustrations for every stop, colored pins and
  // speech bubbles, thick route arrows, bottom food/shops/check boxes.
  // Text, pins, bubbles, arrows and bottom boxes are overlaid by the app canvas
  // (accurate Korean, no AI text errors), so the AI draws only the detailed scene.
  return [
    `Detailed cute Japanese watercolor hand-drawn isometric tourist map of ${city}, like a richly illustrated travel-guide poster.`,
    `Style: warm cream parchment background (#fcf6ec), soft delicate ink outlines, pastel watercolor washes of sea, harbor, hills, cherry trees, cozy shopping streets, trains, ferries, buses, and local architecture.`,
    `Draw a recognizable building or place illustration for EACH of these stops, spread across the map in route order: ${spotNames || city}. Shops with striped awnings, restaurants, hotels, stations, ferry terminals, shrines, towers, markets and parks must each look like themselves, not generic houses.`,
    `Travel vibe: ${vibes}. Transport: ${transport}. Show winding roads and a clear main route corridor connecting the stops, with a bus stop / station / harbor where relevant.`,
    `Composition: bird's-eye illustrated map with generous open sky/sea/park space around each landmark so clean colored pins, Korean speech-bubble labels and thick route arrows can be overlaid accurately on top. Keep the bottom strip calmer for info boxes.`,
    `CRITICAL: Do NOT render any text, letters, numbers, words, watermarks, signs with writing, or labels inside the illustration itself.`,
    `Aspect ratio 3:2 landscape, charming storybook travel-guide quality, highly detailed.`,
  ].join(" ");
}

async function generateWithOpenAI(prompt, apiKey) {
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-image-1",
      prompt,
      size: "1536x1024",
      quality: "medium",
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}`);
  const data = await res.json();
  const b64 = data && data.data && data.data[0] && data.data[0].b64_json;
  if (!b64) throw new Error("No image returned from OpenAI");
  return `data:image/png;base64,${b64}`;
}

async function generateWithGemini(prompt, apiKey) {
  const models = ["gemini-2.5-flash-image", "gemini-3.1-flash-image"];
  let lastErr = "No Gemini image model succeeded";
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
      }),
    });
    if (!res.ok) {
      lastErr = `Gemini (${model}) error ${res.status}`;
      if (res.status === 404 || res.status === 429) continue;
      throw new Error(lastErr);
    }
    const data = await res.json();
    const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
    const imgPart = parts.find(p => p.inlineData && p.inlineData.data);
    if (imgPart) {
      const mime = imgPart.inlineData.mimeType || "image/png";
      return `data:${mime};base64,${imgPart.inlineData.data}`;
    }
    lastErr = `No image returned from ${model}`;
  }
  throw new Error(lastErr);
}

async function hashKey(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return new Response(JSON.stringify({ ok: true, service: "mynearkok-map-gen" }), {
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    if (url.pathname !== "/api/generate-map" || request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    try {
      const body = await request.json();
      const city = String(body.city || "").trim().slice(0, 60);
      const places = (Array.isArray(body.places) ? body.places.slice(0, 12) : [])
        .map(p => ({
          name: String((p && p.name) || "").trim().slice(0, 80),
          cat: String((p && p.cat) || "spot").trim().slice(0, 30),
        }))
        .filter(p => p.name);
      const rawBrief = (body.brief && typeof body.brief === "object") ? body.brief : {};
      const brief = {
        transport: String(rawBrief.transport || "").trim().slice(0, 60),
        vibes: (Array.isArray(rawBrief.vibes) ? rawBrief.vibes.slice(0, 6) : [])
          .map(v => String(v || "").trim().slice(0, 40)).filter(Boolean),
      };
      if (!city) {
        return new Response(JSON.stringify({ error: "city is required" }), {
          status: 400,
          headers: { ...headers, "Content-Type": "application/json" },
        });
      }

      const cacheId = "map_" + (await hashKey(JSON.stringify({ city: city.toLowerCase(), names: places.map(p => p.name) })));
      if (env.MAP_CACHE) {
        const hit = await env.MAP_CACHE.get(cacheId);
        if (hit) {
          return new Response(JSON.stringify({ imageUrl: hit, cached: true }), {
            headers: { ...headers, "Content-Type": "application/json" },
          });
        }
      }

      const prompt = buildWatercolorPrompt({ city, places, brief });
      let imageUrl = null;
      if (env.GEMINI_API_KEY) {
        imageUrl = await generateWithGemini(prompt, env.GEMINI_API_KEY);
      } else if (env.OPENAI_API_KEY) {
        imageUrl = await generateWithOpenAI(prompt, env.OPENAI_API_KEY);
      } else {
        return new Response(JSON.stringify({ error: "No AI image API key configured on Worker" }), {
          status: 503,
          headers: { ...headers, "Content-Type": "application/json" },
        });
      }

      if (env.MAP_CACHE) {
        await env.MAP_CACHE.put(cacheId, imageUrl, { expirationTtl: 60 * 60 * 24 * 30 });
      }

      return new Response(JSON.stringify({ imageUrl, cached: false }), {
        headers: { ...headers, "Content-Type": "application/json" },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err && err.message || err) }), {
        status: 500,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
  },
};
