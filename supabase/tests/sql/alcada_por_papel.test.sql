-- Alcada de compra por papel (20270111173000): faixas, quem decide, subida por prazo e a trava de "aprovada".
-- Roda sobre o banco com todas as migrations: psql -v ON_ERROR_STOP=1 -Atq -f ...  Dado simulado; desfaz tudo no fim.
-- Saida: "ok   ..." por caso que passou e "FALHA ..." por caso que nao passou.
begin;
set local session_replication_role = replica;
-- Os dados desta prova somem no rollback, mas uma rodada anterior interrompida pode ter deixado o que a
-- migration criou (organizacao _p1, tenants, regras f1/f2/f3). Limpa antes, senao a chave unica trava tudo.
delete from public.approval_rules where tenant_id in ('b1b00000-0000-4000-8000-000000000001', 'b1b00000-0000-4000-8000-000000000002');
delete from public.user_tenants where tenant_id in ('b1b00000-0000-4000-8000-000000000001', 'b1b00000-0000-4000-8000-000000000002');
delete from public.profiles where email like '%@prova.invalid';
delete from public.tenants where id in ('b1b00000-0000-4000-8000-000000000001', 'b1b00000-0000-4000-8000-000000000002');
delete from public.organizations where id in ('a1a00000-0000-4000-8000-000000000001', 'a1a00000-0000-4000-8000-000000000002');
delete from auth.users where email like '%@prova.invalid';
create temp table g (nome text primary key, id uuid default gen_random_uuid());
insert into g (nome) values ('interino'), ('coordenador'), ('diretor1'), ('diretor2'), ('comprador'), ('admin'), ('de_fora'), ('delegado'), ('financeira');
grant select on g to public;
insert into public.organizations (id, name, slug) values ('a1a00000-0000-4000-8000-000000000001', '_p1', '_p1'), ('a1a00000-0000-4000-8000-000000000002', '_p2', '_p2');
insert into public.tenants (id, name, slug, organization_id) values ('b1b00000-0000-4000-8000-000000000001', '_p1', '_p1', 'a1a00000-0000-4000-8000-000000000001'),
  ('b1b00000-0000-4000-8000-000000000002', '_p2', '_p2', 'a1a00000-0000-4000-8000-000000000002');
insert into auth.users (id, email) select id, nome || '@prova.invalid' from g;
insert into public.profiles (id, user_id, full_name, email, tenant_id, current_organization_id)
  select gen_random_uuid(), id, nome, nome || '@prova.invalid', case nome when 'de_fora' then 'b1b00000-0000-4000-8000-000000000002' else 'b1b00000-0000-4000-8000-000000000001' end::uuid,
         case nome when 'de_fora' then 'a1a00000-0000-4000-8000-000000000002' else 'a1a00000-0000-4000-8000-000000000001' end::uuid from g;
insert into public.user_tenants (user_id, tenant_id, role, is_default)
  select id, case nome when 'de_fora' then 'b1b00000-0000-4000-8000-000000000002' else 'b1b00000-0000-4000-8000-000000000001' end::uuid, 'buyer', true from g;
insert into public.user_roles (user_id, role) select id, (case nome when 'interino' then 'admin' when 'admin' then 'admin' when 'de_fora' then 'diretor' else 'buyer' end)::public.app_role from g;
-- escalacao_papel e criada pela propria migration e nao roda sob "replica" (ALTER TABLE com ADD COLUMN nao passa);
-- a coluna ja existe aqui porque o banco de ensaio aplica as migrations antes do teste.
insert into public.approval_rules (nome, valor_min, valor_max, tempo_limite_horas, ativo, prioridade, organization_id, tenant_id, aprovadores)
  select x.nome, x.de, x.ate, x.h, true, 10, 'a1a00000-0000-4000-8000-000000000001', 'b1b00000-0000-4000-8000-000000000001', x.quem
    from (select id i from g where nome = 'interino') j, (select id f from g where nome = 'financeira') k,
         lateral (values ('f1', 2500.01, 10000, 4, 'diretor', jsonb_build_array(jsonb_build_object('ordem', 1, 'papel', 'coordinator', 'user_id', j.i))),
                         ('f2', 10000.01, 50000, 12, 'diretor', jsonb_build_array(jsonb_build_object('ordem', 1, 'papel', 'coordinator', 'user_id', j.i), jsonb_build_object('ordem', 2, 'papel', 'diretor', 'user_id', j.i))),
                         ('f3', 50000.01, 999999999, 24, null, jsonb_build_array(jsonb_build_object('ordem', 1, 'papel', 'diretora_financeira', 'user_id', k.f)))) x(nome, de, ate, h, sobe, quem);
