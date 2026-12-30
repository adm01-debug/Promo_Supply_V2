import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// QA 104: o clique em "exportar" gerava um CSV so com o cabecalho em branco
// porque a lista de colunas ia vazia, e mesmo assim anunciava sucesso.
//
// Etapa E181: a lista nao gera mais arquivo no navegador. O botao abre o pedido
// de exportacao (motivo + recorte vao para a trilha) e o arquivo sai por quem
// tem permissao. Estes testes guardam o contrato novo.
const FONTE = join(process.cwd(), 'src/pages/pedidos/Pedidos.tsx');

async function fonte() {
  return readFile(FONTE, 'utf8');
}

describe('exportacao de pedidos', () => {
  it('nao gera arquivo no navegador a partir da lista', async () => {
    const src = await fonte();
    expect(src).not.toMatch(/exportToCSV\(/);
    expect(src).not.toMatch(/downloadCSV\(/);
  });

  it('o botao pede a exportacao com a origem e o recorte da tela', async () => {
    const src = await fonte();
    expect(src).toContain('usePedidoExportacao');
    expect(src).toMatch(/pedirExportacao\(\{[\s\S]*?origem: 'pedidos'/);
    expect(src).toMatch(/pedirExportacao\(\{[\s\S]*?entidade: 'pedido'/);
    expect(src).toMatch(/pedirExportacao\(\{[\s\S]*?filtros: \{/);
  });

  it('nao anuncia sucesso quando nao ha pedido para exportar', async () => {
    const src = await fonte();
    const bloco = src.match(/const handlePedirExportacao[\s\S]*?\n {2}\};/);
    expect(bloco).not.toBeNull();
    const corpo = bloco ? bloco[0] : '';
    expect(corpo).toMatch(/filteredPedidos\.length === 0/);
    expect(corpo).toContain('return;');
  });
});