import { Palette, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useProdutoPersonalizacoes, type ProdutoPersonalizacao } from '@/hooks/useProdutoPersonalizacoes';

const moeda = (v: number | null) =>
  v != null ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';

/** `posicoes_disponiveis` vem do PIM como jsonb: array de string ou de objeto com nome/label. */
export function posicoesLegiveis(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .map((p) => {
      if (typeof p === 'string') return p;
      if (p && typeof p === 'object') {
        const o = p as Record<string, unknown>;
        const nome = o.nome ?? o.name ?? o.label ?? o.posicao;
        return typeof nome === 'string' ? nome : null;
      }
      return null;
    })
    .filter((p): p is string => !!p && p.trim().length > 0);
}

/** `max_area` vem do PIM como jsonb: {largura, altura, unidade} em qualquer combinação. */
export function areaLegivel(valor: unknown): string | null {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return null;
  const o = valor as Record<string, unknown>;
  const largura = o.largura ?? o.width ?? o.largura_mm;
  const altura = o.altura ?? o.height ?? o.altura_mm;
  const unidade = typeof o.unidade === 'string' ? o.unidade : typeof o.unit === 'string' ? o.unit : 'mm';
  if (typeof largura === 'number' && typeof altura === 'number') return `${largura} × ${altura} ${unidade}`;
  return null;
}

const Preco = ({ rotulo, valor }: { rotulo: string; valor: number | null }) =>
  valor == null ? null : (
    <span className="text-xs text-muted-foreground">
      {rotulo}: <span className="font-medium text-foreground">{moeda(valor)}</span>
    </span>
  );

const Tecnica = ({ t }: { t: ProdutoPersonalizacao }) => {
  const posicoes = posicoesLegiveis(t.posicoes_disponiveis);
  const area = areaLegivel(t.max_area);
  const semPreco =
    t.preco_base == null && t.preco_por_cor == null && t.preco_por_posicao == null && t.preco_por_unidade == null;
  return (
    <Card className="p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{t.tecnica_nome}</span>
        {t.tecnica_codigo && <span className="font-mono text-xs text-muted-foreground">{t.tecnica_codigo}</span>}
        {t.recomendada && <Badge variant="default">Recomendada</Badge>}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <Preco rotulo="Base" valor={t.preco_base} />
        <Preco rotulo="Por cor" valor={t.preco_por_cor} />
        <Preco rotulo="Por posição" valor={t.preco_por_posicao} />
        <Preco rotulo="Por unidade" valor={t.preco_por_unidade} />
        {semPreco && <span className="text-xs text-muted-foreground">Preço de personalização não informado pelo PIM</span>}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {t.max_cores != null && <span>Até {t.max_cores} cor(es)</span>}
        {area && <span>Área máx.: {area}</span>}
        {t.prazo_producao_dias != null && <span>Produção: {t.prazo_producao_dias} dia(s)</span>}
      </div>
      {posicoes.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {posicoes.map((p) => (
            <Badge key={p} variant="outline" className="text-xs font-normal">
              {p}
            </Badge>
          ))}
        </div>
      )}
    </Card>
  );
};

/**
 * Técnicas de gravação do produto (espelho do PIM). Leitura apenas: o preço de
 * personalização e o cadastro vivem no Promo Gifts V4.
 */
export function ProdutoPersonalizacoes({ produtoId }: { produtoId: string }) {
  const { data: tecnicas = [], isLoading, isError, error } = useProdutoPersonalizacoes(produtoId);

  return (
    <section className="space-y-2" aria-label="Técnicas de gravação">
      <div className="flex items-center gap-2">
        <Palette className="h-4 w-4 text-muted-foreground" />
        <h4 className="font-medium">Técnicas de gravação</h4>
        {tecnicas.length > 0 && <Badge variant="secondary">{tecnicas.length}</Badge>}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : isError ? (
        <Card className="p-3 flex items-start gap-2 text-sm">
          <AlertCircle className="h-4 w-4 mt-0.5 text-destructive" />
          <span>
            Não foi possível carregar as técnicas de gravação
            {error instanceof Error ? `: ${error.message}` : '.'}
          </span>
        </Card>
      ) : tecnicas.length === 0 ? (
        <Card className="p-3 text-sm text-muted-foreground">
          Nenhuma técnica de gravação sincronizada para este produto. O cadastro é feito no PIM (Promo Gifts V4).
        </Card>
      ) : (
        <div className="space-y-2">
          {tecnicas.map((t) => (
            <Tecnica key={t.id} t={t} />
          ))}
          <p className="text-xs text-muted-foreground">
            Espelho do PIM, sincronizado em{' '}
            {new Date(tecnicas[0].sincronizado_em).toLocaleString('pt-BR')}. Alterações de técnica ou preço de
            personalização são feitas no Promo Gifts V4.
          </p>
        </div>
      )}
    </section>
  );
}
