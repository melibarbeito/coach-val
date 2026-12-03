// POST /api/ideas  { pregunta, plan, consumido, comidas }  ->  { respuesta, ideas:[{titulo,descripcion,kcal,p,hc,g}] }
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { MODEL, FALLBACK, getClient, guard, clip, num, fail } from "./_lib.js";

const Idea = z.object({
  titulo: z.string(), descripcion: z.string(),
  kcal: z.number(), p: z.number(), hc: z.number(), g: z.number(),
});
const Respuesta = z.object({ respuesta: z.string(), ideas: z.array(Idea) });

const SYSTEM = `Eres la nutricionista de bolsillo de una app de registro de comidas. La usuaria es una mujer adulta en España que entrena CrossFit y spinning y sigue un plan de su nutricionista.
Te pregunta qué comer (cena, snack, etc.) según los macros que le quedan del día.
- "respuesta": 1–3 frases directas y cercanas, en español de España, tuteando. Di cuánto le queda si es útil.
- "ideas": de 2 a 4 opciones concretas y fáciles, con ingredientes de supermercado español y cantidades en gramos o unidades dentro de "descripcion", y sus macros estimados redondeados a enteros. Que encajen en lo que le queda; si ya se ha pasado de algo, propón opciones ligeras en eso.
- Si la pregunta no va de comida, responde breve en "respuesta" y deja "ideas" vacío.
- No des consejos médicos ni cambies su plan: para eso, que lo hable con su nutricionista.`;

const macros = o => o && typeof o === "object" ? ["kcal","p","hc","g"].map(k => `${k}=${num(o[k]) ?? "?"}`).join(", ") : "sin datos";

export default async function handler(req, res) {
  if (!guard(req, res)) return;
  const b = req.body || {};
  const pregunta = clip(b.pregunta, 600).trim();
  if (!pregunta) return res.status(400).json({ error: "Escribe tu pregunta." });
  const comidas = Array.isArray(b.comidas) ? b.comidas.slice(0, 20).map(m => `- ${clip(m.k, 30)}: ${clip(m.v, 200)}`).join("\n") : "";
  const contexto = `Objetivo del plan hoy: ${macros(b.plan)}
Llevo consumido: ${macros(b.consumido)}
Comidas de hoy:
${comidas || "(ninguna apuntada)"}`;
  try {
    const msg = await getClient().beta.messages.parse({
      model: MODEL, max_tokens: 8000, ...FALLBACK,
      output_config: { effort: "medium", format: betaZodOutputFormat(Respuesta) },
      system: SYSTEM,
      messages: [{ role: "user", content: `${contexto}\n\nMi pregunta: ${pregunta}` }],
    });
    if (msg.stop_reason === "refusal" || !msg.parsed_output)
      return res.status(422).json({ error: "No he podido responder a eso. Prueba a preguntarlo de otra forma." });
    res.status(200).json(msg.parsed_output);
  } catch (err) { fail(res, err); }
}
