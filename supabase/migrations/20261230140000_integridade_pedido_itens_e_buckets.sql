-- Sanidade de `public.pedido_itens` e fechamento dos buckets privados de storage.
--
-- (a) `pedido_itens` guarda o congelamento fiscal do pedido (descricao, codigo, preco, NCM, IPI)
--     e nao tinha NENHUM CHECK: aceitava quantidade 0 ou negativa, valor negativo e `valor_total`
--     que nao bate com `quantidade * valor_unitario`. `pedido_id` tambem era nullable, embora a FK
--     seja ON DELETE CASCADE e item sem pedido nao exista no negocio.
--
-- (b) Os buckets privados `comprovantes`, `documentos` e `fiscal-documents` estavam com
--     `allowed_mime_types` nulo (qualquer tipo entrava) e dois deles sem `file_size_limit`.
--     Cada lista abaixo e o que o proprio codigo ja exige antes de enviar:
--       comprovantes      supabase/functions/eventos-inbox/pagamentoEfetuado.ts:27-30,53 (mime)
--                         e :22 LIMITE_BYTES = 10 MB
--       fiscal-documents  src/pages/documentos/DocumentosFiscais.tsx:157,410 (pdf/imagem),
--                         supabase/functions/process-invoice-idp/index.ts:17 MAX_FILE_BYTES = 10 MB
--       documentos        src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:560
--                         (image/*,.pdf,.doc,.docx,.xls,.xlsx), src/lib/devolucaoFotos.ts:16
--                         (image/*), src/pages/qualificacao/documentoQualificacao.ts:35
--                         (.pdf,.png,.jpg,.jpeg,.webp)
--     `tarefas-anexos` fica como esta: a tela nao filtra tipo (PainelColaboracao.tsx:208-219) e o
--     adapter grava `application/octet-stream` quando o navegador nao informa o tipo
--     (supabaseTarefasPainel.ts:88) — allowlist ali recusaria envio que hoje funciona.

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.pedido_itens'::regclass and conname = 'pedido_itens_quantidade_positiva'
  ) then
    alter table public.pedido_itens
      add constraint pedido_itens_quantidade_positiva check (quantidade > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.pedido_itens'::regclass and conname = 'pedido_itens_valor_unitario_nao_negativo'
  ) then
    alter table public.pedido_itens
      add constraint pedido_itens_valor_unitario_nao_negativo check (valor_unitario >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.pedido_itens'::regclass and conname = 'pedido_itens_valor_total_nao_negativo'
  ) then
    alter table public.pedido_itens
      add constraint pedido_itens_valor_total_nao_negativo check (valor_total >= 0);
  end if;

  -- Arredondado a 2 casas: o total gravado tem de ser o produto do que foi congelado.
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.pedido_itens'::regclass and conname = 'pedido_itens_total_bate_com_unitario'
  ) then
    alter table public.pedido_itens
      add constraint pedido_itens_total_bate_com_unitario
      check (round(valor_total::numeric, 2) = round((quantidade * valor_unitario)::numeric, 2));
  end if;
end $$;

-- `pedido_id` so vira NOT NULL se nao houver orfa; dado existente nao e corrigido aqui.
do $$
begin
  if exists (select 1 from public.pedido_itens where pedido_id is null) then
    raise notice 'pedido_itens.pedido_id continua nullable: existe item sem pedido';
  else
    alter table public.pedido_itens alter column pedido_id set not null;
  end if;
end $$;

do $$
begin
  if to_regclass('storage.buckets') is null then
    return;
  end if;

  update storage.buckets
    set allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg'],
        file_size_limit = 10485760
  where id = 'comprovantes';

  update storage.buckets
    set allowed_mime_types = array['application/pdf', 'image/*'],
        file_size_limit = 10485760
  where id = 'fiscal-documents';

  update storage.buckets
    set allowed_mime_types = array[
      'image/*',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
  where id = 'documentos';
end $$;

-- Prova do que esta migration mudou.
do $$
declare
  v_checks int;
  v_orfas int;
  v_not_null boolean;
  v_abertos text;
begin
  select count(*) into v_checks
    from pg_constraint
   where conrelid = 'public.pedido_itens'::regclass and contype = 'c';
  if v_checks < 4 then
    raise exception 'pedido_itens ficou com % CHECK, esperado no minimo 4', v_checks;
  end if;

  select count(*) into v_orfas from public.pedido_itens where pedido_id is null;
  select a.attnotnull into v_not_null
    from pg_attribute a
   where a.attrelid = 'public.pedido_itens'::regclass and a.attname = 'pedido_id';
  if v_orfas = 0 and not v_not_null then
    raise exception 'pedido_itens.pedido_id continua nullable mesmo sem nenhuma linha orfa';
  end if;

  if to_regclass('storage.buckets') is not null then
    select string_agg(id, ', ' order by id) into v_abertos
      from storage.buckets
     where id in ('comprovantes', 'documentos', 'fiscal-documents')
       and allowed_mime_types is null;
    if v_abertos is not null then
      raise exception 'bucket sem allowed_mime_types depois do update: %', v_abertos;
    end if;
  end if;

  raise notice 'ok: % CHECK em pedido_itens, pedido_id not null = %, buckets fechados', v_checks, v_not_null;
end $$;
