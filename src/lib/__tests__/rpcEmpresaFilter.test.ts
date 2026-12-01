import { describe, expect, it, vi } from "vitest";

import {
  chamarRpcComEmpresas,
  eErroDeAssinatura,
  ERRO_ASSINATURA_RPC,
  normalizarEmpresaIds,
} from "../rpcEmpresaFilter";

describe("normalizarEmpresaIds", () => {
  it("lista vazia e nulo viram undefined (ANY('{}') zeraria todo KPI)", () => {
    expect(normalizarEmpresaIds([])).toBeUndefined();
    expect(normalizarEmpresaIds(null)).toBeUndefined();
    expect(normalizarEmpresaIds(undefined)).toBeUndefined();
  });

  it("copia a lista quando ha recorte", () => {
    const origem = ["t1", "t2"];
    const saida = normalizarEmpresaIds(origem);
    expect(saida).toEqual(["t1", "t2"]);
    expect(saida).not.toBe(origem);
  });
});

describe("eErroDeAssinatura", () => {
  it("reconhece o codigo do PostgREST", () => {
    expect(eErroDeAssinatura({ code: ERRO_ASSINATURA_RPC })).toBe(true);
  });

  it("reconhece as mensagens conhecidas", () => {
    expect(eErroDeAssinatura({ message: "Could not find the function public.x" })).toBe(true);
    expect(eErroDeAssinatura({ message: 'function public.x(uuid, uuid[]) does not exist' })).toBe(true);
    expect(eErroDeAssinatura({ message: "Could not choose the best candidate function" })).toBe(true);
  });

  it("NAO confunde erro real com assinatura ausente", () => {
    expect(eErroDeAssinatura(null)).toBe(false);
    expect(eErroDeAssinatura({ code: "42501", message: "forbidden" })).toBe(false);
    expect(eErroDeAssinatura({ code: "PGRST301", message: "JWT expired" })).toBe(false);
    expect(eErroDeAssinatura({ message: "network error" })).toBe(false);
  });
});

describe("chamarRpcComEmpresas", () => {
  const params = { p_organization_id: "org-1" };

  it("sem recorte, chama uma vez e sem p_empresa_ids", async () => {
    const chamar = vi.fn().mockResolvedValue({ data: { total: 3 }, error: null });
    const r = await chamarRpcComEmpresas(chamar, params, []);
    expect(chamar).toHaveBeenCalledTimes(1);
    expect(chamar).toHaveBeenCalledWith({ p_organization_id: "org-1" });
    expect(r.recorteAplicado).toBe(true);
    expect(r.data).toEqual({ total: 3 });
  });

  it("com recorte, manda p_empresa_ids e nao repete quando da certo", async () => {
    const chamar = vi.fn().mockResolvedValue({ data: { total: 2 }, error: null });
    const r = await chamarRpcComEmpresas(chamar, params, ["t1"]);
    expect(chamar).toHaveBeenCalledTimes(1);
    expect(chamar).toHaveBeenCalledWith({ p_organization_id: "org-1", p_empresa_ids: ["t1"] });
    expect(r.recorteAplicado).toBe(true);
  });

  it("migration ainda nao aplicada: repete sem o parametro e avisa", async () => {
    const chamar = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { code: ERRO_ASSINATURA_RPC, message: "Could not find the function" } })
      .mockResolvedValueOnce({ data: { total: 3 }, error: null });
    const r = await chamarRpcComEmpresas(chamar, params, ["t1"]);
    expect(chamar).toHaveBeenCalledTimes(2);
    expect(chamar).toHaveBeenNthCalledWith(2, { p_organization_id: "org-1" });
    expect(r.data).toEqual({ total: 3 });
    expect(r.recorteAplicado).toBe(false);
  });

  it("erro real NAO vira retry e sobe como erro", async () => {
    const chamar = vi.fn().mockResolvedValue({ data: null, error: { code: "42501", message: "forbidden" } });
    const r = await chamarRpcComEmpresas(chamar, params, ["t1"]);
    expect(chamar).toHaveBeenCalledTimes(1);
    expect(r.error).toEqual({ code: "42501", message: "forbidden" });
    expect(r.recorteAplicado).toBe(true);
  });

  it("se a segunda tentativa tambem falhar, o erro dela e devolvido", async () => {
    const chamar = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { code: ERRO_ASSINATURA_RPC } })
      .mockResolvedValueOnce({ data: null, error: { code: "42501", message: "forbidden" } });
    const r = await chamarRpcComEmpresas(chamar, params, ["t1"]);
    expect(r.error).toEqual({ code: "42501", message: "forbidden" });
    expect(r.recorteAplicado).toBe(false);
  });
});
