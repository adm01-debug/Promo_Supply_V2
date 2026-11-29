## Causa

A PR #154 (mergeada) trocou as policies de entity_versions de role public para authenticated. O rls-audit considera a policy resultante (Authenticated can view versions, SELECT com USING true para role autenticado) como politica aberta e a acusa no Quality Gate.

## Correcao

Adiciona a allowlist do rls-audit a entrada para entity_versions / Authenticated can view versions, legitimando a leitura autenticada do historico de versoes (tabela sem uso ativo, sem PII).

## Verificado

- Replica do auditor contra producao: apos a migration e com a allowlist nova, 0 achados restantes.
- JSON valido (5 items).
- Nao toca codigo, so a lista de excecoes.