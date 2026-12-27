// Edge `eventos-inbox` (RB-013): recebe `pagamento.efetuado` do Finance e entrega o comprovante
// à OC; recebe `triagem.ok` do Estoki e libera a parcela do saldo do fabricado (RN-21); recebe
// `pedido.prazo_iniciado` do Promo Champions e grava o `data_previsao` da OC.
// `ocorrencia.aberta` do Estoki e retém o saldo enquanto a divergência estiver aberta (RN-34);
// `pedido.formalizado` v2 (e `pedido.criado`, de reserva) do Champions e `os.fechada` do Promo Design
<<<<<<< HEAD
// viram tarefa em Compras; `cotacao.solicitada` e `cotacao.cancelada` do Gifts, pedido de custo. Deploy
=======
// viram tarefa em Compras. Deploy
>>>>>>> origin/main
// com verify_jwt = false (supabase/config.toml): quem chama é o despachante de cada sistema, sem
// JWT do Supply; a autenticação é a assinatura HMAC-SHA256 do kit promo-tarefas
// (`x-webhook-signature` + `x-timestamp`, janela de 5 min). Cada emissor tem o seu segredo:
// PROMO_EVENTOS_SUPPLY (Finance, `pagamento.efetuado`, e Promo Champions, `pedido.prazo_iniciado`)
<<<<<<< HEAD
// PROMO_EVENTOS_SUPPLY_ESTOKI (Estoki, `triagem.ok`), PROMO_EVENTOS_SUPPLY_DESIGN (Promo Design,
// `os.fechada`) e PROMO_EVENTOS_SUPPLY_GIFTS (Gifts, `cotacao.*`); varios separados por virgula = rotacao. Segredo ausente = aquele tipo recusa
=======
// PROMO_EVENTOS_SUPPLY_ESTOKI (Estoki, `triagem.ok`) e PROMO_EVENTOS_SUPPLY_DESIGN (Promo Design,
// `os.fechada`); varios separados por virgula = rotacao. Segredo ausente = aquele tipo recusa
>>>>>>> origin/main
// tudo (500). Compartilhar um segredo so deixava o Finance assinar triagem e vice-versa.
// `kit.rota.teste` (teste de rota do kit) entra com o segredo de qualquer emissor e so fica registrado.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { criarCaixaSupabase, criarHandlerRecebedor } from '../_shared/promo-tarefas/eventos.ts';
import {
  BUCKET_COMPROVANTES,
  criarHandlerPagamentoEfetuado,
  RecusaDeNegocio,
  type BancoComprovantes,
  type ResultadoRegistro,
} from './pagamentoEfetuado.ts';
import { criarRoteadorDeEventos } from './roteador.ts';
import { criarHandlerTriagemOk, RECUSAS as RECUSAS_TRIAGEM, type ResultadoTriagem } from './triagemOk.ts';
import {
  criarHandlerPrazoIniciado,
  RECUSAS as RECUSAS_PRAZO,
  type ResultadoPrazo,
} from './prazoIniciado.ts';
import {
  criarHandlerOcorrenciaAberta,
  RECUSAS as RECUSAS_OCORRENCIA,
  type BancoOcorrencia,
  type ResultadoOcorrencia,
} from './ocorrenciaAberta.ts';
import { criarHandlerTarefaDeCompras, type BancoDeCompras } from './tarefaDeCompras.ts';
<<<<<<< HEAD
import { criarHandlerCotacaoDoGifts, RECUSAS as RECUSAS_COTACAO, type BancoCotacao } from './cotacaoDoGifts.ts';
import { anotarFalha, fecharErro, gerarTarefaDeCompras, guardarTratado } from '../_shared/tarefasDeCompras.ts';
=======
import { gerarTarefaDeCompras } from '../_shared/tarefasDeCompras.ts';
>>>>>>> origin/main

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const RECUSAS = ['pedido_desconhecido', 'parcela_desconhecida', 'pagamento_divergente'];