-- a faixa f2 nasce com a lista de aprovadores em TEXTO, como esta na producao: a migration tem de desembrulhar
-- sozinha e nao pode parar o ensaio com "faixa sem papel".
update public.approval_rules set aprovadores = to_jsonb(aprovadores::text) where nome = 'f2' and tenant_id = 'b1b00000-0000-4000-8000-000000000001';
insert into public.tarefa_feriados (data, nome) select '2026-12-25', '_prova' where not exists (select 1 from public.tarefa_feriados);
set local session_replication_role = origin;

create function pg_temp.ok(caso text, passou boolean, obs text default null) returns text language sql as
$$ select case when coalesce(passou, false) then 'ok   ' else 'FALHA ' end || caso || coalesce(' :: ' || obs, '') $$;
-- A tabela de nomes e do pg_temp: fora dele (numa funcao que le public.notifications) ela nao seria vista.
create function pg_temp.id(n text) returns uuid language sql as $$ select id from pg_temp.g where nome = n $$;
create function pg_temp.nome(u uuid) returns text language sql as $$ select nome from pg_temp.g where id = coalesce((select user_id from public.profiles where profiles.id = u), u) $$;
-- Como a API: identidade no JWT e papel authenticated.
create function pg_temp.api(quem text, q text) returns text language plpgsql as $$
declare n bigint; r text;
begin
  -- auth.uid()/auth.role() leem tambem o nome antigo (singular), que vence sobre o atual. Semeia os dois.
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(quem), 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', pg_temp.id(quem)::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('role', 'authenticated', true);
  begin execute q; get diagnostics n = row_count; if n is null then n := 0; end if; r := 'ok ' || n;
  exception when others then r := sqlstate || ' ' || sqlerrm; end;
  perform set_config('role', 'none', true);
  if coalesce(current_setting('request.jwt.claims', true), '') = '' then r := r || ' (perdeu a sessao)'; end if;
  perform set_config('request.jwt.claims', '', true);
  -- auth.uid()/auth.role() leem tambem o nome antigo. Se ele ficou escrito na sessao (rodada anterior do
  -- ensaio), vence sobre o nome atual e o pedido vai sem identidade. Em producao esse nome nunca e escrito.
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);
  return r;
