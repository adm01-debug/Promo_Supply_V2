-- Rollback de 20270111150000_portal_fornecedor_proposta.sql
--
-- Proposta enviada por fornecedor externo. A coluna guarda o questionario
-- respondido: se houver qualquer resposta, o rollback aborta em vez de apagar
-- o que o fornecedor escreveu. A coluna tambem nao e dropada (regra do projeto:
-- nada de dado de negocio some por rollback); fica vazia e sem uso.
begin;

do $guarda$
declare
  v_linhas bigint;
begin
  if to_regclass('public.sourcing_responses') is null then
    raise notice 'sourcing_responses nao existe: nada a desfazer';
    return;
  end if;

  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'sourcing_responses'
                and column_name = 'respostas') then
    execute 'select count(*) from public.sourcing_responses where respostas is not null and respostas <> ''{}''::jsonb'
      into v_linhas;
    if v_linhas > 0 then
      raise exception 'sourcing_responses tem % resposta(s) de fornecedor: desfazer apagaria o que ele enviou. Decida antes.', v_linhas;
    end if;
  end if;
end
$guarda$;

-- A assinatura tem de bater com a da migration: portal_enviar_proposta e
-- (uuid, jsonb, jsonb, text, boolean). Com (uuid, jsonb) o revoke e o drop nao
-- achavam a funcao e o desfazer falhava. O `to_regprocedure` devolve nulo quando
-- a funcao nao existe, e ai o execute nao roda: assim o arquivo serve tanto para
-- desfazer de uma base que tem a funcao quanto de uma que nunca a criou.
do $revoga$
begin
  if to_regprocedure('public.portal_enviar_proposta(uuid,jsonb,jsonb,text,boolean)') is not null then
    execute 'revoke execute on function public.portal_enviar_proposta(uuid,jsonb,jsonb,text,boolean) from authenticated, anon';
  end if;
  if to_regprocedure('public.portal_recusar(uuid,text)') is not null then
    execute 'revoke execute on function public.portal_recusar(uuid,text) from authenticated, anon';
  end if;
end
$revoga$;

drop function if exists public.portal_enviar_proposta(uuid, jsonb, jsonb, text, boolean);
drop function if exists public.portal_recusar(uuid, text);

delete from public.security_definer_baseline
 where function_signature in ('public.portal_enviar_proposta(uuid,jsonb,jsonb,text,boolean)',
                              'public.portal_recusar(uuid,text)');

commit;
