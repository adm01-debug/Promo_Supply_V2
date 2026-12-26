# ADR 0001: Arquitetura Baseada em Funcionalidades (Feature-Based Architecture)

## Status
Proposto e em implementação.

## Contexto
O projeto estava utilizando uma estrutura técnica tradicional (`hooks/`, `components/`, `schemas/`), o que dificulta a escalabilidade e a localização de lógicas relacionadas quando o sistema cresce.

## Decisão
Adotar uma estrutura baseada em funcionalidades dentro de `src/features/`. Cada funcionalidade deve conter:
- `hooks/`: Hooks específicos da funcionalidade.
- `components/`: Componentes exclusivos da funcionalidade.
- `schemas/`: Esquemas de validação (Zod) e tipos.
- `services/`: (Opcional) Chamadas de API específicas.
- `index.ts`: Ponto de entrada público da funcionalidade.

## Consequências
- **Positivas**: Melhor isolamento, facilidade de manutenção, redução de acoplamento circular.
- **Negativas**: Maior profundidade de diretórios inicialmente.
- **Regra**: Componentes compartilhados continuam em `src/components/ui` ou `src/components/common`.

## Nota de estado (26/12/2026)

A migração por feature está **parcial e congelada** — decisão D30 = (A) do plano de execução
(`docs/plano-execucao-2026-12-25/plano_200_etapas.csv`). Medição no HEAD: das 10 features em `src/features/`,
**2 têm `schemas/`** e **nenhuma tem `services/`**. Os hooks continuam majoritariamente em `src/hooks/`.
Não existe migração em lote planejada: código **novo** nasce dentro da feature; código antigo migra
oportunisticamente, na PR que já o toca. Leia este ADR como direção, não como estado atual.
