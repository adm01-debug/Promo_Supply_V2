# Consolidacao das tags `arquivo/*` — 25/12/2026

## Situacao

O repositorio carregava **441 refs `refs/tags/arquivo*`** (439 `arquivo/*` + 2
`arquivo-local/*`). Elas foram criadas ao longo de dezembro pelos agentes como
backup de branches antes de removê-las. Efeito colateral medido:

| Metrica | Antes |
| --- | --- |
| Refs de tag no remoto | 439 |
| Refs de tag locais | 441 |
| Objetos alcancaveis por `--all` | 77.556 |
| Tamanho de `.git` | 325 MB |
| Tempo/peso de `git fetch` | elevado (todas as 439 refs descem em todo fetch) |

## Auditoria de conteudo (ja publicada)

Em `docs/auditoria/TAGS_ARQUIVO_AUDITORIA_261224.md` foi provado que **nenhum
trabalho de agente foi perdido**: dos 793 arquivos distintos carregados pelas
339 tags com conteudo diferente, **772 existem na main** e os 21 restantes
foram classificados um a um (6 migrations superadas ou aplicadas, 2 rollbacks,
`migrate-helper` desligado de proposito, 1 teste superado, 6 snapshots de
Windows, 1 `.env`, 3 lixos). Ver o documento para a tabela completa.

## Bundle de seguranca

Antes de remover qualquer ref, o conteudo integral das 441 tags foi congelado
em um bundle Git publicado como **asset do Release `arquivo-tags-2026-12-25`**:

- arquivo: `tags-arquivo-20261225.bundle` (28 MB)
- contem: as 441 refs, com os mesmos SHAs de objeto
- verificacao executada: `git bundle verify` → *"The bundle records a complete
  history"*; clone limpo a partir do bundle devolveu **441/441** refs com
  `git for-each-ref` **identico** ao original (zero divergencia de nome ou SHA)

Para restaurar qualquer tag no futuro:

```bash
git clone --bare tags-arquivo-20261225.bundle /tmp/restaurado
cd /tmp/restaurado && git for-each-ref refs/tags     # 441 refs
# ou, no repo principal:
git fetch /caminho/tags-arquivo-20261225.bundle 'refs/tags/*:refs/tags/*'
```

## Manifesto

`docs/auditoria/MANIFESTO_TAGS_ARQUIVO_261225.txt` lista, para cada uma das 441
tags, o **sha256 do tar do conteudo** e o **SHA do objeto**. E a prova
independente de que o bundle entregue corresponde ao que existia no repositorio
no momento da consolidacao.

```
<sha256 do tar>  <sha do objeto>  <nome da ref>
```

## Ordem das operacoes

1. Bundle gerado e verificado (441/441 refs, SHAs identicos) — **feito**
2. Manifesto com sha256 por tag — **feito**
3. Bundle publicado como asset de Release — **feito**
4. Remocao das refs no remoto — **pendente de autorizacao do dono**, por ser
   operacao irreversivel em massa

Nenhuma ref e removida antes dos passos 1–3 estarem concluidos e conferidos.
