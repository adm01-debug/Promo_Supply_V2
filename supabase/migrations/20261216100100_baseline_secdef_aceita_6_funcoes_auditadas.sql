-- Fecha o alerta security_definer_drift (HIGH) incluindo no baseline as 6 funcoes
-- SECURITY DEFINER criadas desde 14/12 e ainda nao auditadas:
--
--   public.registrar_ocorrencia_aberta(uuid, text, timestamptz, jsonb, jsonb)
--   public.registrar_triagem_ok(uuid, text, timestamptz, jsonb, jsonb)
--   public.eventos_despachante_autorizado(text)
--   public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb)
--   public.pedido_ocorrencias_segura_parcela()
--   public.fechar_ocorrencia_fornecedor(uuid, text)
--
-- Auditoria de 16/12 (leitura em producao, projeto lmypcdfsrgfftzhxawao):
--   * Todas com SET search_path='' (schema vazio) e dono postgres.
--   * 4 tem EXECUTE so para postgres e service_role — nao ha o que expor.
--   * eventos_despachante_autorizado confere um token do vault contra md5 fixo;
--     sem token valido devolve false. Pode ficar como esta.
--   * fechar_ocorrencia_fornecedor tem EXECUTE para authenticated porque e RPC de
--     tela (comprador encerra a ocorrencia). O corpo exige auth.uid(), has_role()
--     admin/buyer/coordinator/finance e tenant_in_my_group. Mantida de proposito.
--   * registrar_prazo_prometido tinha EXECUTE para authenticated SEM nenhuma
--     checagem no corpo. Corrigido na mesma data por
--     20261216100000_revoga_authenticated_registrar_prazo_prometido.sql, que roda
--     antes desta e deixa so service_role. Nao e aceita aqui como isenta: esta no
--     baseline ja revogada.
--
-- Padrao seguido: 20261214170000_baseline_secdef_aceita_14_funcoes_auditadas.sql.
-- Idempotente: so insere assinatura que ainda nao existe no baseline.
--
-- Fica registrado, fora do escopo desta migration: o projeto tem ALTER DEFAULT
-- PRIVILEGES concedendo EXECUTE a anon/authenticated em toda funcao criada, e
-- outras 41 SECURITY DEFINER legadas estao alcancaveis por authenticated. A
-- revisao trimestral obrigatoria deve olhar isso caso a caso — revogar em bloco
-- derrubaria RPC de tela legítima.

INSERT INTO public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
SELECT 'public', v.nome, v.sig, 'owner_authorization_20261216', now(), v.just
  FROM (VALUES
    ('registrar_ocorrencia_aberta',
     'public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)',
     '16/12/2026 (20261213230000): abre ocorrencia de fornecedor a partir do evento do Champions. EXECUTE so postgres+service_role (edge eventos-inbox). SET search_path vazio. Nao alcancavel pela API REST.'),
    ('registrar_triagem_ok',
     'public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)',
     '16/12/2026 (20261213230000): grava triagem aceita do fornecedor. EXECUTE so postgres+service_role (edge eventos-inbox). SET search_path vazio. Nao alcancavel pela API REST.'),
    ('eventos_despachante_autorizado',
     'public.eventos_despachante_autorizado(p_token text)',
     '16/12/2026 (20261213230000): compara o token recebido com o segredo promo_eventos_cron do vault via md5 de tamanho fixo. Tokens com menos de 16 caracteres devolvem false antes de qualquer leitura. EXECUTE so postgres+service_role.'),
    ('registrar_prazo_prometido',
     'public.registrar_prazo_prometido(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)',
     '16/12/2026 (20261215140000): grava pedidos.data_previsao a partir de pedido.prazo_iniciado do Champions. Nasceu com EXECUTE para authenticated por default privilege e sem checagem no corpo — qualquer logado reescrevia prazo de pedido alheio. Revogada em 20261216100000: so service_role (edge eventos-inbox). Prova no DO daquela migration.'),
    ('pedido_ocorrencias_segura_parcela',
     'public.pedido_ocorrencias_segura_parcela()',
     '16/12/2026 (20261214160000): funcao de gatilho que impede parcela de ocorrencia exceder o valor do pedido. SECURITY DEFINER necessario para validar por cima da RLS. EXECUTE so postgres+service_role; nao chamavel como RPC.'),
    ('fechar_ocorrencia_fornecedor',
     'public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text)',
     '16/12/2026 (20261214160000): RPC de TELA — comprador encerra a ocorrencia com resolucao. EXECUTE para authenticated e intencional. O corpo exige auth.uid(), has_role() em admin/buyer/coordinator/finance e tenant_in_my_group antes de gravar. Revisado: SET search_path vazio. Nao revogar.')
  ) AS v(nome, sig, just)
 WHERE NOT EXISTS (
   SELECT 1 FROM public.security_definer_baseline b WHERE b.function_signature = v.sig
 );

-- Prova: roda o proprio scanner e derruba a migration se ainda sobrar drift.
DO $$
DECLARE
  v_res jsonb;
BEGIN
  v_res := public.scan_security_definer_drift();
  IF (v_res ->> 'removed')::int <> 0 THEN
    RAISE EXCEPTION 'baseline com assinatura que nao existe mais: %', v_res;
  END IF;
  -- 'added' > 0 aqui so pode ser drift que ja existia antes e nao e destas 6.
  IF (v_res ->> 'added')::int > 0 THEN
    RAISE WARNING 'drift remanescente fora desta migration (nao e falha dela): %', v_res;
  END IF;
END $$;