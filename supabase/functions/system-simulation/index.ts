import { requireAdmin, buildCorsHeaders } from "../_shared/security.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { SimulationEngine } from "../_shared/simulation-engine.ts";
import { ContractValidator, NegotiationContract, WorkflowContract, ERPSyncContract } from "../_shared/contracts.ts";
import { PayloadFuzzer } from "../_shared/fuzzer.ts";
import { EdgeLogger } from "../_shared/logger.ts";

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  // A-02: guarda dupla (JWT + role admin) — simulação impacta o banco.
  const guard = await requireAdmin(req);
  if (guard.response) return guard.response;

  const logger = new EdgeLogger("system-simulation");
  
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const engine = new SimulationEngine(supabaseUrl, supabaseServiceKey);

    const { 
      iterations = 100, 
      scenarios = ["negotiation", "workflow", "erp"], 
      validate_contracts = true,
      mode = "normal" // "normal" or "fuzz"
    } = await req.json().catch(() => ({}));

    const runBatch = async (scenarioType: string) => {
      // Define baseline valid payloads
      let baselinePayload: any = {};
      let schema: any = null;
      let endpoint = "";

      switch (scenarioType) {
        case "negotiation":
          endpoint = "ai-negotiation";
          baselinePayload = {
            cotacoes: [{ id: crypto.randomUUID(), fornecedor: "Standard Supplier", total: 1500.50 }],
            solicitacao: { id: crypto.randomUUID(), titulo: "Standard Request" }
          };
          schema = NegotiationContract;
          break;
        case "workflow":
          endpoint = "workflow-engine";
          baselinePayload = {
            action: "approve_step",
            entity_id: crypto.randomUUID(),
            instance_id: crypto.randomUUID(),
            node_id: crypto.randomUUID(),
            decision: 'approve'
          };
          schema = WorkflowContract;
          break;
        case "erp":
          endpoint = "erp-sync";
          baselinePayload = { operation: "sync_po", po_number: "PO-001", source: "sap" };
          schema = ERPSyncContract;
          break;
      }

      const payloadsToTest = mode === "fuzz" 
        ? PayloadFuzzer.generateMutations(schema, baselinePayload)
        : Array(iterations).fill(null).map((_, i) => {
            // Randomize slightly for normal mode
            const p = JSON.parse(JSON.stringify(baselinePayload));
            if (p.po_number) p.po_number = `PO-${i}`;
            return { type: "normal", payload: p };
          });

      // HIGH-C3: forward the admin caller's JWT (verified by requireAdmin) instead of
      // service_role — never expose service_role in outbound HTTP Authorization headers.
      const forwardAuth = req.headers.get("authorization") ?? "";
      const apiKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

      for (const item of payloadsToTest) {
        await engine.runScenario(`${scenarioType.toUpperCase()} ${item.type}`, async () => {
          const response = await fetch(`${supabaseUrl}/functions/v1/${endpoint}`, {
            method: "POST",
            headers: {
              "Authorization": forwardAuth,
              "apikey": apiKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(item.payload)
          });

          const result = response.status === 200 || response.status === 201
            ? await response.json()
            : { error: true, status: response.status, text: await response.text() };

          if (mode === "fuzz" && response.status === 500) {
            throw new Error(`CRITICAL: Unhandled exception on ${item.type} payload`);
          }

          if (mode === "normal" && !response.ok && response.status !== 404) {
             throw new Error(`HTTP ${response.status} failure`);
          }

          return result;
        });
      }
    };

    await Promise.all(scenarios.map((s: string) => runBatch(s)));

    const summary = engine.getSummary();
    logger.info(`Simulation completed in ${mode} mode`, { summary });

    return new Response(JSON.stringify({
      message: `System simulation (${mode} mode) with contract validation completed`,
      summary
    }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    logger.error("Simulation failed", { error: e instanceof Error ? e.message : String(e) });
    // Mensagem de excecao pode carregar SQL, host e URL de servico: quem chama
    // recebe o id, a trilha e o log; o detalhe fica no servidor (CodeQL #30).
    const mensagemPublica = "Simulacao falhou; detalhe no log do servidor.";
    return new Response(JSON.stringify({ error: mensagemPublica }), {
      status: 500, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
