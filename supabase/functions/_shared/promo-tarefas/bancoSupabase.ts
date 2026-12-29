/**
 * `BancoTarefas` sobre o supabase-js do sistema (service_role, só na edge).
 * O cliente entra por parâmetro: este arquivo não cria cliente nem lê segredo.
 */
import { travaDoErro, type BancoTarefas, type ResultadoAtualizacao, type ResultadoDoEvento } from './banco.ts';

export interface ClienteRpc {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>;
}

export function criarBancoSupabase(cliente: ClienteRpc): BancoTarefas {
  return {
    async processarEvento(e) {
      // Papel de acesso só entra dizendo quem mandou: o banco confere de novo (0.23.3).
      const acesso = e.tipo.startsWith('acesso.');
      const { data, error } = await cliente.rpc(acesso ? 'tarefas_processar_acesso' : 'tarefas_processar_evento', {
        p_evento_id: e.evento_id,
        p_tipo: e.tipo,
        p_origem: e.origem,
        p_dados: e.dados,
        ...(acesso ? { p_remetente: e.remetente ?? null } : {}),
      });
      if (error) throw error;
      return data as ResultadoDoEvento;
    },
    async listar(f) {
      const { data, error } = await cliente.rpc('tarefas_api_listar', {
        p_responsavel_id: f.responsavel_id,
        p_desde_seq: f.desde_seq ?? 0,
      });
      if (error) throw error;
      return data;
    },
    async atualizar(p) {
      const { data, error } = await cliente.rpc('tarefas_api_atualizar', {
        p_tarefa_id: p.tarefa_id,
        p_versao: p.versao,
        p_patch: p.patch,
        p_autor_id: p.autor_id,
      });
      if (error) {
        const trava = travaDoErro(error);
        if (trava) return { ok: false, erro: trava };
        throw error;
      }
      return data as ResultadoAtualizacao;
    },
  };
}
