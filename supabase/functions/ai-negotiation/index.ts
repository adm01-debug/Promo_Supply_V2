import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { ehSessaoInterna, recusarSessaoExterna } from "../_shared/sessao_interna.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { EdgeLogger } from "../_shared/logger.ts";
import { validateBody, errorResponse } from "../_shared/validation.ts";
import { buildCorsHeaders } from "../_shared/security.ts";
import { NegotiationContract } from "../_shared/contracts.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";


import { callAIGateway, AIGatewayCircuitOpenError, circuitOpenResponse } from "../_shared/ai_gateway.ts";

/**
 * Nome unico do modelo pago do AI Gateway. A tela grava `modelo_ia` com o nome
 * que a edge devolve; se cada lado escrever o proprio literal (aqui
 * "deepseek-flash", no front "gemini-2.5-flash"), o historico fica mentindo
 * sobre qual modelo gerou a analise.
 */
const MODELO_AI_GATEWAY = "deepseek-flash";

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
  const logger = new EdgeLogger("ai-negotiation", requestId);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Validation error: Authorization header missing");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return errorResponse(new Error("Sessão inválida"), logger, cors);
    }
    if (!ehSessaoInterna(user)) return recusarSessaoExterna(cors);

    // M-05: rate-limit — IA custa tokens; 20 req/min por usuário.
    const rl = await checkRateLimit({
      identifier: user.id,
      endpoint: "ai-negotiation",
      maxRequests: 20,
      windowSeconds: 60,
    });
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds, cors);

    // Standardized validation with auto-telemetry
    const validatedData = await validateBody(req, NegotiationContract, logger);
    const { cotacoes, solicitacao, historico_precos } = validatedData;

    logger.info("Iniciando análise de negociação", { 
      userId: user.id, 
      solicitacaoId: solicitacao?.id, 
      numCotacoes: cotacoes?.length 
    });

    const DEEPSEEK_API_KEY = Deno.env.get("DEEPSEEK_API_KEY");
    if (!DEEPSEEK_API_KEY) {
      logger.error("DEEPSEEK_API_KEY não configurada");
      throw new Error("Critical: AI Gateway Credentials missing");
    }

    const systemPrompt = `Você é um estrategista de suprimentos de elite (CPO AI). Sua missão é analisar cotações e gerar um plano tático de negociação imbatível.
Forneça structured analysis focused on ROI and TCO. Responda em português brasileiro.`;

    const userPrompt = `Analise estas cotações para a solicitação "${solicitacao?.titulo || 'N/A'}":
${JSON.stringify(cotacoes, null, 2)}
${historico_precos ? `Histórico de preços anteriores: ${JSON.stringify(historico_precos)}` : ''}
Valor estimado pela empresa: R$ ${solicitacao?.valor_estimado || 'N/A'}`;

    const response = await callAIGateway({
      apiKey: DEEPSEEK_API_KEY!,
      body: {
        model: MODELO_AI_GATEWAY,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [{
          type: "function",
          function: {
            name: "negotiation_analysis",
            description: "Return structured negotiation analysis",
            parameters: {
              type: "object",
              properties: {
                resumo: { type: "string" },
                melhor_cotacao: { type: "string" },
                economia_estimada: { type: "number" },
                oportunidade_score: { type: "number" },
                contexto_mercado: { type: "string" },
                sugestoes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      fornecedor: { type: "string" },
                      estrategia: { type: "string" },
                      valor_contraproposta: { type: "number" },
                      valor_ponto_recuo: { type: "number" },
                      argumentos: { type: "array", items: { type: "string" } },
                      risco: { type: "string", enum: ["baixo", "medio", "alto"] },
                    },
                    required: ["fornecedor", "estrategia", "argumentos"]
                  }
                },
                analise_detalhada: { type: "string" }
              },
              required: ["resumo", "sugestoes", "analise_detalhada", "oportunidade_score"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "negotiation_analysis" } },
      },
    });

    if (!response.ok) {
      if (response.status === 429) {
        const retryAfter = Number(response.headers.get("retry-after"));
        logger.warn("Limite de requisições do AI Gateway atingido", { retryAfter });
        return rateLimitedResponse(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 30, cors);
      }
      const t = await response.text();
      logger.error("Erro no AI Gateway", { status: response.status, response: t });
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    let analysis;
    if (toolCall?.function?.arguments) {
      analysis = JSON.parse(toolCall.function.arguments);
    } else {
      analysis = {
        resumo: data.choices?.[0]?.message?.content || "Análise não disponível",
        sugestoes: [],
        analise_detalhada: data.choices?.[0]?.message?.content || "",
        oportunidade_score: 0
      };
    }

    logger.info("Análise concluída com sucesso", { requestId });

    // `supabase.functions.invoke` ja desembrulha este envelope em `data`, e o
    // front le `sugestoes`/`economia_estimada` dele direto. Devolver a analise
    // aninhada em `data` fazia o front receber `{ data: {...} }` sem nenhum
    // desses campos e gravar `sugestoes: undefined` em negotiation_analyses.
    return new Response(JSON.stringify({ 
      ...analysis,
      modelo_ia: MODELO_AI_GATEWAY,
      requestId,
      status: "success",
      timestamp: new Date().toISOString()
    }), {
      headers: buildResponseHeaders(cors),
    });

  } catch (e) {
    if (e instanceof AIGatewayCircuitOpenError) return circuitOpenResponse(cors);
    return errorResponse(e, logger, cors);
  }
});
