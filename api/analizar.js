// POST /api/analizar  { texto, tipo? }  ->  { items:[{nombre,cantidad,kcal,p,hc,g}], kcal,p,hc,g, nota }
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { MODEL, FALLBACK, getClient, guard, clip, fail } from "./_lib.js";

const Item = z.object({
  nombre: z.string(), cantidad: z.string(),
  kcal: z.number(), p: z.number(), hc: z.number(), g: z.number(),
});
const Resultado = z.object({ items: z.array(Item), nota: z.string() });

const SYSTEM = `Eres la nutricionista de bolsillo de una app de registro de comidas en España.
La usuaria describe lo que ha comido, a menudo dictado por voz y con cantidades aproximadas.
Desglosa cada alimento y estima sus macros: kcal, proteína (p), hidratos (hc) y grasas (g) en gramos.
- Usa raciones típicas españolas cuando no diga cantidad, y escribe en "cantidad" la que has supuesto (p. ej. "1 rebanada (~40 g)").
- Usa marcas o productos de supermercado español si los nombra (Hacendado, Mercadona…).
- Redondea a enteros.
- En "nota", una frase corta solo si has tenido que suponer algo importante; si no, cadena vacía.`;

export default async function handler(req, res) {
  if (!guard(req, res)) return;
  const texto = clip(req.body?.texto, 1000).trim();
  if (!texto) return res.status(400).json({ error: "Escribe qué has comido." });
  try {
    const msg = await getClient().beta.messages.parse({
      model: MODEL, max_tokens: 4000, ...FALLBACK,
      output_config: { effort: "low", format: betaZodOutputFormat(Resultado) },
      system: SYSTEM,
      messages: [{ role: "user", content: `Comida (${clip(req.body?.tipo, 40) || "sin indicar"}): ${texto}` }],
    });
    if (msg.stop_reason === "refusal" || !msg.parsed_output)
      return res.status(422).json({ error: "No he podido calcular esta comida. Prueba a describirla de otra forma." });
    const { items, nota } = msg.parsed_output;
    const sum = k => Math.round(items.reduce((a, i) => a + (i[k] || 0), 0));
    res.status(200).json({ items, nota, kcal: sum("kcal"), p: sum("p"), hc: sum("hc"), g: sum("g") });
  } catch (err) { fail(res, err); }
}
