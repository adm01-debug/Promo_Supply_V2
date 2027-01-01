/**
 * QA 126 (DB-01): a edge check-approval-escalations escrevia o vocabulario de
 * status em portugues em colunas que o banco so aceita em ingles.
 *
 * As tres colunas sao fixadas por CHECK constraint lido em producao:
 *   approval_steps_status_check    CHECK (status = ANY (ARRAY['pending','approved','rejected','skipped']))
 *   approval_workflows_status_check CHECK (status = ANY (ARRAY['pending','approved','rejected','escalated','cancelled']))
 *   approval_history_acao_check    CHECK (acao = ANY (ARRAY['created','approved','rejected','escalated','delegated','reminder_sent','cancelled']))
 *
 * `.eq('status', 'pendente')` nao da erro: devolve zero linha para sempre, entao
 * o laco nunca rodava. Os writes morriam com 23514 e so um console.error
 * aparecia. Este teste trava o vocabulario na fonte: qualquer literal fora
 * dessas listas, ou o retorno do `pendente`/`escalado`/`expirado`, falha aqui.
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const FONTE = new URL('./index.ts', import.meta.url);

const PASSOS = ['pending', 'approved', 'rejected', 'skipped'];
const WORKFLOWS = ['pending', 'approved', 'rejected', 'escalated', 'cancelled'];
const HISTORICO = ['created', 'approved', 'rejected', 'escalated', 'delegated', 'reminder_sent', 'cancelled'];

/** Codigo sem as linhas de comentario: eles citam os valores errados de proposito. */
const codigo = (): string =>
  Deno.readTextFileSync(FONTE)
    .split('\n')
    .filter((l) => {
      const t = l.trimStart();
      return !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*');
    })
    .join('\n');

const capturar = (src: string, re: RegExp): string[] => {
  const out: string[] = [];
  for (const m of src.matchAll(re)) out.push(m[1]);
  return out;
};

Deno.test('nenhum status em portugues e usado como filtro ou como valor gravado', () => {
  const src = codigo();
  for (const literal of ["'pendente'", "'em_andamento'", "'expirado'", "'escalado_automatico'"]) {
    assert(!src.includes(literal), `literal ${literal} ainda aparece na edge`);
  }
  // 'escalado' so pode aparecer como coluna (escalado_em/escalado_para), nunca como valor.
  assert(!/status:\s*'escalado'/.test(src), "status: 'escalado' ainda e gravado");
});

Deno.test('o filtro de passos vencidos usa pending', () => {
  const src = codigo();
  const filtros = capturar(src, /\.eq\('status',\s*'([a-z_]+)'\)/g);
  assertEquals(filtros.length, 2, 'a edge filtra status em 2 consultas (vencidos e proximos do prazo)');
  for (const f of filtros) assertEquals(f, 'pending');
});

Deno.test('o guarda do workflow usa pending', () => {
  const src = codigo();
  assert(/workflow\.status\s*!==\s*'pending'/.test(src), "o guarda deve comparar com 'pending'");
});

Deno.test('todo status gravado pertence aos CHECK de approval_steps/approval_workflows', () => {
  const src = codigo();
  const gravados = capturar(src, /status:\s*'([a-z_]+)'/g);
  assert(gravados.length >= 1, 'a edge grava o status do passo abandonado por prazo');
  for (const s of gravados) {
    assert(
      PASSOS.includes(s) || WORKFLOWS.includes(s),
      `status '${s}' nao existe em approval_steps_status_check nem em approval_workflows_status_check`,
    );
  }
  // QA J3-17: o workflow NAO pode ir para 'escalated'. `approveStep` recusa decidir
  // quando o status nao e 'pending', entao o rebaixamento deixava a etapa nova visivel
  // e impossivel de aprovar. A escalada agora e lida por `escalado_em`/`escalado_para`.
  assert(
    !gravados.includes('escalated'),
    "workflow escalado nao pode gravar status 'escalated': a etapa nova tem de continuar decidivel",
  );
  assert(gravados.includes('skipped'), 'o passo abandonado por prazo precisa gravar skipped');
});

Deno.test('toda acao do historico pertence ao CHECK de approval_history', () => {
  const src = codigo();
  const acoes = capturar(src, /acao:\s*'([a-z_]+)'/g);
  assert(acoes.length >= 1, 'a edge grava o historico da escalada');
  for (const a of acoes) {
    assert(
      HISTORICO.includes(a),
      `acao '${a}' nao existe em approval_history_acao_check`,
    );
  }
  assert(acoes.includes('escalated'), 'a escalada automatica precisa gravar acao escalated');
});
// O gatilho b_guard_autoaprovacao_etapa troca o aprovador quando o destinatario criou a
// solicitacao: avisar `rule.escalacao_para` avisaria quem nao pode decidir.
Deno.test('a escalada avisa e registra quem ficou na etapa, nao o destinatario da regra', () => {
  const src = codigo();
  assert(/\.select\('aprovador_id'\)\s*\.single\(\)/.test(src), 'o insert da etapa devolve o aprovador gravado');
  assert(/destinatario:\s*string\s*=\s*novaEtapa\?\.aprovador_id/.test(src));
  assert(/user_id:\s*destinatario,\s*type:\s*'escalation'/.test(src), 'o aviso vai para quem ficou na etapa');
  assert(/\.update\(\{\s*escalado_para:\s*destinatario\s*\}\)/.test(src), 'escalado_para segue o substituto');
  assert(/escalado_para:\s*destinatario,\s*aprovador_original/.test(src), 'o historico segue o substituto');
});

// DD-135 (E369): a subida por prazo sai de alcada_deve_subir (papel do destino lido na hora),
// nunca do destino gravado na regra. Acima de 50 mil nao sobe; destino igual ao aprovador nao sobe.
Deno.test('a subida por prazo pergunta ao banco para quem subir (alcada_deve_subir)', () => {
  const src = codigo();
  assert(
    /supabase\.rpc\('alcada_deve_subir',\s*\{[^}]*p_rule_id:\s*rule\.id,[^}]*p_prazo_limite:\s*step\.prazo_limite,[^}]*p_aprovador:\s*step\.aprovador_id,/.test(src),
    'a edge chama alcada_deve_subir(rule, prazo, aprovador) e usa o destino por papel',
  );
  assert(/escalacao_para:\s*destino,/.test(src), 'escalado_para grava o destino devolvido pelo banco');
  assert(/aprovador_id:\s*destino,/.test(src), 'a etapa nova vai para o destino devolvido pelo banco');
  assert(!/rule\?\.escalacao_para/.test(src), 'o destino gravado na regra nao decide mais a subida');
});
