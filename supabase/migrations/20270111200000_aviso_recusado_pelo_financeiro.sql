-- ============================================================================
-- O Financeiro recusou um aviso de Compras (evento `compra.aviso_recusado` v1).
--
-- O Supply manda pedido de pagamento, encerramento e solucao de ocorrencia. Se
-- o Finance recusa, a resposta continua "ok", e Compras nao ficava sabendo.
-- Agora o Finance avisa: um por recusa, outro se o motivo muda, outro quando se
-- resolve. Vale a maior revisao de cada aviso, em qualquer ordem de chegada.
--
-- Nada muda em parcela, saldo ou ordem: e so para Compras ver e corrigir.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.pedido_avisos_recusados (
  aviso_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id) ON DELETE RESTRICT,
  aviso_tipo text NOT NULL,
  ocorrencia_id text,
  motivo text NOT NULL,
  texto text NOT NULL,
  revisao integer NOT NULL CHECK (revisao >= 1),
  recusado_em timestamptz NOT NULL,
  resolvido_em timestamptz,
  resolvido_por_aviso_id uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.pedido_avisos_recusados IS
  'Avisos de Compras que o Finance recusou (compra.aviso_recusado). Uma linha por aviso, com a maior revisao recebida.';
CREATE INDEX IF NOT EXISTS idx_pedido_avisos_recusados_pedido ON public.pedido_avisos_recusados (pedido_id, recusado_em DESC);

ALTER TABLE public.pedido_avisos_recusados ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pedido_avisos_recusados FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pedido_avisos_recusados TO authenticated;
GRANT ALL ON public.pedido_avisos_recusados TO service_role;

DROP POLICY IF EXISTS pedido_avisos_recusados_tenant ON public.pedido_avisos_recusados;
CREATE POLICY pedido_avisos_recusados_tenant ON public.pedido_avisos_recusados
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.tenant_in_my_group(tenant_id))
  WITH CHECK (public.tenant_in_my_group(tenant_id));

DROP POLICY IF EXISTS pedido_avisos_recusados_leitura ON public.pedido_avisos_recusados;
CREATE POLICY pedido_avisos_recusados_leitura ON public.pedido_avisos_recusados
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'buyer')
    OR public.has_role(auth.uid(), 'coordinator')
    OR public.has_role(auth.uid(), 'finance')
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE OR REPLACE FUNCTION public.registrar_aviso_recusado(p_evento_id uuid, p_origem text, p_ocorrido_em timestamptz, p_ids jsonb, p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_ped record;
  v_aviso uuid := (p_dados ->> 'aviso_id')::uuid;
  v_resolvido timestamptz := (p_dados ->> 'resolvido_em')::timestamptz;
  v_mudou boolean;
BEGIN
  IF p_origem IS DISTINCT FROM 'finance' THEN
    RAISE EXCEPTION 'origem_invalida: compra.aviso_recusado so e aceito do Finance (veio %).', p_origem USING ERRCODE = '22023';
  END IF;
  SELECT p.id, p.tenant_id, p.numero INTO v_ped FROM public.pedidos p WHERE p.id = (p_ids ->> 'supply_pedido_compra_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', p_ids ->> 'supply_pedido_compra_id' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  VALUES (p_evento_id, 'compra.aviso_recusado', p_origem, p_ocorrido_em, p_ids, p_dados, now())
  ON CONFLICT (evento_id) DO NOTHING;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('repetido', true, 'pedido_id', v_ped.id, 'aberto', EXISTS (
      SELECT 1 FROM public.pedido_avisos_recusados a WHERE a.aviso_id = v_aviso AND a.resolvido_em IS NULL));
  END IF;

  INSERT INTO public.pedido_avisos_recusados AS a
    (aviso_id, tenant_id, pedido_id, aviso_tipo, ocorrencia_id, motivo, texto, revisao, recusado_em, resolvido_em, resolvido_por_aviso_id)
  VALUES (v_aviso, v_ped.tenant_id, v_ped.id, p_dados ->> 'aviso_tipo', p_ids ->> 'ocorrencia_id', p_dados ->> 'motivo', p_dados ->> 'texto',
          (p_dados ->> 'revisao')::integer, (p_dados ->> 'recusado_em')::timestamptz, v_resolvido, (p_dados ->> 'resolvido_por_aviso_id')::uuid)
  ON CONFLICT (aviso_id) DO UPDATE
    SET motivo = excluded.motivo, texto = excluded.texto, revisao = excluded.revisao, recusado_em = excluded.recusado_em,
        resolvido_em = excluded.resolvido_em, resolvido_por_aviso_id = excluded.resolvido_por_aviso_id, atualizado_em = now()
    -- Revisao antiga que chega depois nao desfaz a nova; e o aviso nao muda de ordem.
    WHERE excluded.revisao > a.revisao AND excluded.pedido_id = a.pedido_id;
  v_mudou := FOUND;

  IF v_mudou THEN
    UPDATE public.system_alerts s SET resolved_at = now()
     WHERE s.resolved_at IS NULL AND s.source = 'supply' AND s.alert_type = 'financeiro_recusou_aviso' AND s.metadata ->> 'aviso_id' = v_aviso::text;
    IF v_resolvido IS NULL THEN
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      VALUES (v_ped.tenant_id, 'financeiro_recusou_aviso', 'HIGH', 'Financeiro recusou: OC ' || v_ped.numero, p_dados ->> 'texto',
              'aviso recusado pelo Financeiro', 'supply', jsonb_build_object('pedido_id', v_ped.id, 'aviso_id', v_aviso, 'motivo', p_dados ->> 'motivo'));
    END IF;
  END IF;
  RETURN jsonb_build_object('repetido', false, 'pedido_id', v_ped.id, 'aberto', EXISTS (
    SELECT 1 FROM public.pedido_avisos_recusados a WHERE a.aviso_id = v_aviso AND a.resolvido_em IS NULL));
END;
$function$;
REVOKE ALL ON FUNCTION public.registrar_aviso_recusado(uuid, text, timestamptz, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_aviso_recusado(uuid, text, timestamptz, jsonb, jsonb) TO service_role;
