import { assert, assertEquals } from 'jsr:@std/assert@1';
import { cabecalhosAssinados } from './assinatura.ts';
import { corrigirDatasDaRetirada, dataLegivel, ehRetirada } from './dataDaRetirada.ts';
import { criarHandlerRecebedor, type Envelope } from './eventos.ts';
import { criarHandlerInbox } from './inbox.ts';

const DATAS_RUINS: unknown[] = ['', ' ', 'ontem', '31/12/2026', '10-12-2026', '2026-13-45', '2026-02-30', '2026-02-30T10:00:00Z', '2026-12-29T25:00:00Z',
  '2026-12-29T10:00:00 -0300 (BRT)', 'null', 'Invalid Date', '0000-00-00', 'infinity', '1798545600', 0, 1798545600000, true, {}, [], '2026-W53', "2026-12-29'; --"];

Deno.test('data legível: só ISO 8601 que existe no calendário', () => {
  for (const boa of ['2026-12-29', '2028-02-29', '2026-12-29T10:00', '2026-12-29T10:00:00Z', '2026-12-29T10:00:00.123456+00:00', '2026-12-29 10:00:00-03', '2026-12-29T10:00:00-0300']) assert(dataLegivel(boa), boa);
  for (const ruim of [...DATAS_RUINS, null, undefined, '2026-02-29', '2026-12-29T10:00:60Z', '2026-12-29T10:00:00+15:00']) assert(!dataLegivel(ruim), String(ruim));
});

Deno.test('o que é retirada: revogar, desligado e ficha que tira alguém; o resto não', () => {
  assertEquals([ehRetirada('acesso.revogar', {}), ehRetirada('colaborador.desligado', null), ehRetirada('colaborador.atualizado', { status: ' Desligado ' }), ehRetirada('colaborador.atualizado', { ativo: 'false' })], [true, true, true, true]);
  assertEquals([ehRetirada('acesso.provisionar', {}), ehRetirada('colaborador.atualizado', { ativo: true, status: 'ferias' }), ehRetirada('pedido.criado', { status: 'desligado' }), ehRetirada(7, {})], [false, false, false, false]);
});

Deno.test('com as datas boas o corpo é o mesmo; aviso que não é retirada nunca muda', () => {
  const bom = { tipo: 'acesso.revogar', ocorrido_em: '2026-12-29T10:00:00Z', dados: { sistema: 'x', vigencia: { inicio: '2026-12-29' } } };
  assert(corrigirDatasDaRetirada(bom).corpo === bom);
  const outro = { tipo: 'acesso.provisionar', ocorrido_em: 'ontem', dados: { vigencia: { inicio: 'ontem' } } };
  assert(corrigirDatasDaRetirada(outro).corpo === outro);
});

const AGORA = Date.parse('2026-12-29T15:00:00Z');
const CHAVE = 'chave-de-teste-do-dp';
const ANA = '00000000-0000-4000-8000-0000000000a1';
const base = { evento_id: '33333333-3333-4333-8333-333333333333', versao: 1, origem: 'dp', ids: { dp_colaborador_id: ANA }, correlacao_id: '44444444-4444-4444-8444-444444444444' };
const ficha = { colaborador_id: ANA, cargo: 'Analista', departamento: 'Fiscal', campos_alterados: ['status'], status: 'desligado', ativo: false };
const avisos = (v: unknown) => [
  { ...base, tipo: 'acesso.revogar', ocorrido_em: v, dados: { sistema: 'finance', perfil: 'fiscal', vigencia: { inicio: '2026-12-29T10:00:00Z' } } },
  { ...base, tipo: 'acesso.revogar', ocorrido_em: '2026-12-29T10:00:00Z', dados: { sistema: 'finance', perfil: 'fiscal', vigencia: { inicio: v, fim: v } } },
  { ...base, tipo: 'acesso.revogar', ocorrido_em: '2026-12-29T10:00:00Z', dados: { sistema: 'finance', perfil: 'fiscal', vigencia: v } },
  { ...base, tipo: 'colaborador.desligado', ocorrido_em: v, dados: { ...ficha, atualizado_em: v } },
  { ...base, tipo: 'colaborador.atualizado', ocorrido_em: '2026-12-29T10:00:00Z', dados: { ...ficha, atualizado_em: v } },
];
async function manda(porta: 'tarefas' | 'eventos', corpo: unknown, modo: 'off' | 'exigir', envelope: 'v1' | 'v2') {
  const chegou: Record<string, unknown>[] = [];
  const log: string[] = [];
  const comum = { segredos: ['comum'], remetentes: { dp: [CHAVE] }, modoContrato: modo, modoEnvelope: envelope, agoraMs: () => AGORA, logErro: (...a: unknown[]) => log.push(a.map(String).join(' ')) };
  const handler = porta === 'eventos'
    ? criarHandlerRecebedor({ ...comum, caixa: { receber: (e: Envelope) => (chegou.push({ ...e.dados, _ocorrido_em: e.ocorrido_em }), Promise.resolve(true)) } })
    : criarHandlerInbox({ ...comum, banco: { processarEvento: (e: { dados: Record<string, unknown> }) => (chegou.push(e.dados), Promise.resolve({ repetido: false, criadas: [], concluidas: [] })) } as never });
  const texto = JSON.stringify(corpo);
  const r = await handler(new Request('http://local', { method: 'POST', headers: await cabecalhosAssinados(CHAVE, texto, AGORA), body: texto }));
  return { status: r.status, corpo: await r.text(), chegou, log };
}

Deno.test('retirada com data ruim entra pelas duas portas, em off e em exigir, v1 e v2, com a hora de chegada e o registro', async () => {
  for (const v of [...DATAS_RUINS, null]) for (const porta of ['tarefas', 'eventos'] as const) for (const modo of ['off', 'exigir'] as const) for (const envelope of ['v1', 'v2'] as const) {
    for (const [i, aviso] of avisos(v).entries()) {
      const nome = `${porta} ${modo} ${envelope} caso ${i} ${JSON.stringify(v)}`;
      const r = await manda(porta, aviso, modo, envelope);
      assertEquals([r.status, r.chegou.length], [200, 1], `${nome}: ${r.corpo}`);
      const d = r.chegou[0] as { _ocorrido_em?: string; vigencia?: { inicio: string; fim?: string }; atualizado_em?: string; _datas_corrigidas?: Record<string, string> };
      for (const quando of [d._ocorrido_em ?? '2026-12-29', d.vigencia?.inicio ?? '2026-12-29', d.vigencia?.fim ?? '2026-12-29', d.atualizado_em ?? '2026-12-29']) assert(dataLegivel(quando), `${nome}: ${quando}`);
      if (v !== null || i > 0) {
        assert(Object.keys(d._datas_corrigidas ?? {}).length > 0, `${nome}: sem registro`);
        assert(r.log.some((l) => l.includes('data ilegível')), `${nome}: sem log`);
      }
    }
  }
});

Deno.test('os outros avisos seguem recusados com data ruim; data que não existe ou por extenso é 422, não 500', async () => {
  for (const ocorrido_em of ['ontem', '2026-02-30', 'Tue Dec 29 2026 10:00:00 GMT-0300 (Horário Padrão de Brasília)', '29 Dec 2026']) {
    const r = await manda('eventos', { ...base, tipo: 'acesso.provisionar', ocorrido_em, dados: { sistema: 'x', perfil: 'y', vigencia: { inicio: '2026-12-29' } } }, 'off', 'v1');
    assertEquals([r.status, JSON.parse(r.corpo).erro, r.chegou], [422, 'ocorrido_em_invalido', []]);
  }
});
