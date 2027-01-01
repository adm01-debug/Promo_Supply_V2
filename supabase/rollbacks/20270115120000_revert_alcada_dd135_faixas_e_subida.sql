-- Rollback de 20270115120000_alcada_dd135_faixas_e_subida.sql
-- Rodar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>
-- (sem begin/commit no arquivo: quem aplica embrulha; a prova roda dentro da transacao unica)
-- Devolve approval_rules ao que a migration leu em producao (01/01/2027): faixas ativas com
-- escalacao_automatica=false e escalacao_para=null; aprovadores, prazos e nomes intactos.
update public.approval_rules
   set escalacao_automatica = false,
       escalacao_para = null,
       updated_at = now()
 where escalacao_para is not null or escalacao_automatica;

-- Regras inativadas por valor_min <= 0 nao voltam (legado que aprova sozinho ate R$ 1.000).
-- Regras inativadas por valor_max <= 2500 eram faixas de auto aprovacao da tela: voltam.
update public.approval_rules
   set ativo = true, updated_at = now()
 where not ativo
   and coalesce(valor_min, 0) > 0
   and valor_max <= 2500
   and valor_max < 999999999;

drop function if exists public.alcada_deve_subir(uuid, timestamptz, uuid);
drop function if exists public.alcada_papel_do_destino(numeric, numeric);
drop function if exists public.alcada_papel_da_faixa(numeric, numeric);
drop function if exists public.alcada_destino_por_papel(text);

