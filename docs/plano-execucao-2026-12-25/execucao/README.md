# Livro de execução — Plano de 200 etapas

Este diretório é o **registro único** de execução do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).
Cada etapa concluída vira um arquivo `E<NNN>.md` aqui, com a prova do que foi feito.
Nenhuma etapa pode ser marcada como concluída no `plano_200_etapas.csv` sem o arquivo correspondente.

## Estado do plano

| Campo | Valor |
| --- | --- |
| Commit de referência da abertura | `8cf4ff10b14aa363c1d90aabd6f06ed9228b986b` |
| Data da abertura | 2026-12-25 |
| Esquema de IDs da auditoria | `B<seção>-<linha>` sobre `docs/auditoria-revalidacao-2026-11-29.md` no commit `3881673` |
| Etapas no plano | 200 |
| Liberadas | 140 |
| Bloqueadas por decisão do dono (D01–D31) | 60 |
| Liberadas sem aprovação humana | 122 |

Prova do esquema de IDs (B1-263):

```
$ git show 3881673:docs/auditoria-revalidacao-2026-11-29.md | sed -n 263p
| `etapa-001` | Senha da conta admin de QA saiu dos testes, mas foi recolocada em claro no ledger do QA | PARCIAL | alto
```

## Modelo do arquivo de evidência

Todo `E<NNN>.md` segue este formato. Campo sem prova preenchida é etapa **não** concluída.

```markdown
# E<NNN> — <título da etapa>

- **Data:** AAAA-MM-DD HH:MM (America/Sao_Paulo)
- **Agente:** <nome da sessão> / <modelo>
- **Branch / PR:** <branch> / #<número>
- **Commit base:** <sha da main no momento da execução>
- **Rastro na auditoria:** <IDs B<seção>-<linha> ou "estrutural">
- **Aprovação humana:** <não exigida | quem aprovou, quando, onde está o registro>

## O que foi feito

<descrição objetiva, no passado>

## Arquivos tocados

| Arquivo | Ação |
| --- | --- |
| <caminho> | criado / alterado / removido |

## Prova

<saída de comando, consulta SQL, link de run de CI, request real>
<Se a prova não existe, escreva "NÃO VERIFICADO" e o motivo.>

## Checklist de conclusão

- [ ] <cada item do checklist da etapa>
```

## Regra de prova

Uma etapa só entra como concluída com prova **executada**, não com "deve funcionar".
Prova inválida: nome de branch, título de PR, comentário de agente, arquivo existente sem o conteúdo certo.
Prova válida: saída de comando, resultado de consulta, link de run verde, request real com resposta.

## Aprovações

Ver [APROVACOES.md](APROVACOES.md).