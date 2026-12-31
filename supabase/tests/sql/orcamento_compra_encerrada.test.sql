-- Compra encerrada com menos pecas devolve a sobra (usa os ajudantes de
-- orcamento_reserva_consumo.test.sql; rodado por orcamento_reserva_consumo.sh).
\set ON_ERROR_STOP on

\echo '== compra encerrada: a reserva segue o valor devido'
SELECT t.cc('CE', 10000) AS ce \gset
SELECT t.sol(:'ce', 1000) AS s1 \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s1';
SELECT t.ped(:'s1', 1000) AS p1 \gset
SELECT t.confere('antes de encerrar reserva o total', :'ce', 1000, 0);
UPDATE public.pedidos SET valor_devido = 700 WHERE id = :'p1';
SELECT t.confere('encerrada com menos pecas devolve 300', :'ce', 700, 0);

SELECT t.lancamentos() AS antes \gset
SELECT public.orcamento_sincronizar('solicitacao', :'s1');
SELECT t.exige('conciliar de novo nao lanca nada', t.lancamentos() = :antes);

\echo '== desconto de ocorrencia depois do encerramento'
UPDATE public.pedidos SET valor_devido = 650 WHERE id = :'p1';
SELECT t.confere('desconto devolve mais 50', :'ce', 650, 0);
UPDATE public.pedidos SET valor_devido = 700 WHERE id = :'p1';
SELECT t.confere('desconto tirado volta a reservar', :'ce', 700, 0);

\echo '== pagamento depois do encerramento'
SELECT t.parcela(:'p1', 1, 700) AS a1 \gset
SET request.jwt.claims = '{"role":"service_role"}';
SELECT t.finance(gen_random_uuid(), :'p1', 1, 700);
RESET request.jwt.claims;
SELECT t.confere('pago o devido: nada fica preso', :'ce', 0, 700);

\echo '== pago mais do que o devido, e nenhuma peca aprovada'
SELECT t.cc('CF', 10000) AS cf \gset
SELECT t.sol(:'cf', 1000) AS s2 \gset
UPDATE public.solicitacoes SET status = 'aprovada' WHERE id = :'s2';
SELECT t.ped(:'s2', 1000) AS p2 \gset
SELECT t.parcela(:'p2', 1, 500) AS a2 \gset
SET request.jwt.claims = '{"role":"service_role"}';
SELECT t.finance(gen_random_uuid(), :'p2', 1, 500);
RESET request.jwt.claims;
SELECT t.confere('metade paga', :'cf', 500, 500);
UPDATE public.pedidos SET valor_devido = 0 WHERE id = :'p2';
SELECT t.confere('devido zero libera tudo; o pago continua consumido', :'cf', 0, 500);
