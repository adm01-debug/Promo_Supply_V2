-- stale_alerts disparando em pedido XBZ que esta dentro do prazo normal de liquidacao.
--
-- Medido em 16/12/2026 sobre os 213 pedidos xbz_pedidos com id_lote_debito_status = 3:
-- a XBZ efetiva o debito de 5 a 15 dias depois da data de pagamento (a maior parte
-- em lote, todos no mesmo dia). O scan_pagamento_xbz_pendente cria o alerta
-- xbz_pagamento_confirmado no mesmo dia do pagamento, e o scan_stale_alerts trata
-- QUALQUER alerta aberto com mais de 24h como abandono. Resultado: o meta-alerta
-- stale_alerts grita em pedido que esta so aguardando a XBZ — 9 abertos hoje — e
-- afoga o alarme real.
--
-- Correcao: a regua de "abandonado" passa a ser por tipo de alerta. Tipo que tem
-- prazo proprio de liquidacao declara quantos dias esperar antes de virar stale.
-- Os demais mantem as 24h atuais. Tabela em vez de CASE no codigo: a proxima
-- integracao com prazo proprio se ajusta por INSERT, sem reescrever o scanner.
--
-- Nada e apagado: os 9 alertas xbz_pagamento_confirmado continuam abertos e o
-- scan_pagamento_xbz_pendente continua fechando sozinho quando a XBZ efetiva.
-- So deixam de gerar o meta-alerta enquanto estiverem dentro da janela.

CREATE TABLE IF NOT EXISTS public.stale_alert_tolerancia (
  alert_type   text PRIMARY KEY,
  horas        integer NOT NULL CHECK (horas > 0),
  motivo       text NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.stale_alert_tolerancia IS
  'Quanto tempo um alerta aberto pode ficar sem acao antes de virar stale_alerts. Ausente = 24h.';

REVOKE ALL ON TABLE public.stale_alert_tolerancia FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.stale_alert_tolerancia TO service_role;

ALTER TABLE public.stale_alert_tolerancia ENABLE ROW LEVEL SECURITY;

INSERT INTO public.stale_alert_tolerancia (alert_type, horas, motivo)
VALUES (
  'xbz_pagamento_confirmado',
  20 * 24,
  'XBZ efetiva o débito dias depois do pagamento: 5 a 15 dias medidos em 213 pedidos (16/12/2026), em lote. 20 dias da margem. Acima disso, é atraso de verdade.'
)
ON CONFLICT (alert_type) DO UPDATE
  SET horas = EXCLUDED.horas,
      motivo = EXCLUDED.motivo,
      updated_at = now();

CREATE OR REPLACE FUNCTION public.scan_stale_alerts()
 RETURNS TABLE(alert_type text, severity text, stale_count bigint, oldest_hours numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_rec record;
begin
  -- 1) Fecha o meta-alerta cuja origem ja nao esta mais aberta. Roda antes do
  --    loop para que um alerta resolvido agora nao gere mensagem nova.
  --    `stale_alerts` e' excluido do UPDATE por tipo: um stale_alerts nunca e'
  --    origem de outro.
  update public.system_alerts sa
     set resolved_at = now()
   where sa.alert_type = 'stale_alerts'
     and sa.resolved_at is null
     and sa.metadata ? 'source_alert_type'
     and not exists (
       select 1
         from public.system_alerts src
        where src.alert_type = sa.metadata->>'source_alert_type'
          and src.severity   = sa.metadata->>'source_severity'
          and src.resolved_at is null
     );
  -- 2) Um unico meta-alerta aberto por origem: atualiza o que existe, senao cria.
  --    A janela vem de public.stale_alert_tolerancia; sem linha, 24h.
  for v_rec in
    select
      s.alert_type as a_type,
      s.severity   as a_sev,
      count(*)     as cnt,
      round(extract(epoch from (now() - min(s.created_at))) / 3600, 1) as oldest_h
    from public.system_alerts s
    where s.resolved_at is null
      and s.severity in ('HIGH','CRITICAL','EMERGENCY')
      and s.alert_type <> 'stale_alerts'
      and s.created_at < now() - make_interval(hours => coalesce(
            (select t.horas from public.stale_alert_tolerancia t
              where t.alert_type = s.alert_type), 24))
    group by s.alert_type, s.severity
  loop
    alert_type   := v_rec.a_type;
    severity     := v_rec.a_sev;
    stale_count  := v_rec.cnt;
    oldest_hours := v_rec.oldest_h;
    return next;
    update public.system_alerts sa
       set title = format('[HIGH] %s alerta(s) %s/%s aberto(s) alem do prazo',
                          v_rec.cnt, v_rec.a_type, v_rec.a_sev),
           description = format('Ha %s alertas do tipo %s (%s) sem resolucao, o mais antigo com %s horas.',
                                v_rec.cnt, v_rec.a_type, v_rec.a_sev, v_rec.oldest_h),
           metadata = jsonb_build_object(
                        'source_alert_type', v_rec.a_type,
                        'source_severity',   v_rec.a_sev,
                        'stale_count',       v_rec.cnt,
                        'oldest_hours',      v_rec.oldest_h,
                        'meta_updated_at',   now()
                      )
     where sa.id = (
       select s2.id
         from public.system_alerts s2
        where s2.alert_type = 'stale_alerts'
          and s2.resolved_at is null
          and s2.metadata->>'source_alert_type' = v_rec.a_type
          and s2.metadata->>'source_severity'   = v_rec.a_sev
        order by s2.created_at desc, s2.id
        limit 1
     );
    if not found then
      insert into public.system_alerts (alert_type, severity, title, description, metadata)
      values (
        'stale_alerts',
        'HIGH',
        format('[HIGH] %s alerta(s) %s/%s aberto(s) alem do prazo', v_rec.cnt, v_rec.a_type, v_rec.a_sev),
        format('Ha %s alertas do tipo %s (%s) sem resolucao, o mais antigo com %s horas.',
               v_rec.cnt, v_rec.a_type, v_rec.a_sev, v_rec.oldest_h),
        jsonb_build_object(
          'source_alert_type', v_rec.a_type,
          'source_severity',   v_rec.a_sev,
          'stale_count',       v_rec.cnt,
          'oldest_hours',      v_rec.oldest_h,
          'meta_updated_at',   now()
        )
      );
    end if;
  end loop;
  return;
