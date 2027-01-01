-- DD-135 (decisao do dono, 31/12): faixa de aprovacao de compra por papel.
--
--   ate R$ 2.500           passa sozinha (nenhuma regra de aprovacao)
--   R$ 2.500,01 a 10.000   Coordenador de Compras, sobe ao Diretor em 4h
--   R$ 10.000,01 a 50.000  Coordenador + Diretor, sobe ao socio em 12h
--   acima de R$ 50.000     Diretora Financeira, sem subida
--
-- Estado real em producao quando esta migration foi escrita (conferido por
-- REST em 31/12/2026, somente leitura): as tres regras ativas NAO tem
-- `escalacao_automatica` nem `escalacao_para`, e as tres apontam para a MESMA
-- pessoa (Joaquim, conta adm01 - aprovador interino). Resultado: 294 workflows
-- pendentes com etapa vencida, 294 lembretes enviados e ZERO escalonamentos.
-- A edge `check-approval-escalations` roda a cada minuto e nao sobe ninguem
-- porque `index.ts:78` exige `escalacao_automatica && escalacao_para`.
--
-- Aqui so se LIGA a escalonacao e se grava o DESTINO POR PAPEL. O destino sai
-- do papel (`app_role`), nunca de e-mail inventado: `coordinator` para as duas
-- faixas intermediarias, `admin` para a subida final. Em 31/12 nao existe
-- nenhum usuario com papel `coordinator`, entao as duas faixas ficam sem
-- destino e continuam apenas lembrando - que e o comportamento correto:
-- subir para o proprio aprovador nao escala nada (DD-135).
--
-- Nao altera aprovadores, faixas, prazos nem criacao automatica: a decisao de
-- quem aprova continua sendo da tela de Matriz de Alcada.
--
-- Desfazer: supabase/rollbacks/20270112120000_revert_alcada_escalacao_por_papel_dd135.sql
begin;

-- 1) Um destino por papel, resolvido no momento de ligar. `null` quando o
--    papel ainda nao tem usuario com perfil ativo - e nesse caso a faixa segue
--    so lembrando, em vez de escalar para alguem inventado.
create or replace function public.alcada_destino_por_papel(p_papel public.app_role)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select ur.user_id
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
   where ur.role = p_papel
   order by ur.created_at asc nulls last, ur.user_id asc
   limit 1
$$;

revoke all on function public.alcada_destino_por_papel(public.app_role) from public;
revoke all on function public.alcada_destino_por_papel(public.app_role) from anon;
grant execute on function public.alcada_destino_por_papel(public.app_role) to authenticated, service_role;

comment on function public.alcada_destino_por_papel(public.app_role) is
  'DD-135: primeiro usuario ativo (com perfil) do papel informado. NULL quando o papel ainda nao tem ninguem - a faixa entao apenas lembra, nunca escala para aprovador inventado nem para o proprio aprovador da etapa.';

-- 2) Faixa do dono (DD-135) derivada do VALOR da regra, nunca do nome: nome de
--    regra e texto livre e muda de pessoa para pessoa.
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

revoke all on function public.alcada_papel_da_faixa(numeric, numeric) from public;
grant execute on function public.alcada_papel_da_faixa(numeric, numeric) to authenticated, service_role;

comment on function public.alcada_papel_da_faixa(numeric, numeric) is
  'DD-135: papel que sobe a aprovacao quando o prazo vence. NULL para a faixa ate R$ 2.500 (passa sozinha) - e NULL de proposito deixa a regra apenas lembrando.';

-- 3) Liga a escalonacao e grava o destino por papel. `escalacao_para is null`
--    nao sobrescreve destino ja configurado na tela; `is distinct from
--    aprovador` impede subir para quem ja aprova a faixa (caso do Joaquim
--    interino, que e exatamente o que a DD-135 mandou nao fazer).
--
--    Sem usuario no papel de destino a faixa NAO e ligada: `check-approval-
--    escalations/index.ts:92` desfaz o escalonamento quando `escalacao_para` e
--    nulo, entao ligar a chave sozinha deixaria a faixa com a chave ligada e o
--    comportamento antigo - estado mentiroso na tela. Sem destino ela apenas
--    lembra, e o aviso do passo 4 diz o que falta.
update public.approval_rules r
   set escalacao_automatica = true,
       escalacao_para = public.alcada_destino_por_papel(public.alcada_papel_da_faixa(r.valor_min, r.valor_max)),
       updated_at = now()
 where r.ativo
   and r.escalacao_para is null
   and public.alcada_destino_por_papel(public.alcada_papel_da_faixa(r.valor_min, r.valor_max)) is not null
   and public.alcada_destino_por_papel(public.alcada_papel_da_faixa(r.valor_min, r.valor_max))
       is distinct from (r.aprovadores -> 0 ->> 'user_id')::uuid;

-- 4) Aviso explicito para o que NAO pode ser ligado hoje, para o operador nao
--    achar que a DD-135 ficou inteira no banco.
do $aviso$
declare
  v_sem_destino int;
begin
  select count(*) into v_sem_destino
    from public.approval_rules
   where ativo
     and public.alcada_papel_da_faixa(valor_min, valor_max) is not null
     and not escalacao_automatica;

  if v_sem_destino > 0 then
    raise warning 'DD-135 parcial: % faixa(s) ficaram sem escalonamento porque nao ha usuario no papel de destino ou o destino seria o proprio aprovador. Elas apenas lembram. Cadastre o usuario do papel (coordinator/admin) para a subida por prazo valer.', v_sem_destino;
  end if;
end
$aviso$;

commit;
