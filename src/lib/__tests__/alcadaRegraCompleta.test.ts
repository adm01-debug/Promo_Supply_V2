import { describe, it, expect } from 'vitest';
import { regraDaAlcadaIncompleta, avisoEscalacaoParaMesmoAprovador } from '../alcadaRegraCompleta';

// E369: as 4 regras de producao estavam ativas, com prazo certo e NENHUM
// aprovador real (todas apontando para o mesmo usuario) e escalacao desligada.
// 294 etapas venceram sem subir. A tela deixava salvar assim; o teste prende o
// comportamento novo. O estado real de producao esta reproduzido no 1o caso.

const COORDENADOR = 'u-coordenador';
const DIRETOR = 'u-diretor';

describe('regraDaAlcadaIncompleta (E369)', () => {
  it('recusa a regra como esta em producao: escalacao ligada nao, destino nenhum', () => {
    const producao = {
      ativo: true,
      aprovadores: [{ user_id: DIRETOR }],
      escalacao_automatica: false,
      escalacao_para: null,
    };
    expect(regraDaAlcadaIncompleta(producao)).toBeNull();
  });

  it('recusa regra ativa sem aprovador', () => {
    const motivo = regraDaAlcadaIncompleta({
      ativo: true,
      aprovadores: [],
      escalacao_automatica: false,
    });
    expect(motivo).toContain('aprovador');
  });

  it('recusa aprovador em branco, que a tela deixa adicionar', () => {
    const motivo = regraDaAlcadaIncompleta({
      ativo: true,
      aprovadores: [{ user_id: '' }, { user_id: '   ' }],
      escalacao_automatica: false,
    });
    expect(motivo).toContain('aprovador');
  });

  it('recusa escalacao ligada sem destino', () => {
    const motivo = regraDaAlcadaIncompleta({
      ativo: true,
      aprovadores: [{ user_id: COORDENADOR }],
      escalacao_automatica: true,
      escalacao_para: null,
    });
    expect(motivo).toContain('destino');
  });

  it('subir para quem ja aprova a faixa NAO recusa -- salva e avisa (caso Joaquim interino)', () => {
    const regra = {
      ativo: true,
      aprovadores: [{ user_id: COORDENADOR }],
      escalacao_automatica: true,
      escalacao_para: COORDENADOR,
    };
    expect(regraDaAlcadaIncompleta(regra)).toBeNull();
    expect(avisoEscalacaoParaMesmoAprovador(regra)).toContain('ja aprova');
  });

  it('nao avisa quando o destino e outra pessoa', () => {
    expect(avisoEscalacaoParaMesmoAprovador({
      ativo: true,
      aprovadores: [{ user_id: COORDENADOR }],
      escalacao_automatica: true,
      escalacao_para: DIRETOR,
    })).toBeNull();
  });

  it('aceita a faixa completa: coordenador responde, diretor assume no prazo', () => {
    expect(regraDaAlcadaIncompleta({
      ativo: true,
      aprovadores: [{ user_id: COORDENADOR }],
      escalacao_automatica: true,
      escalacao_para: DIRETOR,
    })).toBeNull();
  });

  it('aceita regra inativa incompleta: e rascunho, nao alcada', () => {
    expect(regraDaAlcadaIncompleta({
      ativo: false,
      aprovadores: [],
      escalacao_automatica: false,
    })).toBeNull();
  });

  it('aceita escalacao ligada com destino em branco so se for string vazia recusada', () => {
    expect(regraDaAlcadaIncompleta({
      ativo: true,
      aprovadores: [{ user_id: COORDENADOR }],
      escalacao_automatica: true,
      escalacao_para: '  ',
    })).toContain('destino');
  });
});
