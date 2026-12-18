import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';
import { logger } from '@/lib/logger';

export type WorkflowDLQOperationType = 'create_workflow' | 'approve_step' | 'reject_step' | 'escalate';

export interface WorkflowDLQEntry {
  id: string;
  type: WorkflowDLQOperationType;
  payload: Record<string, unknown>;
  failedAt: number;
  retryCount: number;
  lastError: string;
  nextRetryAt: number;
}

const WORKFLOW_DLQ_KEY = 'workflow_dead_letter_queue';
const MAX_RETRIES = 3;
/**
 * `workflow_dlq` nasce na migration 20261206280000: ainda nao existe em
 * `integrations/supabase/types.ts` (gerado pelo types-sync depois do merge).
 * O cast fica restrito a esta constante para o resto do arquivo continuar
 * tipado a partir de `LinhaDLQ`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
const TABLE = 'workflow_dlq';

function backoffDelay(retries: number): number {
  return Math.min(1000 * 2 ** retries, 30_000);
}

function generateId(): string {
  return `wdlq_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Leitura local. Continua existindo por dois motivos: o painel abre sem esperar
 * a rede, e as entradas gravadas antes da migration 20261206280000 (so no
 * navegador) nao podem ser perdidas -- elas aparecem na lista e sobem para o
 * banco no primeiro carregamento.
 */
