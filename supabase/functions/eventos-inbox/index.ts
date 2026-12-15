// Edge `eventos-inbox` (RB-013): recebe `pagamento.efetuado` do Finance e entrega o comprovante
// a OC; recebe `triagem.ok` do Estoki e libera a parcela do saldo do fabricado (RN-21). Deploy
// com verify_jwt = false (supabase/config.toml): quem chama e o despachante de cada sistema, sem
// JWT do Supply; a autenticacao e a assinatura HMAC-SHA256 do kit promo-tarefas
// (`x-webhook-signature` + `x-timestamp`, janela de 5 min), com o segredo PROMO_EVENTOS_SUPPLY
// (os dois destinos usam o mesmo; varios separados por virgula = rotacao). Sem segredo
// configurado a edge recusa tudo (500).
//
// Tipo sem efeito proprio no Supply NAO e mais recusado: cai no recebedor generico do kit, que
// valida contrato/envelope e grava em `evento_inbox` sem duplicar. Antes esse tipo respondia 422
// e o evento se perdia. Os segredos somam os dois formatos: PROMO_EVENTOS_SUPPLY (destinos do
// Supply) e as chaves de PROMO_EVENTOS_WEBHOOK_SECRETS (malha do kit, com rotacao por nome).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { lerChaves, lerModoEnvelope, todasAsChaves } from '../_shared/promo-tarefas/envelope.ts';
import { criarCaixaSupabase, criarHandlerRecebedor, lerModoContrato } from '../_shared/promo-tarefas/eventos.ts';
import {
  BUCKET_COMPROVANTES,
  criarHandlerPagamentoEfetuado,
  RecusaDeNegocio,
  type BancoComprovantes,
  type ResultadoRegistro,
} from './pagamentoEfetuado.ts';
import { criarRoteadorDeEventos } from './roteador.ts';
import { criarHandlerTriagemOk, RECUSAS as RECUSAS_TRIAGEM, type ResultadoTriagem } from './triagemOk.ts';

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

const segredos = [
  ...lerSegredos(Deno.env.get('PROMO_EVENTOS_SUPPLY')),
  ...todasAsChaves(lerChaves(Deno.env.get('PROMO_EVENTOS_WEBHOOK_SECRETS'))),
];

// Recebedor generico do kit: tipo sem efeito no Supply entra na caixa (`evento_inbox`) em vez de
// ser devolvido como `tipo_nao_suportado`.
const recebedorGenerico = criarHandlerRecebedor({
  segredos,
  caixa: criarCaixaSupabase(supabase),
  // PROMO_EVENTOS_CONTRATO: off (padrao) | avisar (log) | exigir (422 quando viola o registo).
  modoContrato: lerModoContrato(Deno.env.get('PROMO_EVENTOS_CONTRATO')),
  // PROMO_EVENTOS_ENVELOPE: v1 (padrao) | v2 (exige correlacao).
  modoEnvelope: lerModoEnvelope(Deno.env.get('PROMO_EVENTOS_ENVELOPE')),
});

Deno.serve(criarRoteadorDeEventos({
  segredos,
  generico: recebedorGenerico,
  handlers: {
    'pagamento.efetuado': criarHandlerPagamentoEfetuado({
      segredos,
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
    'triagem.ok': criarHandlerTriagemOk({ segredos, banco: bancoTriagem }),
  },
}));
