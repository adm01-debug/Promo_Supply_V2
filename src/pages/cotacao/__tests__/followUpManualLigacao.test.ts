import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ler = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8');

describe('disparo manual de follow-up ligado de ponta a ponta', () => {
  it('Cotacao chama a edge e recarrega o registro da cotacao', () => {
    const fonte = ler(join('src', 'pages', 'cotacao', 'Cotacao.tsx'));
    expect(fonte).toContain("supabase.functions.invoke('cotacao-followup-request'");
    expect(fonte).toContain('body: { cotacao_id: cotacaoId }');
    expect(fonte).toContain('dispararFollowUpManual(');
    expect(fonte).toContain('recarregarCotacoes()');
    expect(fonte).toContain('onDisparar: handleDispararFollowUp');
  });

  it('painel so mostra o botao quando recebe o disparo', () => {
    const fonte = ler(join('src', 'components', 'compras', 'NeuralFollowUpMonitor.tsx'));
    expect(fonte).toContain('disparoManual?');
    expect(fonte).toContain('disabled={!disparoManual.disponivel || disparoManual.enviando}');
    expect(fonte).toContain('onClick={disparoManual.onDisparar}');
  });

  it('edge grava notificacao e carimba o follow-up', () => {
    const fonte = ler(join('supabase', 'functions', 'cotacao-followup-request', 'index.ts'));
    expect(fonte).toContain('insertNotification(admin');
    expect(fonte).toContain('last_follow_up_at: now.toISOString(), follow_up_status: "so_no_sistema"');
    expect(fonte).toContain('auth.getUser(token)');
  });
});
