import { describe, it, expect } from "vitest";
import {
  ATRASO_MINUTOS,
  estadoDoDestino,
  idadeCurta,
  numero,
  podeReenfileirarEntrega,
  podeReenfileirarLegado,
  resumoFila,
  resumoLegado,
  type FilaSaudeRow,
  type OutboxLegadaRow,
} from "../filaEventos";

const linha = (o: Partial<FilaSaudeRow> = {}): FilaSaudeRow => ({
  destino: "champions",
  ativo: true,
  pendentes: 0,
  com_erro: 0,
  mortos: 0,
  sem_destino: 0,
  idade_minutos: 0,
  ...o,
});

describe("regras da fila de eventos", () => {
  it("numero aceita o bigint que o PostgREST manda como string", () => {
    expect(numero("12")).toBe(12);
    expect(numero(null)).toBe(0);
    expect(numero("x")).toBe(0);
    expect(numero(Number.NaN)).toBe(0);
  });

  it("entrega morta deixa o destino em alerta", () => {
    expect(estadoDoDestino(linha({ mortos: 1 }))).toBe("alerta");
  });

  it("destino desligado com fila acumulada e alerta", () => {
    expect(estadoDoDestino(linha({ ativo: false, pendentes: 5 }))).toBe("alerta");
    expect(estadoDoDestino(linha({ ativo: false, pendentes: 0 }))).toBe("ok");
  });

  it("erro de entrega e fila velha sao atencao, fila nova e ok", () => {
    expect(estadoDoDestino(linha({ com_erro: 2 }))).toBe("atencao");
    expect(estadoDoDestino(linha({ pendentes: 1, idade_minutos: ATRASO_MINUTOS + 1 }))).toBe("atencao");
    expect(estadoDoDestino(linha({ pendentes: 1, idade_minutos: ATRASO_MINUTOS }))).toBe("ok");
  });

  it("resumo soma a fila e nao soma o sem_destino repetido pela view", () => {
    const r = resumoFila([
      linha({ destino: "a", pendentes: 2, com_erro: 1, mortos: 1, sem_destino: 3, idade_minutos: 10 }),
      linha({ destino: "b", pendentes: 4, com_erro: 0, mortos: 0, sem_destino: 3, idade_minutos: 120 }),
    ]);
    expect(r.destinos).toBe(2);
    expect(r.pendentes).toBe(6);
    expect(r.comErro).toBe(1);
    expect(r.mortos).toBe(1);
    expect(r.semDestino).toBe(3);
    expect(r.idadeMaxima).toBe(120);
    expect(r.maisAntigo).toBe("b");
    expect(r.estados).toEqual({ ok: 0, atencao: 1, alerta: 1 });
  });

  it("fila vazia resume em zero, sem destino mais antigo", () => {
    const r = resumoFila([]);
    expect(r).toMatchObject({ destinos: 0, pendentes: 0, mortos: 0, maisAntigo: null });
  });

  it("resumo da outbox legada conta por status", () => {
    const base = { target: "zapp", endpoint: "/x", retries: 0, next_attempt_at: null, last_error: null, created_at: null };
    const linhas: OutboxLegadaRow[] = [
      { id: "1", status: "pending", ...base },
      { id: "2", status: "retrying", ...base },
      { id: "3", status: "delivered", ...base },
      { id: "4", status: "dead", ...base },
      { id: "5", status: null, ...base },
    ];
    expect(resumoLegado(linhas)).toEqual({ total: 5, pendentes: 1, retentando: 1, entregues: 1, mortos: 1 });
  });

  it("so evento morto pede botao de reenfileirar na fila legada", () => {
    const base = { id: "1", target: "zapp", endpoint: "/x", retries: 0, next_attempt_at: null, last_error: null, created_at: null };
    expect(podeReenfileirarLegado({ ...base, status: "dead" })).toBe(true);
    expect(podeReenfileirarLegado({ ...base, status: "retrying" })).toBe(false);
  });

  it("entrega ja entregue nao pede botao", () => {
    const base = { evento_id: "e", tipo: null, origem: null, destino: "champions", tentativas: 0, proxima_tentativa_em: null, ultimo_erro: null, ocorrido_em: null };
    expect(podeReenfileirarEntrega({ ...base, status: "morto" })).toBe(true);
    expect(podeReenfileirarEntrega({ ...base, status: "entregue" })).toBe(false);
  });

  it("idade curta encurta minuto, hora e dia", () => {
    expect(idadeCurta(null)).toBe("—");
    expect(idadeCurta(0)).toBe("—");
    expect(idadeCurta(42)).toBe("42 min");
    expect(idadeCurta(95)).toBe("2 h");
    expect(idadeCurta(60 * 72)).toBe("3 d");
  });
});