function loadLocal(): WorkflowDLQEntry[] {
  try {
    const raw = localStorage.getItem(WORKFLOW_DLQ_KEY);
    return raw ? (JSON.parse(raw) as WorkflowDLQEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocal(entries: WorkflowDLQEntry[], substituir = false): void {
  try {
    localStorage.setItem(WORKFLOW_DLQ_KEY, JSON.stringify(substituir ? entries : [...loadLocal(), ...entries]));
  } catch (err) {
    logger.error('useWorkflowDLQ: falha ao gravar cache local', { err });
  }
}

/** Linha da tabela `workflow_dlq` -> formato que o painel e o retry usam. */
interface LinhaDLQ {
  id: string;
  tipo: string;
  payload: unknown;
  erro: string;
  retry_count: number;
  falhou_em: string;
  next_retry_at: string;
}

function daLinha(linha: LinhaDLQ): WorkflowDLQEntry {
  return {
    id: linha.id,
    type: linha.tipo as WorkflowDLQOperationType,
    payload: (linha.payload ?? {}) as Record<string, unknown>,
    failedAt: new Date(linha.falhou_em).getTime(),
    retryCount: linha.retry_count,
    lastError: linha.erro,
    nextRetryAt: new Date(linha.next_retry_at).getTime(),
  };
}

/**
 * QA J3-12: cada consumidor do hook tinha o proprio `useState`, e so o que
 * chamava a acao era atualizado. Na pratica: `useApprovalWorkflow` empurrava a
 * aprovacao que falhou para o DLQ, e o `WorkflowDLQPanel` -- que tem instancia
 * propria do hook -- so mostrava a pendencia depois de recarregar a pagina. O
 * aprovador achava que tinha decidido e a solicitacao ficava parada sem
 * aparecer em lugar nenhum. O estado do DLQ passa a ser unico na pagina: quem
 * grava avisa todas as instancias.
 *
 * Auditoria 05/12: a fila era so do navegador que falhou. Agora a origem e a
 * tabela `workflow_dlq` (RLS por `tenant_in_my_group`), entao outro aprovador,
 * outro navegador ou o suporte veem a mesma pendencia.
 */
const assinantes = new Set<(entries: WorkflowDLQEntry[]) => void>();

function publicar(entries: WorkflowDLQEntry[]): void {
  saveLocal(entries, true);
  for (const avisar of assinantes) avisar(entries);
}

export function useWorkflowDLQ() {
  const { user, organizationId, tenantId } = useAuth();
  const [dlqEntries, setDlqEntries] = useState<WorkflowDLQEntry[]>(() => loadLocal());
  const migrandoLocal = useRef(false);

  const carregar = useCallback(async () => {
    if (!organizationId) {
      setDlqEntries(loadLocal());
      return;
    }
    let data: unknown = null;
    let error: unknown = null;
    try {
      ({ data, error } = await db
        .from(TABLE)
        .select('id, tipo, payload, erro, retry_count, falhou_em, next_retry_at')
        .eq('organization_id', organizationId)
        .eq('status', 'pendente')
        .order('falhou_em', { ascending: true }));
    } catch (err) {
      // Falha do cliente/tabela ausente e sincrona as vezes; o painel nunca pode
      // derrubar a tela por causa do carregamento da fila.
      error = err;
    }

    if (error) {
      logger.error('useWorkflowDLQ: falha ao ler a fila do banco; mantendo o cache local', { error });
      setDlqEntries(loadLocal());
      return;
    }

    const doBanco = ((data ?? []) as LinhaDLQ[]).map(daLinha);
    const idsDoBanco = new Set(doBanco.map(e => e.id));
    const soLocais = loadLocal().filter(e => !idsDoBanco.has(e.id));
    const mescladas = [...doBanco, ...soLocais].sort((a, b) => a.failedAt - b.failedAt);

    saveLocal(mescladas, true);
    setDlqEntries(mescladas);

    // Entradas antigas (so no navegador) sobem para o banco uma vez por sessao.
    if (soLocais.length > 0 && !migrandoLocal.current) {
      migrandoLocal.current = true;
      const novas = soLocais.map(e => ({
        tenant_id: resolverTenantId(tenantId, organizationId),
        organization_id: organizationId,
        tipo: e.type,
        payload: { ...e.payload, idLocal: e.id },
        erro: e.lastError,
        retry_count: e.retryCount,
        next_retry_at: new Date(e.nextRetryAt).toISOString(),
        criado_por: user?.id ?? null,
        falhou_em: new Date(e.failedAt).toISOString(),
      }));
      let erroEnvio: unknown = null;
      try {
        ({ error: erroEnvio } = await db.from(TABLE).insert(novas));
      } catch (err) {
        erroEnvio = err;
      }
      if (erroEnvio) {
        logger.warn('useWorkflowDLQ: entradas locais antigas nao subiram para o banco', {
          error: erroEnvio, quantidade: novas.length,
        });
      } else {
        logger.info('useWorkflowDLQ: entradas locais migradas para o banco', { quantidade: novas.length });
      }
    }
  }, [organizationId, tenantId, user?.id]);

  useEffect(() => {
    assinantes.add(setDlqEntries);
    void carregar();
    return () => {
      assinantes.delete(setDlqEntries);
    };
  }, [carregar]);

  const pushToDLQ = useCallback(
    async (type: WorkflowDLQOperationType, payload: Record<string, unknown>, error: string) => {
      const agora = Date.now();
      const entry: WorkflowDLQEntry = {
        id: generateId(),
        type,
        payload,
        failedAt: agora,
        retryCount: 0,
        lastError: error,
        nextRetryAt: agora + backoffDelay(0),
      };
      // Grava local primeiro: se o proprio insert falhar, a pendencia nao some.
      publicar([...loadLocal(), entry]);
      logger.warn('useWorkflowDLQ: operação enviada para DLQ', { type, id: entry.id, error });

      if (!organizationId) return;
      const { data, error: erroInsert } = await db
        .from(TABLE)
        .insert({
          tenant_id: resolverTenantId(tenantId, organizationId),
          organization_id: organizationId,
          tipo: type,
          payload,
          erro: error,
          next_retry_at: new Date(entry.nextRetryAt).toISOString(),
          criado_por: user?.id ?? null,
          falhou_em: new Date(agora).toISOString(),
        })
        .select('id')
        .maybeSingle();

      if (erroInsert) {
        logger.error('useWorkflowDLQ: entrada gravada so no navegador', { error: erroInsert, id: entry.id });
        return;
      }
      // Troca o id provisorio pelo id do banco para o retry achar a linha.
      const idBanco = (data as { id?: string } | null)?.id;
      if (idBanco) {
        publicar(loadLocal().map(e => (e.id === entry.id ? { ...e, id: idBanco } : e)));
      }
    },
    [organizationId, tenantId, user?.id],
  );

  const retryEntry = useCallback(
    async (
      entryId: string,
      handler: (payload: Record<string, unknown>) => Promise<boolean>,
    ): Promise<boolean> => {
      const current = loadLocal();
      const entry = current.find(e => e.id === entryId);
      if (!entry) return false;

      if (entry.retryCount >= MAX_RETRIES) {
        logger.error('useWorkflowDLQ: entrada excedeu máximo de tentativas', { id: entryId, type: entry.type });
        return false;
      }

      try {
        const success = await handler(entry.payload);
        if (success) {
          publicar(current.filter(e => e.id !== entryId));
          logger.info('useWorkflowDLQ: retry bem-sucedido — entrada removida do DLQ', { id: entryId });
          // Resolvida: sai da fila sem apagar historico de quem tentou.
          void db
            .from(TABLE)
            .update({ status: 'descartada', atualizado_em: new Date().toISOString() })
            .eq('id', entryId)
            .then(({ error }: { error: unknown }) => {
              if (error) logger.warn('useWorkflowDLQ: linha do banco nao atualizada apos sucesso', { error, id: entryId });
            });
          return true;
        }
        throw new Error('handler returned false');
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        const retryCount = entry.retryCount + 1;
        const nextRetryAt = Date.now() + backoffDelay(retryCount);
        publicar(current.map(e =>
          e.id === entryId ? { ...e, retryCount, lastError: errMsg, nextRetryAt } : e,
        ));
        logger.warn('useWorkflowDLQ: retry falhou', { id: entryId, retryCount, errMsg });
        void db
          .from(TABLE)
          .update({
            retry_count: retryCount,
            erro: errMsg,
            next_retry_at: new Date(nextRetryAt).toISOString(),
            atualizado_em: new Date().toISOString(),
          })
          .eq('id', entryId)
          .then(({ error }: { error: unknown }) => {
            if (error) logger.warn('useWorkflowDLQ: falha ao gravar a nova tentativa no banco', { error, id: entryId });
          });
        return false;
      }
    },
    [],
  );

  const removeEntry = useCallback((entryId: string) => {
    publicar(loadLocal().filter(e => e.id !== entryId));
    void db
      .from(TABLE)
      .update({ status: 'descartada', atualizado_em: new Date().toISOString() })
      .eq('id', entryId)
      .then(({ error }: { error: unknown }) => {
        if (error) logger.warn('useWorkflowDLQ: falha ao descartar a entrada no banco', { error, id: entryId });
      });
  }, []);

  const clearDLQ = useCallback(() => {
    const atuais = loadLocal();
    publicar([]);
    const ids = atuais.filter(e => !e.id.startsWith('wdlq_')).map(e => e.id);
    if (ids.length === 0) return;
    void db
      .from(TABLE)
      .update({ status: 'descartada', atualizado_em: new Date().toISOString() })
      .in('id', ids)
      .then(({ error }: { error: unknown }) => {
        if (error) logger.warn('useWorkflowDLQ: falha ao limpar a fila no banco', { error, quantidade: ids.length });
      });
  }, []);

  const retryableEntries = dlqEntries.filter(
    e => e.retryCount < MAX_RETRIES && e.nextRetryAt <= Date.now(),
  );

  return {
    dlqEntries,
    retryableEntries,
    pushToDLQ,
    retryEntry,
    removeEntry,
    clearDLQ,
  };
}