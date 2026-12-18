import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { buildResponseHeaders } from "../_shared/http.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'
import { EdgeLogger } from "../_shared/logger.ts";
import { validateBody, errorResponse } from "../_shared/validation.ts";
import { buildCorsHeaders } from "../_shared/security.ts";
import { WorkflowContract } from "../_shared/contracts.ts";

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors })
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: buildResponseHeaders(cors),
    });
  }

  const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
  const logger = new EdgeLogger("workflow-engine", requestId);

  try {
    // SECURITY: authenticate caller and resolve tenant from DB (never trust header alone)
    const { getAuthUser, getTenantId } = await import("../_shared/security.ts");
    const { user } = await getAuthUser(req);
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: buildResponseHeaders(cors),
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Contract Validation: Ensures type safety and catches malformed payloads before logic execution
    const data = await validateBody(req, WorkflowContract, logger);
    const { action } = data;
    // Uniao discriminada por `action`: cada variante so carrega os seus campos,
    // entao os opcionais sao lidos por um tipo comum ja validado no contrato.
    const { template_id, instance_id, entity_type, entity_id, node_id, decision, comment } = data as {
      template_id?: string; instance_id?: string; entity_type?: string;
      entity_id?: string; node_id?: string; decision?: string; comment?: string;
    };

    // QA-022: approver_id must come from the verified JWT, never from the request body.
    const approver_id = user.id;

    // Fronteira: `SupabaseClientLike` e estrutural e a lib muda de forma entre
    // versoes; o cast evita a varredura estrutural profunda dos genericos.
    const tenant_id = await getTenantId(supabase as unknown as Parameters<typeof getTenantId>[0], user);





    if (action === 'start_workflow') {
      if (!template_id) throw new Error('Validation error: template_id is required for start_workflow');
      
      const { data: instance, error: instError } = await supabase
        .from('workflow_instances')
        .insert({
          template_id,
          tenant_id,
          entity_type,
          entity_id,
          status: 'running'
        })
        .select()
        .single()

      if (instError) throw instError

      const { data: startNode, error: nodeError } = await supabase
        .from('workflow_nodes')
        .select('*')
        .eq('template_id', template_id)
        .eq('type', 'start')
        .single()

      if (nodeError || !startNode) {
        // Roll back the orphan instance before surfacing the error so we
        // don't leak a running instance with no current_node_id.
        await supabase.from('workflow_instances').delete().eq('id', instance.id);
        throw nodeError ?? new Error('Start node not found');
      }

      await supabase.from('workflow_logs').insert({
        instance_id: instance.id,
        tenant_id,
        node_id: startNode.id,
        event_type: 'node_entry',
        message: 'Workflow started'
      })

      const { data: edge, error: edgeError } = await supabase
        .from('workflow_edges')
        .select('target_node_id')
        .eq('source_node_id', startNode.id)
        .single()

      if (edge) {
        await supabase.from('workflow_instances')
          .update({ current_node_id: edge.target_node_id })
          .eq('id', instance.id)
      }

      return new Response(JSON.stringify({ 
        data: { instance_id: instance.id }, 
        requestId,
        status: "success",
        timestamp: new Date().toISOString()
      }), {
        headers: buildResponseHeaders(cors),
        status: 200,
      })

    }

    // `approve_step` (contrato em _shared/contracts.ts:32-39) e so o atalho de aprovacao:
    // mesma semantica de `submit_decision` com decision='approve'. Compartilham este bloco
    // para nao duplicar tenant check, check_workflow_sod e update em workflow_approvals.
    // Antes deste fix a acao estava declarada no contrato e NAO era tratada: caia no
    // `throw new Error('Validation error: Invalid action')` do fim do handler.
    if (action === 'submit_decision' || action === 'approve_step') {
      // `approve_step` nao carrega `decision` no contrato: a decisao e derivada da acao.
      const effective_decision = action === 'approve_step' ? 'approve' : decision;
      if (!instance_id || !node_id || !effective_decision) {
        throw new Error('Validation error: instance_id, node_id and decision are required');
      }

      // QA-022: Verify the instance belongs to the caller's tenant before allowing approval
      const { data: instanceCheck, error: instanceErr } = await supabase
        .from('workflow_instances')
        .select('id')
        .eq('id', instance_id)
        .eq('tenant_id', tenant_id)
        .maybeSingle();
      if (instanceErr) throw instanceErr;
      if (!instanceCheck) {
        return new Response(JSON.stringify({ error: 'Forbidden: instance not found in your tenant' }), {
          status: 403, headers: buildResponseHeaders(cors),
        });
      }

      const { data: sodOk, error: sodError } = await supabase.rpc('check_workflow_sod', {
        p_instance_id: instance_id,
        p_approver_id: approver_id,
        p_entity_id: entity_id
      })

      if (sodError) throw sodError
      if (!sodOk) {
        return errorResponse(new Error('Security error: SoD Violation: Approver cannot approve this step.'), logger, cors);

      }

      await supabase.from('workflow_approvals')
        .update({
          status: effective_decision === 'approve' ? 'approved' : 'rejected',
          approver_id,
          comment,
          decided_at: new Date().toISOString()
        })
        .eq('instance_id', instance_id)
        .eq('node_id', node_id)
      
      return new Response(JSON.stringify({ 
        data: { success: true }, 
        requestId,
        status: "success",
        timestamp: new Date().toISOString()
      }), {
        headers: buildResponseHeaders(cors),
        status: 200,
      })
    }

    throw new Error('Validation error: Invalid action');


  } catch (error) {
    return errorResponse(error, logger, cors);
  }
})
