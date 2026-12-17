import { useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkPlus, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useSavedFilters } from '@/hooks/useSavedFilters';

export interface SavedFiltersMenuProps<T extends Record<string, unknown>> {
  /** Mesma chave de escopo da tela (ex.: "solicitacoes", "acompanhamento"). */
  entityType: string;
  /** Lê os filtros que estão na tela agora. */
  takeSnapshot: () => T;
  /** Aplica um preset salvo na tela. */
  applySnapshot: (valores: T) => void;
  /**
   * Quando true, o preset marcado como padrão é aplicado UMA vez, ao abrir a tela.
   * A tela só deve passar true quando não há filtro em uso: o último filtro usado
   * (useAccountFilters) é do usuário e não pode ser atropelado pelo padrão.
   */
  aplicarPadraoAoAbrir?: boolean;
  className?: string;
}

/**
 * Menu de filtros salvos: salva os filtros da tela com um nome, aplica, marca o padrão e
 * apaga. Fonte: `public.saved_filters`, por usuário e por tela.
 */
export function SavedFiltersMenu<T extends Record<string, unknown>>({
  entityType,
  takeSnapshot,
  applySnapshot,
  aplicarPadraoAoAbrir = false,
  className,
}: SavedFiltersMenuProps<T>) {
  const { filtros, padrao, isLoading, isError, gravando, salvar, definirPadrao, remover, temConta } =
    useSavedFilters(entityType);
  const [dialogoAberto, setDialogoAberto] = useState(false);
  const [nome, setNome] = useState('');
  // Guarda de uma vez so: `applySnapshot` e closure nova a cada render, entao o efeito
  // reexecuta, mas o ref impede aplicar o padrao duas vezes (e atropelar o usuario).
  const padraoAplicadoRef = useRef(false);

  useEffect(() => {
    if (padraoAplicadoRef.current || !aplicarPadraoAoAbrir || isLoading || !padrao) return;
    padraoAplicadoRef.current = true;
    applySnapshot(padrao.filters as T);
  }, [aplicarPadraoAoAbrir, isLoading, padrao, applySnapshot]);

  if (!temConta) return null;

  const confirmarSalvar = async () => {
    const ok = await salvar(nome, takeSnapshot());
    if (ok) {
      setNome('');
      setDialogoAberto(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className={className} data-testid={`filtros-salvos-${entityType}`}>
            <Bookmark className="mr-2 h-4 w-4" aria-hidden="true" />
            Filtros salvos
            {filtros.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {filtros.length}
              </Badge>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuLabel>Meus filtros desta tela</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {isLoading ? (
            <DropdownMenuItem disabled>Carregando…</DropdownMenuItem>
          ) : isError ? (
            <DropdownMenuItem disabled>Não foi possível ler seus filtros salvos</DropdownMenuItem>
          ) : filtros.length === 0 ? (
            <DropdownMenuItem disabled>Nenhum filtro salvo ainda</DropdownMenuItem>
          ) : (
            filtros.map((f) => (
              <div key={f.id} className="flex items-center gap-1 px-1">
                <button
                  type="button"
                  className="flex-1 truncate rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                  onClick={() => applySnapshot(f.filters as T)}
                >
                  {f.name}
                  {f.is_default && (
                    <Badge variant="outline" className="ml-2 text-[10px] font-normal">
                      padrão
                    </Badge>
                  )}
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={gravando}
                  aria-label={f.is_default ? `Tirar ${f.name} do padrão` : `Usar ${f.name} como padrão`}
                  onClick={() => void definirPadrao(f.id)}
                >
                  <Star className={`h-3.5 w-3.5 ${f.is_default ? 'fill-current' : ''}`} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={gravando}
                  aria-label={`Apagar ${f.name}`}
                  onClick={() => void remover(f.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            ))
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setDialogoAberto(true)}>
            <BookmarkPlus className="mr-2 h-4 w-4" aria-hidden="true" />
            Salvar filtros atuais
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={dialogoAberto} onOpenChange={setDialogoAberto}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Salvar filtros atuais</DialogTitle>
            <DialogDescription>
              O filtro fica só na sua conta, nesta tela. Salvar com um nome que já existe substitui o anterior.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Urgentes da minha área"
            aria-label="Nome do filtro"
            maxLength={60}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void confirmarSalvar();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogoAberto(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void confirmarSalvar()} disabled={gravando || nome.trim() === ''}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
