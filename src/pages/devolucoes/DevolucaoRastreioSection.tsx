import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  devolucaoAceitaRastreio,
  validarRastreioDevolucao,
  type RastreioDevolucaoErros,
  type RastreioDevolucaoInput,
} from "@/lib/devolucaoRastreio";

interface Props {
  devolucao: {
    id: string;
    status: string;
    nf_devolucao: string | null;
    transportadora: string | null;
    codigo_rastreamento: string | null;
  };
  onSalvar: (id: string, input: RastreioDevolucaoInput) => Promise<boolean>;
}

const CAMPOS: { campo: keyof RastreioDevolucaoInput; label: string; placeholder: string }[] = [
  { campo: "nf_devolucao", label: "NF de devolução", placeholder: "Número da NF" },
  { campo: "transportadora", label: "Transportadora", placeholder: "Nome da transportadora" },
  { campo: "codigo_rastreamento", label: "Código de rastreio", placeholder: "Ex.: AA123456789BR" },
];

export function DevolucaoRastreioSection({ devolucao, onSalvar }: Props) {
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState<RastreioDevolucaoInput>({ nf_devolucao: "", transportadora: "", codigo_rastreamento: "" });
  const [erros, setErros] = useState<RastreioDevolucaoErros>({});

  const podeEditar = devolucaoAceitaRastreio(devolucao.status);

  const abrirEdicao = () => {
    setForm({
      nf_devolucao: devolucao.nf_devolucao ?? "",
      transportadora: devolucao.transportadora ?? "",
      codigo_rastreamento: devolucao.codigo_rastreamento ?? "",
    });
    setErros({});
    setEditando(true);
  };

  const salvar = async () => {
    const { erros: invalidos } = validarRastreioDevolucao(form);
    setErros(invalidos);
    if (Object.keys(invalidos).length > 0) return;
    setSalvando(true);
    try {
      if (await onSalvar(devolucao.id, form)) setEditando(false);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-2" data-testid="devolucao-rastreio">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Envio ao fornecedor</p>
        {podeEditar && !editando && (
          <Button variant="ghost" size="sm" onClick={abrirEdicao}>Editar</Button>
        )}
      </div>

      {editando ? (
        <div className="space-y-3">
          {CAMPOS.map(({ campo, label, placeholder }) => (
            <div key={campo}>
              <Label htmlFor={`devolucao-${campo}`}>{label}</Label>
              <Input
                id={`devolucao-${campo}`}
                value={form[campo]}
                placeholder={placeholder}
                disabled={salvando}
                aria-invalid={!!erros[campo]}
                onChange={(e) => setForm((f) => ({ ...f, [campo]: e.target.value }))}
              />
              {erros[campo] && <p role="alert" className="mt-1 text-xs text-destructive">{erros[campo]}</p>}
            </div>
          ))}
          <div className="flex gap-2">
            <Button size="sm" onClick={salvar} disabled={salvando} className="flex-1">
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditando(false)} disabled={salvando} className="flex-1">
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-1 text-sm">
          {CAMPOS.map(({ campo, label }) => (
            <div key={campo}>
              <span className="text-muted-foreground">{label}:</span>{" "}
              <span className="font-medium">{devolucao[campo] || "—"}</span>
            </div>
          ))}
          {podeEditar && !devolucao.nf_devolucao && !devolucao.codigo_rastreamento && (
            <p className="text-xs text-muted-foreground">Informe a NF de devolução e o rastreio para acompanhar o envio.</p>
          )}
        </div>
      )}
    </div>
  );
}
