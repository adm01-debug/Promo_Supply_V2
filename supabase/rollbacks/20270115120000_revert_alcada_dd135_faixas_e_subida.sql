-- Rollback de 20270115120000_alcada_dd135_faixas_e_subida.sql
-- Rodar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>
-- (sem begin/commit no arquivo: quem aplica embrulha; a prova roda dentro da transacao unica)
-- Devolve approval_rules ao que era antes da migration, SO nas regras que a migration
-- mudou e cujos campos (ativo, escalacao_automatica, escalacao_para) ainda estao como ela
-- deixou. Regra criada, trocada ou desativada por uma pessoa na tela depois fica intacta.
-- Sem a copia (por exemplo, migration nunca aplicada), nao mexe em nenhuma regra.

update public.approval_rules r
   set ativo = c.ativo_antes,
       escalacao_automatica = c.escalacao_automatica_antes,
       escalacao_para = c.escalacao_para_antes,
       updated_at = now()
  from public.alcada_dd135_regras_copia c
 where c.id = r.id
   and c.ativo_depois is not null
   and r.ativo is not distinct from c.ativo_depois
   and r.escalacao_automatica is not distinct from c.escalacao_automatica_depois
   and r.escalacao_para is not distinct from c.escalacao_para_depois
   and (r.ativo is distinct from c.ativo_antes
        or r.escalacao_automatica is distinct from c.escalacao_automatica_antes
        or r.escalacao_para is distinct from c.escalacao_para_antes);

drop table if exists public.alcada_dd135_regras_copia;

-- alcada_papel_da_faixa volta ao corpo da 20270115110000 (acima de 50 mil = admin), para o
-- desfazer daquela migration reconhecer o destino admin que ela gravava.
create or replace function public.alcada_papel_da_faixa(p_min numeric, p_max numeric)
returns public.app_role
language sql
immutable
as $$
  select case
           when p_min >= 2500.01 and p_max <= 10000   then 'coordinator'::public.app_role
           when p_min > 10000 and p_max <= 50000      then 'coordinator'::public.app_role
           when p_min > 50000                         then 'admin'::public.app_role
         end
$$;
revoke all on function public.alcada_papel_da_faixa(numeric, numeric) from public, anon;
grant execute on function public.alcada_papel_da_faixa(numeric, numeric) to authenticated, service_role;
comment on function public.alcada_papel_da_faixa(numeric, numeric) is
  'DD-135: papel que sobe a aprovacao quando o prazo vence. NULL para a faixa ate R$ 2.500 (passa sozinha) - e NULL de proposito deixa a regra apenas lembrando.';

drop function if exists public.alcada_deve_subir(uuid, timestamptz, uuid);
drop function if exists public.alcada_papel_do_destino(numeric, numeric);
-- alcada_destino_por_papel e alcada_papel_da_faixa nasceram na 20270115110000 (mesma PR);
-- o desfazer dela cuida das duas.

