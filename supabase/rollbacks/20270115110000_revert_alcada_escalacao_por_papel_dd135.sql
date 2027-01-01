-- Rollback de 20270115110000_alcada_escalacao_por_papel_dd135.sql
--
-- Devolve approval_rules ao estado real de 31/12/2026 (conferido por REST,
-- somente leitura): `escalacao_automatica = false` e `escalacao_para = null`
-- nas tres faixas ativas. Nao toca em aprovadores, faixas, prazos nem em regra
-- que a tela tenha configurado depois desta migration - so desliga o que ela
-- ligou, e so enquanto o destino ainda for o que ela gravou.
--
-- Rodar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>
begin;

-- 1) Desliga apenas as faixas da DD-135. Se alguem trocou o destino na tela
--    depois, `escalacao_para` deixou de ser o usuario do papel e a linha fica
--    intacta: desfazer nao pode apagar configuracao feita por uma pessoa.
update public.approval_rules r
   set escalacao_automatica = false,
       escalacao_para = null,
       updated_at = now()
 where r.ativo
   and r.escalacao_para is not null
   and r.escalacao_para = public.alcada_destino_por_papel(public.alcada_papel_da_faixa(r.valor_min, r.valor_max));

-- 2) As duas funcoes nasceram nesta migration; fora dela nao tem uso.
drop function if exists public.alcada_papel_da_faixa(numeric, numeric);
drop function if exists public.alcada_destino_por_papel(public.app_role);

commit;
