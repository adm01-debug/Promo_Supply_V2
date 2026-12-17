/**
 * Anexos da solicitação: leitura e apresentação.
 *
 * O anexo sobe para `documentos/{tenant}/{user}/solicitacoes/{id}/{ts}-{nome}`
 * (`src/components/compras/NovaSolicitacaoModal.tsx:395`) e **não** gera linha em
 * tabela nenhuma — o arquivo só existe no storage. Até a migration
 * `20261220140000` nada no app lia esse prefixo e o papel `buyer`, que é quem
 * cota, não tinha SELECT em `storage.objects` para ele: a arte anexada não abria
 * para quem precisava dela.
 *
 * A listagem vem da RPC `public.solicitacao_anexos(uuid)` porque o caminho carrega
 * o id de QUEM subiu o arquivo, que o front não conhece (`solicitantes_id` é
 * anulável e pode diferir de quem criou). Abrir continua sendo `createSignedUrl`,
 * que passa pelas policies de storage.
 */
import { supabase } from "@/integrations/supabase/client";

/** Uma linha devolvida por `public.solicitacao_anexos(uuid)`. */
export interface AnexoDaSolicitacao {
  /** Caminho completo do objeto no bucket `documentos`. */
  caminho: string;
  /** Último segmento do caminho: `{ts}-{nome original}`. */
  nome: string;
  tamanho_bytes: number | null;
  enviado_em: string;
}

type Resposta<T> = Promise<{ data: T | null; error: { message: string } | null }>;

/**
 * `solicitacao_anexos` nasceu depois do último `types-sync.yml`, então ainda não
 * está em `src/integrations/supabase/types.ts` (gerado, nunca editado à mão).
 * Mesmo molde de `src/pages/admin/FilaEventosPanel.tsx:32`.
 */
const chamarRpc = <T,>(fn: string, args: Record<string, unknown>): Resposta<T> =>
  (supabase as unknown as { rpc(fn: string, args: Record<string, unknown>): Resposta<T> }).rpc(fn, args);

export async function buscarAnexosDaSolicitacao(solicitacaoId: string): Promise<AnexoDaSolicitacao[]> {
  const { data, error } = await chamarRpc<AnexoDaSolicitacao[]>("solicitacao_anexos", {
    p_solicitacao_id: solicitacaoId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as AnexoDaSolicitacao[];
}

/**
 * O upload prefixa o nome com `Date.now()` para não colidir. Na tela interessa o
 * nome que a pessoa escolheu, não o carimbo.
 */
export function nomeLegivelDoAnexo(nome: string): string {
  const m = /^(\d{10,})-(.+)$/.exec(nome);
  return m ? m[2] : nome;
}

/** Tamanho em unidade legível; `null` (metadado ausente no storage) vira traço. */
export function tamanhoLegivel(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
}

/** Data de envio em pt-BR; valor inválido vira traço em vez de "Invalid Date". */
export function envioLegivel(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Texto do cabeçalho da lista. */
export function resumoDosAnexos(quantidade: number): string {
  if (quantidade === 0) return "Nenhum anexo";
  return quantidade === 1 ? "1 anexo" : `${quantidade} anexos`;
}
