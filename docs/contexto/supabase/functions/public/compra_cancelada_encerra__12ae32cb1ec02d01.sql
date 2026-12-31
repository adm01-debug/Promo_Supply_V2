CREATE OR REPLACE FUNCTION public.compra_cancelada_encerra()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_aprovadas numeric := (select t.aprovada from public.triagem_somada(new.id) t);
begin
  -- Ordem cancelada nao deve nada. Com peca ja aprovada pelo Estoque o caminho e encerrar.
  if new.encerrada_em is null and v_aprovadas > 0 then
    raise exception 'A ordem % tem % peças aprovadas pelo Estoque. Em vez de cancelar, encerre a ordem: o Financeiro paga só essas peças.', new.numero, v_aprovadas
      using errcode = '23514';
  end if;
  if new.encerrada_em is null and coalesce(public.quantidade_da_compra(new.id), 0) > 0
     and exists (select 1 from public.outbox o where o.chave_unica in ('compra.emitida:' || new.id, 'pagamento.solicitado:' || new.id)) then
    perform public.compra_fechar(new.id, new.motivo_cancelamento, 'Compra cancelada');
  end if;
  return new;
end;
$function$
