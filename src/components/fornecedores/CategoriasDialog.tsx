import { useState } from "react";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2, Check, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useCategorias, type Categoria } from "@/hooks/useCategorias";

interface CategoriasDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Cadastro de categorias: criar, renomear, arquivar/reativar e excluir. */
export const CategoriasDialog = ({ open, onOpenChange }: CategoriasDialogProps) => {
  const { categorias, loading, error, criarCategoria, atualizarCategoria, alternarAtivo, excluirCategoria } =
    useCategorias();
  const [novoNome, setNovoNome] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nomeEditado, setNomeEditado] = useState("");
  const [paraExcluir, setParaExcluir] = useState<Categoria | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const executar = async (acao: () => Promise<boolean>): Promise<boolean> => {
    setOcupado(true);
    try {
      return await acao();
    } finally {
      setOcupado(false);
    }
  };

  const handleCriar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await executar(() => criarCategoria(novoNome))) setNovoNome("");
  };

  const handleSalvarNome = async (categoria: Categoria) => {
    if (nomeEditado.trim() === categoria.nome) {
      setEditandoId(null);
      return;
    }
    if (await executar(() => atualizarCategoria(categoria.id, { nome: nomeEditado }, "Categoria renomeada!"))) {
      setEditandoId(null);
    }
  };

  const handleExcluir = async () => {
    if (!paraExcluir) return;
    await executar(() => excluirCategoria(paraExcluir.id));
    setParaExcluir(null);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] max-w-xl max-h-[85vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>Categorias</DialogTitle>
            <DialogDescription>
              Usadas nas cotações e para ligar cada fornecedor ao que ele atende. Arquive para esconder sem perder o
              histórico.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCriar} className="flex gap-2">
            <Input
              aria-label="Nome da nova categoria"
              placeholder="Nova categoria"
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              maxLength={80}
            />
            <Button type="submit" disabled={ocupado || novoNome.trim().length === 0}>
              <Plus className="w-4 h-4 mr-1" /> Criar
            </Button>
          </form>

          {loading ? (
            <p className="text-sm text-muted-foreground py-4">Carregando categorias...</p>
          ) : error ? (
            <p role="alert" className="text-sm text-destructive py-4">
              Não foi possível carregar as categorias.
            </p>
          ) : categorias.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">Nenhuma categoria cadastrada ainda.</p>
          ) : (
            <ul className="divide-y divide-border">
              {categorias.map((categoria) => (
                <li key={categoria.id} className="flex items-center gap-2 py-2">
                  {editandoId === categoria.id ? (
                    <>
                      <Input
                        aria-label={`Novo nome de ${categoria.nome}`}
                        value={nomeEditado}
                        onChange={(e) => setNomeEditado(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void handleSalvarNome(categoria);
                          if (e.key === "Escape") setEditandoId(null);
                        }}
                        maxLength={80}
                        autoFocus
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Salvar nome"
                        disabled={ocupado}
                        onClick={() => void handleSalvarNome(categoria)}
                      >
                        <Check className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Cancelar edição"
                        onClick={() => setEditandoId(null)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <span className={categoria.ativo === false ? "flex-1 text-muted-foreground" : "flex-1"}>
                        {categoria.nome}
                      </span>
                      {categoria.ativo === false && <Badge variant="secondary">Arquivada</Badge>}
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Renomear ${categoria.nome}`}
                        disabled={ocupado}
                        onClick={() => {
                          setEditandoId(categoria.id);
                          setNomeEditado(categoria.nome);
                        }}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`${categoria.ativo === false ? "Reativar" : "Arquivar"} ${categoria.nome}`}
                        disabled={ocupado}
                        onClick={() => void executar(() => alternarAtivo(categoria))}
                      >
                        {categoria.ativo === false ? (
                          <ArchiveRestore className="w-4 h-4" />
                        ) : (
                          <Archive className="w-4 h-4" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Excluir ${categoria.nome}`}
                        disabled={ocupado}
                        onClick={() => setParaExcluir(categoria)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!paraExcluir} onOpenChange={(aberto) => !aberto && setParaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir categoria?</AlertDialogTitle>
            <AlertDialogDescription>
              "{paraExcluir?.nome}" será apagada sem volta. Se houver fornecedor, regra, solicitação ou cotação ligados a
              ela, a exclusão é recusada e você deve arquivar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleExcluir()}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