end
$function$;

-- Prova: os 9 pedidos XBZ pagos em 14 e 15/12 nao podem mais virar stale hoje,
-- e um alerta de tipo sem janela propria continua virando stale em 24h.
DO $$
DECLARE
  v_xbz_stale int;
  v_sem_janela_stale int;
  v_horas int;
BEGIN
  SELECT t.horas INTO v_horas FROM public.stale_alert_tolerancia t
   WHERE t.alert_type = 'xbz_pagamento_confirmado';
  IF v_horas IS NULL OR v_horas < 24 * 15 THEN
    RAISE EXCEPTION 'janela do XBZ menor que os 15 dias medidos: %', v_horas;
  END IF;

  SELECT count(*) INTO v_xbz_stale
    FROM public.system_alerts s
   WHERE s.alert_type = 'xbz_pagamento_confirmado'
     AND s.resolved_at IS NULL
     AND s.severity IN ('HIGH','CRITICAL','EMERGENCY')
     AND s.created_at < now() - make_interval(hours => v_horas);
  IF v_xbz_stale <> 0 THEN
    RAISE EXCEPTION 'ainda sobram % alerta(s) XBZ fora da janela — revisar antes de fechar', v_xbz_stale;
  END IF;

  SELECT count(*) INTO v_sem_janela_stale
    FROM public.system_alerts s
   WHERE s.resolved_at IS NULL
     AND s.severity IN ('HIGH','CRITICAL','EMERGENCY')
     AND s.alert_type <> 'stale_alerts'
     AND s.alert_type NOT IN (SELECT t.alert_type FROM public.stale_alert_tolerancia t)
     AND s.created_at < now() - interval '24 hours';
  RAISE NOTICE 'alerta(s) sem janela propria e com mais de 24h (devem continuar virando stale): %',
               v_sem_janela_stale;
END $$;