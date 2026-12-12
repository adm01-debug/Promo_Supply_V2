import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, X } from "lucide-react";
import { toast } from "sonner";
import { Fornecedor } from "@/types/legacyTypes";

const MSG_ERRO_SALVAR = "Não foi possível salvar o fornecedor. Verifique os campos destacados e tente novamente.";

interface FornecedorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fornecedor?: Fornecedor | null;
  onSave: (fornecedor: Partial<Fornecedor>, categoriaIds?: string[]) => void | Promise<unknown>;
  /** Categorias ativas para o vinculo fornecedor x categoria. Sem a lista, o bloco nao aparece. */
  categorias?: Array<{ id: string; nome: string }>;
  /** Categorias que o fornecedor ja atende (vindas de `fornecedor_categorias`). */
  categoriaIdsIniciais?: string[];
  categoriasCarregando?: boolean;
}

const ramosDisponiveis = [
  "Bolsas", "Mochilas", "Acessórios", "Canetas", "Escritório", 
  "Squeezes", "Copos", "Utilidades", "Têxtil", "Bonés", "Camisetas",
  "Eletrônicos", "Chaveiros", "Brindes Ecológicos"
];

export const FornecedorModal = ({
  open,
  onOpenChange,
  fornecedor,
  onSave,
  categorias,
  categoriaIdsIniciais,
  categoriasCarregando = false,
}: FornecedorModalProps) => {
  const [isSaving, setIsSaving] = useState(false);
  const [categoriaIds, setCategoriaIds] = useState<string[]>([]);
  const categoriasChave = (categoriaIdsIniciais ?? []).join(",");
  const [formData, setFormData] = useState({
    razao_social: "",
    nome_fantasia: "",
    cnpj: "",
    tipo: "" as Fornecedor["tipo"] | "",
    ramos: [] as string[],
    vendeProduto: "" as Fornecedor["vendeProduto"] | "",
    email: "",
    telefone: "",
    whatsapp: "",
  });

  useEffect(() => {
    if (fornecedor) {
      setFormData({
        razao_social: fornecedor.razao_social,
        nome_fantasia: fornecedor.nome_fantasia,
        cnpj: fornecedor.cnpj,
        tipo: fornecedor.tipo,
        ramos: fornecedor.ramos,
        vendeProduto: fornecedor.vendeProduto,
        email: fornecedor.email,
        telefone: fornecedor.telefone,
        whatsapp: fornecedor.whatsapp,
      });
    } else {
      setFormData({
        razao_social: "",
        nome_fantasia: "",
        cnpj: "",
        tipo: "",
        ramos: [],
        vendeProduto: "",
        email: "",
        telefone: "",
        whatsapp: "",
      });
    }
  }, [fornecedor, open]);

  useEffect(() => {
    setCategoriaIds(categoriasChave ? categoriasChave.split(",") : []);
  }, [categoriasChave, fornecedor, open]);

  const alternarCategoria = (id: string) =>
    setCategoriaIds((atuais) => (atuais.includes(id) ? atuais.filter((c) => c !== id) : [...atuais, id]));

  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // O `required` do HTML bloqueia o submit antes do estado; aqui ele marca o
  // campo culpado para o leitor de tela e para o foco.
  const aoInvalidar = (e: React.FormEvent<HTMLInputElement>) => {
    e.currentTarget.setAttribute("aria-invalid", "true");
  };
  const aoCorrigir = (e: React.FormEvent<HTMLInputElement>) => {
    e.currentTarget.removeAttribute("aria-invalid");
    if (erroSalvar) setErroSalvar(null);
  };

  const handleAddRamo = (ramo: string) => {
    if (!formData.ramos.includes(ramo)) {
      setFormData({ ...formData, ramos: [...formData.ramos, ramo] });
    }
  };

  const ramosNaoUsados = ramosDisponiveis.filter(r => !formData.ramos.includes(r));

  const handleRemoveRamo = (ramo: string) => {
    setFormData({ ...formData, ramos: formData.ramos.filter(r => r !== ramo) });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const dataToSave = {
      ...formData,
      tipo: formData.tipo || undefined,
      vendeProduto: formData.vendeProduto || undefined,
    };
    try {
      await onSave(dataToSave as Partial<Fornecedor>, categorias ? categoriaIds : undefined);
      onOpenChange(false);
    } catch {
      // Surface a fallback toast in case onSave doesn't show one.
      // Modal stays open so the user can correct and retry.
      toast.error(MSG_ERRO_SALVAR);
      setErroSalvar(MSG_ERRO_SALVAR);
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    } finally {
      setIsSaving(false);
    }
  };

  const formatCNPJ = (value: string) => {
    const numbers = value.replace(/\D/g, "").slice(0, 14);
    return numbers
      .replace(/(\d{2})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  };

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, "").slice(0, 11);
    if (numbers.length <= 10) {
      return numbers
        .replace(/(\d{2})(\d)/, "($1) $2")
        .replace(/(\d{4})(\d)/, "$1-$2");
    }
    return numbers
      .replace(/(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{5})(\d)/, "$1-$2");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby="dialog-desc" className="w-[95vw] max-w-2xl max-h-[85vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>
            {fornecedor ? "Editar Fornecedor" : "Novo Fornecedor"}
          </DialogTitle>
          <DialogDescription id="dialog-desc" className="sr-only">
            {fornecedor
              ? "Ajuste os dados do fornecedor e salve para aplicar as alterações."
              : "Preencha os dados do fornecedor e salve para cadastrá-lo."}
          </DialogDescription>
        </DialogHeader>

        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          {erroSalvar && (
            <p id="fornecedor-erro-salvar" role="alert" className="text-sm font-medium text-destructive">
              {erroSalvar}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="razao_social">Razão Social *</Label>
              <Input
                onInvalid={aoInvalidar}
                onInput={aoCorrigir}
                id="razao_social"
                value={formData.razao_social}
                onChange={(e) => setFormData({ ...formData, razao_social: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="nome_fantasia">Nome Fantasia *</Label>
              <Input
                onInvalid={aoInvalidar}
                onInput={aoCorrigir}
                id="nome_fantasia"
                value={formData.nome_fantasia}
                onChange={(e) => setFormData({ ...formData, nome_fantasia: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cnpj">CNPJ *</Label>
              <Input
                onInvalid={aoInvalidar}
                onInput={aoCorrigir}
                id="cnpj"
                value={formData.cnpj}
                onChange={(e) => setFormData({ ...formData, cnpj: formatCNPJ(e.target.value) })}
                placeholder="00.000.000/0000-00"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tipo">Tipo *</Label>
              <Select
                value={formData.tipo}
                onValueChange={(value) => setFormData({ ...formData, tipo: value as Fornecedor["tipo"] })}
              >
                <SelectTrigger id="tipo">
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IMPORTADORA">Importadora</SelectItem>
                  <SelectItem value="FABRICANTE">Fabricante</SelectItem>
                  <SelectItem value="DISTRIBUIDORA">Distribuidora</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ramos">Ramos de Atuação</Label>
            {/* Era um <Select> sem `value`, usado como acao. Dois problemas: o
                campo anunciava "selecao" para o leitor de tela quando o estado
                real sao as etiquetas abaixo, e o Radix guarda o valor escolhido
                internamente -- entao, depois de REMOVER um ramo, escolher o
                mesmo de novo nao disparava `onValueChange` e ele nao voltava.
                Menu de comando nao guarda valor: adicionar e sempre adicionar. */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  id="ramos"
                  type="button"
                  variant="outline"
                  className="w-full justify-between font-normal"
                  disabled={ramosNaoUsados.length === 0}
                >
                  {ramosNaoUsados.length === 0 ? "Todos os ramos já adicionados" : "Adicionar ramo"}
                  <ChevronDown className="w-4 h-4 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-[--radix-dropdown-menu-trigger-width] max-h-72 overflow-y-auto">
                {ramosNaoUsados.map(ramo => (
                  <DropdownMenuItem key={ramo} onSelect={() => handleAddRamo(ramo)}>
                    {ramo}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="flex flex-wrap gap-2 mt-2">
              {formData.ramos.map(ramo => (
                <Badge key={ramo} variant="secondary" className="gap-1">
                  {ramo}
                  <button type="button" aria-label={`Remover ramo ${ramo}`} onClick={() => handleRemoveRamo(ramo)}>
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>

          {categorias && (
            <div className="space-y-2">
              <p id="categorias-atendidas-label" className="text-sm font-medium leading-none">Categorias atendidas</p>
              {categorias.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma categoria ativa cadastrada. Crie em "Categorias" na lista de fornecedores.
                </p>
              ) : (
                <div
                  role="group"
                  aria-labelledby="categorias-atendidas-label"
                  aria-busy={categoriasCarregando}
                  className="flex flex-wrap gap-2"
                >
                  {categorias.map((categoria) => {
                    const marcada = categoriaIds.includes(categoria.id);
                    return (
                      <Button
                        key={categoria.id}
                        type="button"
                        size="sm"
                        variant={marcada ? "default" : "outline"}
                        aria-pressed={marcada}
                        disabled={categoriasCarregando}
                        onClick={() => alternarCategoria(categoria.id)}
                      >
                        {categoria.nome}
                      </Button>
                    );
                  })}
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Usadas para sugerir fornecedores ao criar uma cotação (RFx) da categoria.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="vendeProduto">Tipo de Produto *</Label>
            <Select
              value={formData.vendeProduto}
              onValueChange={(value) => setFormData({ ...formData, vendeProduto: value as Fornecedor["vendeProduto"] })}
            >
              <SelectTrigger id="vendeProduto">
                <SelectValue placeholder="Selecione o tipo de produto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LISO">Apenas Liso</SelectItem>
                <SelectItem value="PERSONALIZADO">Apenas Personalizado</SelectItem>
                <SelectItem value="AMBOS">Liso e Personalizado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail *</Label>
              <Input
                onInvalid={aoInvalidar}
                onInput={aoCorrigir}
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="telefone">Telefone</Label>
              <Input
                id="telefone"
                value={formData.telefone}
                onChange={(e) => setFormData({ ...formData, telefone: formatPhone(e.target.value) })}
                placeholder="(00) 0000-0000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="whatsapp">WhatsApp *</Label>
              <Input
                onInvalid={aoInvalidar}
                onInput={aoCorrigir}
                id="whatsapp"
                value={formData.whatsapp}
                onChange={(e) => setFormData({ ...formData, whatsapp: formatPhone(e.target.value) })}
                placeholder="(00) 00000-0000"
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSaving}>
              {fornecedor ? "Salvar Alterações" : "Cadastrar Fornecedor"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
