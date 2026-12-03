// Utilidades compartidas por las funciones de IA (los archivos que empiezan por _ no son rutas en Vercel).
import Anthropic from "@anthropic-ai/sdk";
import { timingSafeEqual } from "node:crypto";

export const MODEL = "claude-opus-5-5";
// Si el modelo rechazara una petición, la API la reintenta con otro modelo automáticamente.
export const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };

let client;
export const getClient = () => (client ||= new Anthropic()); // lee ANTHROPIC_API_KEY de Vercel

// Comprueba método, configuración y PIN. Devuelve true si la petición puede seguir.
export function guard(req, res) {
  if (req.method !== "POST") { res.status(405).json({ error: "Método no permitido" }); return false; }
  if (!process.env.ANTHROPIC_API_KEY || !process.env.APP_PIN) {
    res.status(503).json({ error: "La IA no está configurada en Vercel (faltan ANTHROPIC_API_KEY o APP_PIN)." }); return false;
  }
  const a = Buffer.from(String(req.headers["x-pin"] || "")), b = Buffer.from(process.env.APP_PIN);
  if (a.length !== b.length || !timingSafeEqual(a, b)) { res.status(401).json({ error: "PIN incorrecto" }); return false; }
  return true;
}

export const clip = (s, n) => String(s ?? "").slice(0, n);
export const num = v => (Number.isFinite(+v) ? Math.round(+v) : null);

export function fail(res, err) {
  console.error(err);
  if (err instanceof Anthropic.AuthenticationError) return res.status(502).json({ error: "La clave de Anthropic no es válida." });
  if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ error: "Demasiadas peticiones seguidas. Espera un momento." });
  if (err instanceof Anthropic.APIError) return res.status(502).json({ error: "La IA no respondió bien. Inténtalo de nuevo." });
  return res.status(500).json({ error: "Algo falló. Inténtalo de nuevo." });
}
