-- ============================================================================
-- Reverte o registro no ledger feito pela
-- 20261209170000_registra_no_ledger_o_que_rodou_fora_do_push.sql.
--
-- O rollback apaga SO' as linhas que esta migration criou, com `name` casado:
-- se alguem registrar a mesma versao com outro nome (ou o `supabase db push`
-- gravar `statements`), a linha nao e' tocada -- nao apagamos registro alheio.
-- Nenhum objeto de negocio e' removido: o ledger e' metadado.
-- ============================================================================

delete from supabase_migrations.schema_migrations m
 where (m.version, m.name) in (
   ('20261209000000', 'remove_cron_expiracao_duplicado'),
   ('20261209140000', 'alerta_que_vira_obsoleto_fecha_sozinho'),
   ('20261209150000', 'secdef_revisa_as_duas_funcoes_novas'),
   ('20261209160000', 'stale_alerts_um_aberto_por_origem'),
   ('20261209170000', 'registra_no_ledger_o_que_rodou_fora_do_push')
 );

do $reversao$
declare
  v_total integer;
begin
  select count(*) into v_total from supabase_migrations.schema_migrations;
  if v_total <> 476 then
    raise warning 'reversao aplicada, mas o ledger tem % linhas (esperado 476 se nada mais foi registrado depois)', v_total;
  end if;
  raise notice 'reversao ok: ledger com % linhas', v_total;
end
$reversao$;
