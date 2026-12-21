import { z } from "zod";
import { parseDateValue } from "@/lib/utils";

export const solicitacaoSchema = z.object({
  empresa: z.string().min(1, "Selecione a empresa"),
  vendedor: z.string().min(1, "Selecione o vendedor"),
  produto: z.string().min(2, "O nome do produto deve ter pelo menos 2 caracteres").max(200, "Nome do produto muito longo"),
  categoriaId: z.string().min(1, "Selecione a categoria"),
  quantidade: z.number().int().positive("A quantidade deve ser maior que zero"),
  tipo: z.enum(['PE_LISO', 'FAB_LISO', 'FAB_PERSONALIZADO', 'GRAVACAO_EXTERNA']),
  prazoEntrega: z.string().min(1, "Informe o prazo de entrega").refine((val) => {
    const date = parseDateValue(val);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return !isNaN(date.getTime()) && date >= today;
  }, "O prazo de entrega deve ser uma data futura"),
  observacoes: z.string().max(2000, "As observações não podem exceder 2000 caracteres").optional().default(""),
  prioridade: z.enum(['baixa', 'normal', 'alta', 'urgente']),
  valorEstimado: z.number().nonnegative("O valor estimado não pode ser negativo"),
  centroCusto: z.string().optional().default(""),
  costCenterId: z.string().min(1, "Selecione o centro de custo"),
  anexos: z.array(z.any()).optional().default([]),
  pimProductId: z.string().optional().default(""),
  pimVariantId: z.string().nullable().optional().default(null),
});

export type SolicitacaoFormData = z.infer<typeof solicitacaoSchema>;
