import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildResponseHeaders } from "../_shared/http.ts";
import { ehSessaoInterna, recusarSessaoExterna } from "../_shared/sessao_interna.ts";
import { EdgeLogger } from "../_shared/logger.ts";
import { validateBody, errorResponse } from "../_shared/validation.ts";
import { buildCorsHeaders } from "../_shared/security.ts";
import { DemandPredictionContract } from "../_shared/contracts.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";

import { callAIGatewayWithFallback } from "../_shared/ai_gateway.ts";
Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
  const logger = new EdgeLogger('ai-demand-prediction', requestId);

  try {
    const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Não autorizado: token ausente");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) throw new Error("Não autorizado: token inválido");
    if (!ehSessaoInterna(user)) return recusarSessaoExterna(cors);

    const rl = await checkRateLimit({ identifier: user.id, endpoint: "ai-demand-prediction", maxRequests: 15, windowSeconds: 60 });
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds, cors);

    const validatedData = await validateBody(req, DemandPredictionContract, logger);
    const { historicalData, category, timeframe } = validatedData;

    const DEEPSEEK_API_KEY = Deno.env.get("DEEPSEEK_API_KEY");
    if (!DEEPSEEK_API_KEY) {
      throw new Error("DEEPSEEK_API_KEY is not configured");
    }

    const systemPrompt = `Você é um especialista em análise de demanda e previsão de compras corporativas.
Seu objetivo é analisar dados históricos de compras e prever a demanda futura.

Use técnicas de análise de tendências, sazonalidade e padrões de consumo.

Responda SEMPRE em JSON válido com a seguinte estrutura:
{
  "predictions": [
    {
      "month": "Janeiro 2025",
      "predictedValue": 50000,
      "predictedQuantity": 150,
      "confidence": 85,
      "trend": "up|down|stable"
    }
  ],
  "seasonalPatterns": [
    {
      "period": "Q1",
      "description": "Descrição do padrão",
      "impact": "high|medium|low"
    }
  ],
  "recommendations": [
    "Recomendação 1",
    "Recomendação 2"
  ],
  "riskFactors": [
    {
      "factor": "Nome do risco",
      "probability": "high|medium|low",
      "mitigation": "Ação de mitigação"
    }
  ],
  "summary": "Resumo executivo da análise"
}`;

    const userPrompt = `Analise os seguintes dados históricos de compras e gere previsões de demanda:

**Categoria:** ${category || "Geral"}
**Período de Previsão:** ${timeframe || "Próximos 6 meses"}

**Dados Históricos:**
${JSON.stringify(historicalData, null, 2)}

Por favor, analise os padrões e forneça previsões detalhadas.`;

    logger.info("Calling DeepSeek for demand prediction", { userId: user.id });

    const { response, usedFallback } = await callAIGatewayWithFallback(
      {
        apiKey: DEEPSEEK_API_KEY,
        body: {
          model: "deepseek-flash",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        },
      },
      (reason) => {
        // Rule-based fallback: return empty-but-valid structure with a warning
        logger.warn("ai-demand-prediction: usando fallback determinístico", { reason });
        return {
          predictions: [],
          seasonalPatterns: [],
          recommendations: ["Análise IA temporariamente indisponível. Consulte o histórico manualmente."],
          riskFactors: [],
          summary: "O serviço de IA está temporariamente indisponível. Os dados históricos estão disponíveis no relatório de compras.",
          requestId,
        };
      },
      cors,
    );

    if (usedFallback) {
      logger.warn("ai-demand-prediction: resposta de fallback retornada ao cliente");
      return response;
    }

    if (!response.ok) {
      const errorText = await response.text();
      logger.error("AI Gateway error", { status: response.status, response: errorText });
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded", requestId }), {
          status: 429,
          headers: buildResponseHeaders(cors),
        });
      }
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content in AI response");
    }

    let predictions;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        predictions = JSON.parse(jsonMatch[0]);
      } else {
        predictions = JSON.parse(content);
      }
    } catch (_parseError) {
      logger.error("Error parsing AI response", { error: _parseError });
      predictions = {
        predictions: [],
        seasonalPatterns: [],
        recommendations: [content],
        riskFactors: [],
        summary: content,
      };
    }

    logger.info("Demand prediction generated successfully");

    return new Response(JSON.stringify({ ...predictions, requestId }), {
      headers: buildResponseHeaders(cors),
    });
  } catch (error: unknown) {
    return errorResponse(error, logger, cors);
  }
});