const banco: BancoComprovantes = {
  async registrar(e) {
    const { data, error } = await supabase.rpc('registrar_pagamento_efetuado', {
      p_evento_id: e.evento_id,
      p_origem: e.origem,
      p_ocorrido_em: e.ocorrido_em,
      p_ids: e.ids,
      p_dados: e.dados,
    });
    if (error) {
      const codigo = RECUSAS.find((r) => error.message?.startsWith(r));
      if (codigo) throw new RecusaDeNegocio(codigo, error.message);
      throw new Error(error.message);
    }
    return data as ResultadoRegistro;
  },
  async anexar(a) {
    const { data, error } = await supabase.rpc('anexar_arquivo_comprovante', {
      p_comprovante_id: a.comprovante_id,
      p_caminho: a.caminho,
      p_mime: a.mime,
      p_bytes: a.bytes,
      p_sha256: a.sha256,
    });
    if (error) throw new Error(error.message);
    return (data as { anexado: boolean }).anexado;
  },
  async registrarFalha(comprovante_id, erro) {
    const { error } = await supabase.rpc('registrar_falha_arquivo_comprovante', {
      p_comprovante_id: comprovante_id,
      p_erro: erro,
    });
    if (error) throw new Error(error.message);
  },
};

const bancoTriagem = {
  async registrar(e: {
    evento_id: string;
    origem: string;
    ocorrido_em: string;
    ids: Record<string, string>;
    dados: Record<string, unknown>;
  }): Promise<ResultadoTriagem> {
    const { data, error } = await supabase.rpc('registrar_triagem_ok', {
      p_evento_id: e.evento_id,
      p_origem: e.origem,
      p_ocorrido_em: e.ocorrido_em,
      p_ids: e.ids,
      p_dados: e.dados,
    });
    if (error) {
      const codigo = RECUSAS_TRIAGEM.find((r) => error.message?.startsWith(r));
      if (codigo) throw new RecusaDeNegocio(codigo, error.message);
      throw new Error(error.message);
    }
    return data as ResultadoTriagem;
  },
};

/** Segredo do Finance (`pagamento.efetuado`) e do Promo Champions (`pedido.prazo_iniciado`). */
const segredosFinance = lerSegredos(Deno.env.get('PROMO_EVENTOS_SUPPLY'));
/** Segredo do Estoki (`triagem.ok` e `ocorrencia.aberta`) -- separado de proposito, ver o cabecalho. */
const segredosEstoki = lerSegredos(Deno.env.get('PROMO_EVENTOS_SUPPLY_ESTOKI'));
/** Segredo do Promo Design (`os.fechada`): sem ele cadastrado, o tipo recusa tudo. */
const segredosDesign = lerSegredos(Deno.env.get('PROMO_EVENTOS_SUPPLY_DESIGN'));
<<<<<<< HEAD
/** Segredo do Gifts (`cotacao.solicitada` e `cotacao.cancelada`): sem ele, os dois recusam tudo. */
const segredosGifts = lerSegredos(Deno.env.get('PROMO_EVENTOS_SUPPLY_GIFTS'));
const todosOsSegredos = [...new Set([...segredosFinance, ...segredosEstoki, ...segredosDesign, ...segredosGifts])];
=======
const todosOsSegredos = [...new Set([...segredosFinance, ...segredosEstoki, ...segredosDesign])];
>>>>>>> origin/main

const bancoPrazo = {
  async registrar(e: {
    evento_id: string;
    origem: string;
    ocorrido_em: string;
    ids: Record<string, string>;
    dados: Record<string, unknown>;
  }): Promise<ResultadoPrazo> {
    const { data, error } = await supabase.rpc('registrar_prazo_prometido', {
      p_evento_id: e.evento_id,
      p_origem: e.origem,
      p_ocorrido_em: e.ocorrido_em,
      p_ids: e.ids,
      p_dados: e.dados,
    });
    if (error) {
      const codigo = RECUSAS_PRAZO.find((r) => error.message?.startsWith(r));
      if (codigo) throw new RecusaDeNegocio(codigo, error.message);
      throw new Error(error.message);
    }
    return data as ResultadoPrazo;
  },
};

const bancoOcorrencia: BancoOcorrencia = {
  async registrar(e) {
    const { data, error } = await supabase.rpc('registrar_ocorrencia_aberta', {
      p_evento_id: e.evento_id,
      p_origem: e.origem,
      p_ocorrido_em: e.ocorrido_em,
      p_ids: e.ids,
      p_dados: e.dados,
    });
    if (error) {
      const codigo = RECUSAS_OCORRENCIA.find((r) => error.message?.startsWith(r));
      if (codigo) throw new RecusaDeNegocio(codigo, error.message);
      throw new Error(error.message);
    }
    return data as ResultadoOcorrencia;
  },
};

