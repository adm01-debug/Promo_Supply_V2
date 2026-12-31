interface Pergunta {
  id: string;
  ordem: number;
  type: string;
  pergunta: string;
}

interface Props {
  perguntas: Pergunta[];
  /** `sourcing_responses.respostas`: `{ id da pergunta: valor }`, gravado pelo portal. */
  respostas: unknown;
  observacoes: string | null;
}

function texto(tipo: string, valor: unknown): string {
  if (valor == null) return "Sem resposta";
  if (Array.isArray(valor)) return valor.join(", ");
  if (typeof valor === "number") return valor.toLocaleString("pt-BR", { maximumFractionDigits: 6 });
  // Data pura (aaaa-mm-dd): sem `new Date`, que mudaria o dia pelo fuso.
  return tipo === "date" ? String(valor).split("-").reverse().join("/") : String(valor);
}

/** Questionário e observações de uma proposta, na aba Respostas do processo. */
export function RespostasDaProposta({ perguntas, respostas, observacoes }: Props) {
  const dadas = (respostas && typeof respostas === "object" ? respostas : {}) as Record<string, unknown>;
  // Proposta que o comprador registrou à mão não tem questionário respondido: nada a listar.
  const lista =
    Object.keys(dadas).length === 0
      ? []
      : perguntas.filter((p) => p.type !== "file").sort((a, b) => a.ordem - b.ordem);
  if (lista.length === 0 && !observacoes) return null;

  return (
    <div className="mt-3 space-y-3 border-t border-border pt-3">
      {lista.length > 0 && (
        <dl className="space-y-2">
          {lista.map((p) => (
            <div key={p.id}>
              <dt className="text-xs text-muted-foreground">{p.pergunta}</dt>
              <dd className="text-sm whitespace-pre-line break-words">{texto(p.type, dadas[p.id])}</dd>
            </div>
          ))}
        </dl>
      )}
      {observacoes && (
        <div>
          <p className="text-xs text-muted-foreground">Observações</p>
          <p className="text-sm whitespace-pre-line break-words">{observacoes}</p>
        </div>
      )}
    </div>
  );
}
