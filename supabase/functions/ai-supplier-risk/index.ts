import { buildCorsHeaders } from "../_shared/security.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { ehSessaoInterna, recusarSessaoExterna } from "../_shared/sessao_interna.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { EdgeLogger } from "../_shared/logger.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";

import { callAIGatewayWithFallback } from "../_shared/ai_gateway.ts";
import { analisarTextoJson, ehErroDeContrato, respostaDeContrato } from "../_shared/contrato_erro.ts";
import { SupplierRiskContract } from "../_shared/contracts.ts";
const getLogger = (req: Request) => {
  const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
  return new EdgeLogger("ai-supplier-risk", requestId);
};


async function verifyAuthUser(req: Request): Promise<{ id: string; role?: string }> {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new Error("Não autorizado: token ausente");
  }
  const token = authHeader.slice(7).trim();
  if (!token) throw new Error("Não autorizado: token inválido");

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) throw new Error("Não autorizado: token inválido");
  return user;
}

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  const logger = getLogger(req);
  try {
    // SECURITY: Validate user authentication
    const user = await verifyAuthUser(req);
    if (!ehSessaoInterna(user)) return recusarSessaoExterna(cors);
    const userId = user.id;
    // M-05: rate-limit por usuário (AI = custo de token elevado).
    const rl = await checkRateLimit({ identifier: userId, endpoint: "ai-supplier-risk", maxRequests: 20, windowSeconds: 60 });
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds, cors);
    logger.info("Iniciando análise de risco de fornecedor", { userId });

    const DEEPSEEK_API_KEY = Deno.env.get("DEEPSEEK_API_KEY");
    if (!DEEPSEEK_API_KEY) {
      logger.error("DEEPSEEK_API_KEY não configurada");
      throw new Error("DEEPSEEK_API_KEY is not configured");
    }

    // Antes era `await req.json()` cru: corpo quebrado virava SyntaxError e saia
    // como 500 com o texto do erro do parser.
    const { supplier, purchaseHistory, marketData } = analisarTextoJson(
      SupplierRiskContract,
      await req.text(),
      { name: "ai-supplier-risk", version: "v1" },
    );
    logger.info("Dados recebidos para análise", { 
      supplierId: supplier?.id, 
      historyCount: purchaseHistory?.length 
    });

    const systemPrompt = `Você é um especialista em análise de risco de fornecedores corporativos.
Analise dados do fornecedor, histórico de compras e informações de mercado para gerar uma avaliação de risco completa.

Considere os seguintes fatores de risco:
1. Saúde financeira
2. Histórico de entregas
3. Qualidade dos produtos/serviços
4. Dependência (concentração de compras)
5. Compliance e regularidade fiscal
6. Capacidade operacional
7. Riscos de mercado
8. Sustentabilidade e ESG

Use somente os dados recebidos. Campo null ou ausente significa SEM DADO (nota não cadastrada, pontualidade desconhecida):
não presuma valor, não invente indicadores de mercado e aponte a falta de base como fator de risco.

Responda SEMPRE em JSON válido com a estrutura solicitada.`;

    const userPrompt = `Analise o risco do seguinte fornecedor:

**Dados do Fornecedor:**
${JSON.stringify(supplier, null, 2)}

**Histórico de Compras:**
${JSON.stringify(purchaseHistory || [], null, 2)}

**Dados de Mercado:**
${marketData ? JSON.stringify(marketData, null, 2) : "Não informados (sem fonte de indicadores de mercado)."}

Forneça uma análise de risco completa e acionável.`;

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
        logger.warn("ai-supplier-risk: usando fallback determinístico", { reason });
        // Rule-based fallback: conservatively flag as medium risk with manual review required
        return {
          overallScore: 50,
          riskLevel: "medium",
          summary: "Análise IA temporariamente indisponível. Avaliação conservadora de risco médio aplicada. Revisão manual recomendada.",
          details: {
            financial: { score: 50, notes: "IA indisponível — verificar balanço manualmente" },
            delivery: { score: 50, notes: "IA indisponível — verificar histórico de entregas" },
            compliance: { score: 50, notes: "IA indisponível — verificar certidões manualmente" },
          },
          recommendations: ["Realize revisão manual completa do fornecedor antes de prosseguir."],
        };
      },
      cors,
    );

    if (usedFallback) {
      logger.warn("ai-supplier-risk: resposta de fallback retornada ao cliente");
      return response;
    }

    if (!response.ok) {
      const errorText = await response.text();
      logger.error("Erro no AI Gateway", { status: response.status, response: errorText });
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
          status: 429, headers: buildResponseHeaders(cors),
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted" }), {
          status: 402, headers: buildResponseHeaders(cors),
        });
      }
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      logger.error("Resposta da IA vazia");
      throw new Error("No content in AI response");
    }

    let analysis;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      analysis = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch (_parseError) {
      logger.error("Erro ao fazer parse do JSON da IA", { content });
      analysis = {
        overallScore: 50,
        riskLevel: "medium",
        summary: content,
      };
    }

    logger.info("Análise de risco concluída", { requestId: logger.getRequestId() });

    return new Response(JSON.stringify(analysis), {
      headers: buildResponseHeaders(cors),
    });
  } catch (error: unknown) {
    if (ehErroDeContrato(error)) {
      return respostaDeContrato(error, logger.getRequestId(), cors);
    }
    logger.error("Erro fatal na função ai-supplier-risk", { error: (error as Error).message });
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const status = errorMessage.includes("Não autorizado") ? 401 : 500;
    return new Response(JSON.stringify({ error: errorMessage }), {
      status,
      headers: buildResponseHeaders(cors),
    });
  }
});