const bancoCompras: BancoDeCompras = {
  gerar: (e) => gerarTarefaDeCompras(supabase, e),
<<<<<<< HEAD
  guardar: (e, motivo) => guardarTratado(supabase, e, motivo),
  anotarFalha: (e, erro) => anotarFalha(supabase, e, erro),
};

const bancoCotacao: BancoCotacao = {
  async registrar(tipo, e) {
    const fn = tipo === 'cotacao.solicitada' ? 'registrar_cotacao_solicitada' : 'registrar_cotacao_cancelada';
    const { data, error } = await supabase.rpc(fn, {
      p_evento_id: e.evento_id,
      p_origem: e.origem,
      p_ocorrido_em: e.ocorrido_em,
      p_ids: e.ids,
      p_dados: e.dados,
    });
    if (error) {
      const codigo = RECUSAS_COTACAO.find((r) => error.message?.startsWith(r));
      if (codigo) throw new RecusaDeNegocio(codigo, error.message);
      throw new Error(error.message);
    }
    // Reenvio que deu certo depois de uma falha: sai da lista de erros.
    await fecharErro(supabase, e.evento_id);
    return data as Record<string, unknown>;
  },
  anotarFalha: (e, erro) => anotarFalha(supabase, e, erro),
=======
  async guardar(e, motivo) {
    const { error } = await supabase.from('evento_inbox').upsert(
      {
        evento_id: e.evento_id, tipo: e.tipo, origem: e.origem, ocorrido_em: e.ocorrido_em, ids: e.ids, dados: e.dados,
        processado_em: new Date().toISOString(), motivo,
      },
      { onConflict: 'evento_id', ignoreDuplicates: true },
    );
    if (error) throw new Error(error.message);
  },
>>>>>>> origin/main
};

Deno.serve(criarRoteadorDeEventos({
  // So vale para o caminho "tipo sem receptor" da resposta 422; cada handler usa o seu conjunto.
  segredos: todosOsSegredos,
  handlers: {
    'pagamento.efetuado': criarHandlerPagamentoEfetuado({
      segredos: segredosFinance,
      banco,
      armazem: {
        async guardar(caminho, bytes, mime) {
          const { error } = await supabase.storage.from(BUCKET_COMPROVANTES).upload(caminho, bytes, {
            contentType: mime,
            upsert: true,
          });
          if (error) throw new Error(error.message);
        },
      },
    }),
    'triagem.ok': criarHandlerTriagemOk({ segredos: segredosEstoki, banco: bancoTriagem }),
    'pedido.prazo_iniciado': criarHandlerPrazoIniciado({ segredos: segredosFinance, banco: bancoPrazo }),
    // destino `supply` do Estoki (o mesmo de `pedido.prazo_iniciado`), como diz ocorrenciaAberta.ts:
    // usar segredosEstoki aqui fazia o evento morrer em 401 sem a variavel PROMO_EVENTOS_SUPPLY_ESTOKI.
    'ocorrencia.aberta': criarHandlerOcorrenciaAberta({ segredos: segredosFinance, banco: bancoOcorrencia }),
    'pedido.formalizado': criarHandlerTarefaDeCompras({ tipo: 'pedido.formalizado', segredos: segredosFinance, banco: bancoCompras }),
    'pedido.criado': criarHandlerTarefaDeCompras({ tipo: 'pedido.criado', segredos: segredosFinance, banco: bancoCompras }),
    'os.fechada': criarHandlerTarefaDeCompras({ tipo: 'os.fechada', segredos: segredosDesign, banco: bancoCompras }),
<<<<<<< HEAD
    'cotacao.solicitada': criarHandlerCotacaoDoGifts({ tipo: 'cotacao.solicitada', segredos: segredosGifts, banco: bancoCotacao }),
    'cotacao.cancelada': criarHandlerCotacaoDoGifts({ tipo: 'cotacao.cancelada', segredos: segredosGifts, banco: bancoCotacao }),
=======
>>>>>>> origin/main
    // Teste de rota do kit (0.20.0): quem envia prova que o aviso assinado chega aqui. Não é fato
    // de negócio: `eventos_receber` grava na `evento_inbox` já processado e nada mais acontece.
    // Aceita o segredo de qualquer emissor, porque todo emissor testa a própria rota.
    'kit.rota.teste': criarHandlerRecebedor({
      segredos: todosOsSegredos,
      caixa: criarCaixaSupabase(supabase),
    }),
  },
}));

