-- Remove as 4 funcoes de teste que ficaram no banco de producao.
--
-- Medido em producao em 06/12/2026 (pg_proc + has_function_privilege):
--
--   public.xbz_test_probe()                                  SECURITY DEFINER, authenticated PODE executar
--   public.test_no_defaults(uuid,text,uuid,uuid)              SECURITY DEFINER, sem EXECUTE para anon/authenticated
--   public.test_subselect(uuid,text,uuid)                     SECURITY DEFINER, sem EXECUTE para anon/authenticated
--   public.test_with_defaults(uuid,text,uuid,uuid)            SECURITY DEFINER, sem EXECUTE para anon/authenticated
--
-- `xbz_test_probe()` e a pior: o corpo le `net._http_response` com `r.id = 140019`
-- cravado no codigo -- a tabela do pg_net onde ficam as RESPOSTAS das chamadas HTTP de
-- saida (API de fornecedor, webhook). Como e SECURITY DEFINER e tem EXECUTE para
-- `authenticated`, qualquer usuario logado conseguia ler status, mensagem de erro e
-- tamanho do conteudo daquela resposta. Era sonda de depuracao, nao funcionalidade.
--
-- As outras 3 sao rascunho de `get_pipeline_counts`: contam solicitacoes, pedidos e
-- pagamentos de um `p_organization_id` recebido por parametro, sem nenhuma checagem de
-- que o chamador pertence aquela empresa -- e, sendo SECURITY DEFINER, por cima da RLS.
-- Hoje nenhum papel do app tem EXECUTE nelas, mas o codigo continuava no banco.
--
-- Nada no app chama as quatro: a unica mencao em `src/` e no `types.ts` gerado (o
-- `types-sync.yml` regenera) e em fixtures de teste que usam os nomes como exemplo de
-- string, nao como chamada. A migration 20261112171300 cita os nomes numa lista
-- historica, que nao e reexecutada. Nenhuma esta em `public.security_definer_baseline`,
-- entao remover baixa o drift de 85 para 81 adicoes, sem mexer no baseline.

drop function if exists public.xbz_test_probe();
drop function if exists public.test_no_defaults(uuid, text, uuid, uuid);
drop function if exists public.test_subselect(uuid, text, uuid);
drop function if exists public.test_with_defaults(uuid, text, uuid, uuid);

-- Prova: reprova o apply se alguma das quatro continuar no banco.
do $$
declare
  v_restantes text;
begin
  select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ', ' order by p.proname)
    into v_restantes
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('xbz_test_probe', 'test_no_defaults', 'test_subselect', 'test_with_defaults');

  if v_restantes is not null then
    raise exception 'funcao de teste ainda no banco: %', v_restantes;
  end if;

  raise notice 'as 4 funcoes de teste foram removidas de public';
end $$;