end $$;
create function pg_temp.pede(ref text, valor numeric, quem text default 'comprador') returns text language sql as $$
  select pg_temp.api(quem, format('insert into public.solicitacoes (titulo, tipo, status, prioridade, quantidade, valor_estimado, solicitante_id, tenant_id, organization_id)
    values (%L, ''material'', ''pendente'', ''media'', 1, %s, %L, ''b1b00000-0000-4000-8000-000000000001'', ''a1a00000-0000-4000-8000-000000000001'')', ref, coalesce(valor::text, 'null'), pg_temp.id(quem))) $$;
create function pg_temp.sol(ref text) returns uuid language sql as $$ select id from public.solicitacoes where titulo = ref $$;
create function pg_temp.st(ref text) returns text language sql as $$ select status from public.solicitacoes where titulo = ref $$;
-- O fluxo aberto (ou o ultimo) em uma linha: situacao, etapa atual e as etapas "papel:pessoa:situacao".
create function pg_temp.fluxo(ref text) returns text language sql as $$
  select w.status || ' ' || w.etapa_atual || ' [' || coalesce(string_agg(coalesce(e.papel, '-') || ':' || pg_temp.nome(e.aprovador_id) || ':' || e.status, ' ' order by e.etapa), '') || ']'
    from public.approval_workflows w left join public.approval_steps e on e.workflow_id = w.id
   where w.id = (select x.id from public.approval_workflows x where x.solicitacao_id = pg_temp.sol(ref) order by (x.status = 'pending') desc, x.created_at desc, x.ctid desc limit 1)
   group by w.id $$;
create function pg_temp.decide(quem text, ref text, como text default 'approved') returns text language sql as $$
  select pg_temp.api(quem, format('update public.approval_steps set status = %L, aprovador_efetivo_id = %L, comentario = ''x'', decidido_em = now()
    where id = (select e.id from public.approval_steps e join public.approval_workflows w on w.id = e.workflow_id
                                          where w.solicitacao_id = %L and w.status = ''pending'' and e.etapa = w.etapa_atual)', como, pg_temp.id(quem), pg_temp.sol(ref))) $$;
create function pg_temp.vence(ref text) returns int language sql as $$
  with u as (
   update public.approval_steps e set prazo_limite = now() - interval '1 minute' from public.approval_workflows w
    where w.id = e.workflow_id and w.solicitacao_id = pg_temp.sol(ref) and w.status = 'pending' and e.etapa = w.etapa_atual
      and e.status = 'pending' returning e.id)
  select count(*)::int from u $$;
create function pg_temp.desvence(ref text) returns void language sql as $$
  update public.approval_steps e set prazo_limite = public.tarefas_prazo_horas_uteis(now(), 4) from public.approval_workflows w
   where w.id = e.workflow_id and w.solicitacao_id = pg_temp.sol(ref) and e.status = 'pending' $$;
-- user_roles tem chave unica por usuario: o papel que a abertura do teste deu (buyer) e trocado, nao somado.
create function pg_temp.papel(quem text, p text) returns void language sql as $$ delete from public.user_roles where user_id = pg_temp.id(quem); insert into public.user_roles (user_id, role) values (pg_temp.id(quem), p::public.app_role) $$;
create function pg_temp.valor(ref text) returns numeric language sql as $$ select valor_estimado from public.solicitacoes where id = pg_temp.sol(ref) $$;
create function pg_temp.num(ref text) returns text language sql as $$ select numero from public.solicitacoes where titulo = ref order by created_at desc, ctid desc limit 1 $$;
create function pg_temp.avisados(ref text, assunto text) returns text language sql as $$
  select coalesce(string_agg(distinct pg_temp.nome(n.user_id), ',' order by pg_temp.nome(n.user_id)), '') from public.notifications n
   where n.message like '%' || pg_temp.num(ref) || '%' and n.title like assunto || '%' $$;
-- Uma chamada do gatilho avisa a etapa e, no mesmo comando, chega o insert da cotacao: o snapshot vira antes de o
-- mesmo INSERT ler public.notifications, e o aviso "sumiria" sem nenhum erro. A tabela tem de estar marcada
-- VOLATILE (padrao) para o comando seguinte enxergar o proprio aviso.
create function pg_temp.aviso_visivel(ref text, assunto text) returns text language sql as $$
  select n.title || ' | ' || n.message from public.notifications n
   where n.message like '%' || pg_temp.num(ref) || '%' and n.title like assunto || '%' limit 1 $$;

-- A. Faixas, ainda sem titular: decide a pessoa interina ------------------------------------------------------------
select pg_temp.ok('A ' || v.ref || ' entra', pg_temp.pede(v.ref, v.valor) = 'ok 1') from (values ('A2500', 2500), ('A2500,01', 2500.01), ('A10000', 10000), ('A10000,01', 10000.01), ('A50000', 50000), ('A50000,01', 50000.01)) v(ref, valor);
select pg_temp.ok('R$ 2.500,00 passa sozinha, sem fluxo', pg_temp.st('A2500') = 'aprovada' and pg_temp.fluxo('A2500') is null, pg_temp.fluxo('A2500'));
select pg_temp.ok('R$ 2.500,01 e R$ 10.000,00: coordenador, na falta dele a interina', pg_temp.fluxo('A2500,01') = 'pending 1 [coordinator:interino:pending]' and pg_temp.fluxo('A10000') = 'pending 1 [coordinator:interino:pending]', pg_temp.fluxo('A10000'));
-- Ainda sem ninguem com o papel "coordenador": decide a interina escrita na regra. As duas etapas da f2 (coordenador
-- e diretor) ficam com ela e, por ser a mesma pessoa, valem como uma so etapa: a mesma pessoa nao decide duas vezes.
-- O administrador nao vira "diretor" pelos outros: nesta faixa ele nao tem papel, entao fica fora.
select pg_temp.ok('R$ 10.000,01 e R$ 50.000,00: a mesma pessoa nao decide duas vezes', pg_temp.fluxo('A10000,01') = 'pending 1 [coordinator:interino:pending]' and pg_temp.fluxo('A50000') = 'pending 1 [coordinator:interino:pending]', pg_temp.fluxo('A50000'));
select pg_temp.ok('R$ 50.000,01: so a Diretora Financeira', pg_temp.fluxo('A50000,01') = 'pending 1 [diretora_financeira:financeira:pending]', pg_temp.fluxo('A50000,01'));
select pg_temp.ok('quem decide e avisado', pg_temp.avisados('A10000', 'Compra espera') = 'interino', pg_temp.avisados('A10000', 'Compra espera'));
-- Aviso que vence junto com a compra e mais novo que o snapshot do comando: o prazo muda num comando e a rotina
-- roda no seguinte, como acontece com o agendador.
select pg_temp.vence('A10000');
select pg_temp.ok('vencida sem ninguem acima: nao sobe', public.alcada_subir_vencidas()::jsonb = '{"subiram":0,"sem_para_quem":1,"falhas":0}');
select pg_temp.ok('avisa a gestao, uma vez so', pg_temp.avisados('A10000', 'Aprovação vencida, sem para quem subir') = 'admin,interino' and public.alcada_subir_vencidas()::jsonb = '{"subiram":0,"sem_para_quem":0,"falhas":0}', pg_temp.avisados('A10000', 'Aprovação vencida'));
-- A10000 fica vencida de proposito (ninguem acima); devolve o prazo para nao contaminar o "no prazo" do bloco C.
select pg_temp.desvence('A10000');
-- Aqui a prova devolve o dado que a propria limpanca de abertura tirou: a faixa f1 nasce sem papel de subida.
-- O bloco A exige a faixa sem papel de subida: a migration tira o papel das que nao tem aprovador fixo.
update public.approval_rules set escalacao_papel = null where tenant_id = 'b1b00000-0000-4000-8000-000000000001';
-- O B volta o valor que a migration poe em producao (faixa com aprovador fixo e ate 50 mil sobe para o diretor).
update public.approval_rules set escalacao_papel = 'diretor' where tenant_id = 'b1b00000-0000-4000-8000-000000000001';

-- B. Com os titulares ------------------------------------------------------------------------------------------------
-- O administrador deixou de ser titular do papel 'coordinator' quando o coordenador ganhou o papel: ele continua
-- administrador, e administrador e socorro da faixa sem papel, nao aprovador das etapas de papel.
select pg_temp.papel('coordenador', 'coordinator'), pg_temp.papel('diretor1', 'diretor'), pg_temp.papel('diretor2', 'diretor');
-- Daqui em diante quem tem o papel e o titular: tira a pessoa escrita na regra, senao ela vence o papel.
-- Pela pessoa escrita na regra so vale a etapa cujo papel nao existe em app_role (a Diretora Financeira):
-- nas etapas de papel que existe (coordinator, diretor) quem decide tem o papel, e nao quem esta na lista.
update public.approval_rules set escalacao_papel = 'diretor', aprovadores = (select jsonb_agg(case when x ->> 'papel' = 'diretora_financeira' then x else x - 'user_id' end order by ord) from jsonb_array_elements((aprovadores #>> '{}')::jsonb) with ordinality t(x, ord))
 where tenant_id = 'b1b00000-0000-4000-8000-000000000001';
select pg_temp.pede(v.ref, v.valor) from (values ('B1', 5000), ('B2', 20000), ('B3', 90000), ('B4', 5000), ('B5', 20000), ('B6', 20000), ('B7', 5000), ('B8', 20000)) v(ref, valor);
select pg_temp.ok('B entra', pg_temp.fluxo('B1') is not null and pg_temp.fluxo('B8') is not null, pg_temp.fluxo('B1') || ' / ' || pg_temp.fluxo('B8'));
select pg_temp.ok('ate 10 mil: o coordenador', pg_temp.fluxo('B1') = 'pending 1 [coordinator:coordenador:pending]', pg_temp.fluxo('B1'));
select pg_temp.ok('ate 50 mil: coordenador e depois diretor', pg_temp.fluxo('B2') ~ '^pending 1 \[coordinator:coordenador:pending diretor:diretor[[:digit:]]:pending\]$', pg_temp.fluxo('B2'));
select pg_temp.ok('quem ganhou o papel depois decide o fluxo que ja estava aberto', pg_temp.decide('coordenador', 'A2500,01') = 'ok 1' and pg_temp.st('A2500,01') = 'aprovada', pg_temp.fluxo('A2500,01'));
select pg_temp.ok(q || ' nao decide pelo coordenador', r not like 'ok 1%', r) from (values ('comprador'), ('admin'), ('diretor1'), ('de_fora')) x(q), lateral pg_temp.decide(q, 'B1') r;
select pg_temp.ok('coordenador nao decide pela Diretora Financeira', r like '42501%Diretora Financeira', r) from pg_temp.decide('coordenador', 'B3') r;
select pg_temp.ok('nem o administrador', r not like 'ok 1%', r) from pg_temp.decide('admin', 'B3') r;
select pg_temp.ok('nada disso mudou os fluxos', pg_temp.fluxo('B1') = 'pending 1 [coordinator:coordenador:pending]' and pg_temp.fluxo('B3') = 'pending 1 [diretora_financeira:financeira:pending]');
select pg_temp.ok('coordenador aprova: a compra ate 10 mil fica aprovada', pg_temp.decide('coordenador', 'B1') = 'ok 1' and pg_temp.st('B1') = 'aprovada' and pg_temp.fluxo('B1') like 'approved%', pg_temp.fluxo('B1'));
select pg_temp.ok('ate 50 mil, so a primeira nao basta', pg_temp.decide('coordenador', 'B2') = 'ok 1' and pg_temp.st('B2') = 'pendente' and pg_temp.fluxo('B2') like 'pending 2%', pg_temp.fluxo('B2'));
-- Todos os titulares da etapa (o papel e quem tem) sao avisados.
select pg_temp.ok('o diretor e avisado na vez dele', pg_temp.avisados('B2', 'Compra espera') = 'coordenador,diretor1,diretor2', pg_temp.avisados('B2', 'Compra espera'));
select pg_temp.ok('o prazo do diretor comeca na vez dele', count(*) = 1 and bool_and(e.prazo_limite = public.tarefas_prazo_horas_uteis(now(), 12))) from public.approval_steps e join public.approval_workflows w on w.id = e.workflow_id where w.solicitacao_id = pg_temp.sol('B2') and e.etapa = 2;
select pg_temp.ok('coordenador nao decide a etapa do diretor', r like '42501%Diretor', r) from pg_temp.decide('coordenador', 'B2') r;
select pg_temp.ok('o outro diretor tambem decide, e a compra e aprovada', pg_temp.decide(case when pg_temp.fluxo('B2') like '%diretor1%' then 'diretor2' else 'diretor1' end, 'B2') = 'ok 1' and pg_temp.st('B2') = 'aprovada', pg_temp.fluxo('B2'));
select pg_temp.ok('Diretora Financeira aprova acima de 50 mil, basta ela', pg_temp.decide('financeira', 'B3') = 'ok 1' and pg_temp.st('B3') = 'aprovada', pg_temp.fluxo('B3'));
select pg_temp.ok('recusa encerra tudo', pg_temp.decide('coordenador', 'B8', 'rejected') = 'ok 1' and pg_temp.st('B8') = 'rejeitada' and pg_temp.fluxo('B8') ~ '^rejected .*rejected .*skipped', pg_temp.fluxo('B8'));

-- C. Subida por prazo ------------------------------------------------------------------------------------------------
select pg_temp.ok('no prazo nao sobe', public.alcada_subir_vencidas()::jsonb ->> 'subiram' = '0');
select pg_temp.vence('B4'), pg_temp.vence('B5');
-- A rodada anterior (A10000) ja gastou o "ninguem acima" desta faixa: a subida e uma vez so por fluxo.
select pg_temp.ok('vencidas sobem', r::jsonb = '{"subiram":2,"sem_para_quem":0,"falhas":0}', r::text) from public.alcada_subir_vencidas() r;
select pg_temp.ok('ate 10 mil: sobe ao diretor', pg_temp.fluxo('B4') ~ '^pending 2 \[coordinator:coordenador:(skipped|approved|rejected) diretor:diretor[[:digit:]]:pending\]$', pg_temp.fluxo('B4'));
select pg_temp.ok('ate 50 mil: uma resposta de diretor basta', pg_temp.fluxo('B5') ~ '^pending 2 \[coordinator:coordenador:(skipped|approved|rejected) diretor:diretor[[:digit:]]:pending\]$', pg_temp.fluxo('B5'));
select pg_temp.ok('os dois diretores sao avisados', pg_temp.avisados('B5', 'Compra subiu') = 'diretor1,diretor2', pg_temp.avisados('B5', 'Compra subiu'));
select pg_temp.ok('coordenador perdeu a vez', r like '42501%', r) from pg_temp.decide('coordenador', 'B4') r;
select pg_temp.ok('vale o primeiro que responde', pg_temp.decide('diretor2', 'B5') = 'ok 1' and pg_temp.st('B5') = 'aprovada', pg_temp.fluxo('B5'));
select pg_temp.ok('o segundo ja nao muda nada', pg_temp.decide('diretor1', 'B5') = 'ok 0' and pg_temp.st('B5') = 'aprovada');
select pg_temp.ok('nao sobe duas vezes', r::jsonb ->> 'subiram' = '0', r::text) from (select pg_temp.vence('B4')) x, lateral public.alcada_subir_vencidas() r;
select pg_temp.decide('coordenador', 'B6'), pg_temp.vence('B6');
select pg_temp.ok('diretor que nao responde: os dois sao avisados, sem etapa nova', r::jsonb ->> 'subiram' = '1' and pg_temp.fluxo('B6') ~ '^pending 2 \[coordinator:coordenador:approved diretor:diretor[[:digit:]]:pending\]$' and pg_temp.avisados('B6', 'Compra subiu') = 'diretor1,diretor2', pg_temp.fluxo('B6')) from public.alcada_subir_vencidas() r;
select pg_temp.ok('prazo em hora util: 4 h a partir de sexta 16h vence segunda 10h', public.tarefas_prazo_horas_uteis('2027-01-15 16:00-03', 4) = '2027-01-18 10:00-03');

-- D. Quem pede nao decide ----------------------------------------------------------------------------------------------

-- Quem pede a propria compra nao decide: a etapa do papel vai para a outra pessoa (a interina da regra).
-- A regra do bloco anterior tirou a pessoa escrita de todo papel que existe em app_role; a prova devolve a
-- interina da faixa f1, que e o caminho que sobra quando quem tem o papel e o proprio autor do pedido.
update public.approval_rules set aprovadores = jsonb_build_array(jsonb_build_object('ordem', 1, 'papel', 'coordinator', 'user_id', j.i))
  from (select id i from g where nome = 'interino') j
 where nome = 'f1' and tenant_id = 'b1b00000-0000-4000-8000-000000000001';
select pg_temp.ok('D entra', pg_temp.pede('D1', 5000, 'coordenador') = 'ok 1');
select pg_temp.ok('coordenador pede: a etapa vai a outra pessoa', pg_temp.fluxo('D1') = 'pending 1 [coordinator:interino:pending]', pg_temp.fluxo('D1'));
select pg_temp.ok('e ele nao decide a propria', r not like 'ok 1%', r) from pg_temp.decide('coordenador', 'D1') r;
select pg_temp.ok('interina decide', pg_temp.decide('interino', 'D1') = 'ok 1' and pg_temp.st('D1') = 'aprovada', pg_temp.fluxo('D1'));
insert into public.approval_delegations (delegante_id, delegado_id, data_inicio, data_fim, ativo, tenant_id, organization_id, categorias_permitidas)
  values (pg_temp.id('coordenador'), pg_temp.id('delegado'), now() - interval '1 day', now() + interval '1 day', true, 'b1b00000-0000-4000-8000-000000000001', 'a1a00000-0000-4000-8000-000000000001', '[]');
select pg_temp.ok('quem recebeu a delegacao decide', pg_temp.pede('D2', 5000) = 'ok 1' and pg_temp.decide('delegado', 'D2') = 'ok 1' and pg_temp.st('D2') = 'aprovada', pg_temp.fluxo('D2'));

-- E. O valor muda --------------------------------------------------------------------------------------------------------
create function pg_temp.muda(quem text, ref text, q text) returns text language sql as $$ select pg_temp.api(quem, format('update public.solicitacoes set %s where id = %L', q, pg_temp.sol(ref))) $$;
select pg_temp.ok('E entra', pg_temp.pede(r, v) = 'ok 1') from (values ('E1', 5000), ('E2', 5000), ('E3', 5000), ('E4', 5000)) x(r, v);
select pg_temp.ok('valor que sobe troca a faixa', pg_temp.muda('comprador', 'E1', 'valor_estimado = 60000') = 'ok 1' and pg_temp.fluxo('E1') ~ '^pending 1 \[diretora_financeira:[a-z_]+:pending\]$', pg_temp.fluxo('E1'));
select pg_temp.ok('o fluxo antigo fica guardado como cancelado', count(*) filter (where status = 'cancelled') = 1 and count(*) filter (where status <> 'cancelled') = 1) from public.approval_workflows where solicitacao_id = pg_temp.sol('E1');
select pg_temp.ok('mudar o titulo nao mexe na aprovacao', pg_temp.muda('comprador', 'E2', 'descricao = ''y''') = 'ok 1' and (select count(*) from public.approval_workflows where solicitacao_id = pg_temp.sol('E2')) = 1);
select pg_temp.ok('valor que cai para o piso passa sozinha', pg_temp.muda('comprador', 'E3', 'valor_estimado = 2500') = 'ok 1' and pg_temp.st('E3') = 'aprovada' and pg_temp.fluxo('E3') like 'cancelled%', pg_temp.fluxo('E3'));
select pg_temp.ok('compra cancelada fecha a aprovacao', pg_temp.muda('comprador', 'E4', 'status = ''cancelada''') = 'ok 1' and pg_temp.fluxo('E4') like 'cancelled%', pg_temp.fluxo('E4'));
select pg_temp.ok('recusada que volta abre aprovacao nova', pg_temp.muda('comprador', 'B8', 'status = ''pendente''') = 'ok 1' and pg_temp.fluxo('B8') like 'pending 1%', pg_temp.fluxo('B8'));

-- F. "Aprovada" so com a alcada ----------------------------------------------------------------------------------------------
select pg_temp.ok('F entra', pg_temp.pede(r, v) = 'ok 1') from (values ('F1', 5000), ('F2', null), ('F3', null)) x(r, v);
select pg_temp.ok('pela triagem, o valor abre a alcada', pg_temp.muda('admin', 'F2', 'valor_estimado = 20000') = 'ok 1' and pg_temp.st('F2') ~ '^(pendente|em_cotacao)$' and pg_temp.fluxo('F2') ~ '^pending 1 \[coordinator:coordenador:pending diretor', pg_temp.fluxo('F2'));
set local session_replication_role = replica;
-- A estrutura do sistema vem sem dado; a moeda e pre-requisito da cotacao.
insert into public.currencies (code, name, symbol) values ('BRL', 'Real', 'R$') on conflict (code) do nothing;
insert into public.cotacoes (id, numero, solicitacao_id, tipo, valor_unitario, quantidade, valor_total, status, tenant_id, organization_id) values ('c1c00000-0000-4000-8000-000000000001', '_c1', pg_temp.sol('F3'), 'material', 30000, 1, 30000, 'pendente', 'b1b00000-0000-4000-8000-000000000001', 'a1a00000-0000-4000-8000-000000000001');
set local session_replication_role = origin;
-- A escolha da cotacao nao aprova mais: o valor que faltava entra e a alcada decide.
select pg_temp.ok('escolher a cotacao informa o valor e abre a alcada, sem aprovar', r like 'ok 1%' and pg_temp.st('F3') ~ '^(pendente|em_cotacao)$' and pg_temp.valor('F3') = 30000 and pg_temp.fluxo('F3') ~ '^pending 1 \[coordinator:coordenador:pending diretor:diretor[12]:pending\]$', r || ' ' || coalesce(pg_temp.fluxo('F3'), '-') || ' valor ' || pg_temp.valor('F3'))
  from pg_temp.api('admin', 'select public.selecionar_cotacao_vencedora(''c1c00000-0000-4000-8000-000000000001'', ''_prova'')') r;
-- A transicao antiga aprova a solicitacao quando a unica aprovacao que existe esta aprovada. Sem isso, escolher a
-- cotacao ainda aprovava por fora da alcada: a trava tem de fechar esse caminho.
select pg_temp.ok('a transicao antiga nao aprova por fora da alcada', r like '42501 %alcada: compra de R$ 30.000,00%' and pg_temp.st('F3') = 'pendente', r)
  from pg_temp.api('admin', 'update public.solicitacoes set status = ''aprovada'' where id = ' || quote_literal(pg_temp.sol('F3'))) r;

-- G. O andamento e do sistema ------------------------------------------------------------------------------------------------
select pg_temp.ok('pela API, ' || x.caso, r like '42501%', r)
  from (values ('nao abre fluxo', format('insert into public.approval_workflows (solicitacao_id, status, etapa_atual, total_etapas, valor, tenant_id) values (%L, ''pending'', 1, 1, 5000, ''b1b00000-0000-4000-8000-000000000001'')', pg_temp.sol('F1'))),
               ('nao cria etapa', format('insert into public.approval_steps (workflow_id, etapa, aprovador_id, status, tenant_id) select w.id, 9, %L, ''pending'', w.tenant_id from public.approval_workflows w where w.solicitacao_id = %L', pg_temp.id('admin'), pg_temp.sol('F1'))),
               ('nao apaga fluxo', format('delete from public.approval_workflows where solicitacao_id = %L', pg_temp.sol('F1'))),
               ('nao fecha o fluxo', format('update public.approval_workflows set status = ''approved'' where solicitacao_id = %L', pg_temp.sol('F1'))),
               ('nao muda o prazo', format('update public.approval_steps e set prazo_limite = now() from public.approval_workflows w where w.id = e.workflow_id and w.solicitacao_id = %L', pg_temp.sol('F1'))),
               ('nao toma a etapa de outro', format('update public.approval_steps e set aprovador_efetivo_id = %L from public.approval_workflows w where w.id = e.workflow_id and w.solicitacao_id = %L', pg_temp.id('admin'), pg_temp.sol('F1'))),
               ('nao chama a rotina de subida', 'select public.alcada_subir_vencidas()'), ('nao abre pela funcao', format('select public.alcada_abrir(%L)', pg_temp.sol('F1')))) x(caso, q),
       lateral pg_temp.api('admin', x.q) r;
select pg_temp.ok('o fluxo segue como estava', pg_temp.fluxo('F1') = 'pending 1 [coordinator:coordenador:pending]' and pg_temp.st('F1') = 'pendente', pg_temp.fluxo('F1'));
select pg_temp.ok('comprador nao reprocessa', r like '42501%', r) from pg_temp.api('comprador', 'select public.alcada_reprocessar()') r;

-- H. Pedido que chega de fora e regra que falta --------------------------------------------------------------------------------
insert into public.solicitacoes (titulo, tipo, status, prioridade, quantidade, valor_estimado, tenant_id, external_ref) values ('H1', 'material', 'pendente', 'alta', 1, 7000, 'b1b00000-0000-4000-8000-000000000001', '_h1');
select pg_temp.ok('pedido do servidor tambem passa pela faixa', pg_temp.fluxo('H1') = 'pending 1 [coordinator:coordenador:pending]', pg_temp.fluxo('H1'));
-- A triagem de um pedido que chegou sem valor: o valor fica abaixo do piso (o menor limite das faixas ativas,
-- que conta o valor_min da f2 mesmo sem ninguem nela), entao a compra passa sozinha, com aviso, e nao trava
-- esperando aprovador que nao existe.
set local session_replication_role = replica;
insert into public.solicitacoes (titulo, numero, tipo, status, prioridade, quantidade, tenant_id, external_ref) values ('H2', 'SOL-_PROVA_H2', 'material', 'pendente', 'media', 1, 'b1b00000-0000-4000-8000-000000000001', '_prova_h2');
set local session_replication_role = origin;
select pg_temp.ok('f2 fica sem ninguem', r = 'ok 1', r) from pg_temp.api('admin', format('update public.approval_rules set aprovadores = ''[]''::jsonb where nome = ''f2'' and tenant_id = ''b1b00000-0000-4000-8000-000000000001''')) r;
update public.approval_rules set ativo = false where nome = 'f1' and tenant_id = 'b1b00000-0000-4000-8000-000000000001';
select pg_temp.ok('abaixo do piso, a triagem libera com aviso', pg_temp.muda('admin', 'H2', 'valor_estimado = 2600') = 'ok 1' and pg_temp.st('H2') = 'aprovada'
  and exists (select 1 from public.notifications n join pg_temp.g g on g.id = n.user_id where g.nome = 'admin' and n.title like 'Pedido da triagem liberado%'),
  coalesce(pg_temp.st('H2'),'-'));
select pg_temp.ok('a faixa sem aprovador nao trava a compra', not exists (select 1 from public.approval_workflows w where w.solicitacao_id = pg_temp.sol('H2') and w.status = 'pending'));
