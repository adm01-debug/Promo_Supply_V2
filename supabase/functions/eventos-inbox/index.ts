// Edge `eventos-inbox` (RB-013): recebe `pagamento.efetuado` do Finance e entrega o comprovante
// à OC; recebe `triagem.ok` do Estoki e libera a parcela do saldo do fabricado (RN-21); recebe
// `ocorrencia.aberta` do Estoki e retém o saldo enquanto a divergência estiver aberta (RN-34). Deploy
// com verify_jwt = false (supabase/config.toml): quem chama é o despachante de cada sistema, sem
// JWT do Supply; a autenticação é a assinatura HMAC-SHA256 do kit promo-tarefas
// (`x-webhook-signature` + `x-timestamp`, janela de 5 min), com o segredo PROMO_EVENTOS_SUPPLY
// (os dois destinos usam o mesmo; vários separados por vírgula = rotação). Sem segredo
// configurado a edge recusa tudo (500).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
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

const segredos = lerSegredos(Deno.env.get('PROMO_EVENTOS_SUPPLY'));

Deno.serve(criarRoteadorDeEventos({
  segredos,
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
    'pedido.prazo_iniciado': criarHandlerPrazoIniciado({ segredos, banco: bancoPrazo }),
    'ocorrencia.aberta': criarHandlerOcorrenciaAberta({ segredos, banco: bancoOcorrencia }),
  },
}));
