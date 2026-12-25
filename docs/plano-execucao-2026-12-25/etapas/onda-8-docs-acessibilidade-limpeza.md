# Onda 8 — Acessibilidade, documentos que prometem o que não existe e limpeza (E172 a E190)

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano).

**Objetivo de negócio:** o sistema fica utilizável por leitor de tela nos pontos apontados e a documentação para de afirmar coisas que o código não faz — quem ler um documento do repositório (pessoa ou agente) decide com base em fatos.
**Depende de:** Ondas 1 a 7 (os textos descrevem o estado depois das correções). **Paralelismo:** E172 ∥ E173; documentos em arquivos diferentes andam em paralelo; a trilha do Atlas é sequencial (E179 → E180 → E181 → E183). **Fecha com:** E190.
**Regra da onda:** documento corrigido cita a medição de onde veio o número (comando ou consulta e data); número que envelhece a cada sprint é trocado por "ver arquivo gerado".

### E172 — Diálogos com descrição para leitor de tela (componentes)
- **Rastreio:** B5-948, B5-963
- **Onda / ordem:** Onda 8 · depende de: E002 · paralelo com: E173, E176, E178
- **Objetivo de negócio:** quem usa leitor de tela ouve do que trata cada janela em vez de uma referência vazia.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B5-948: 36 arquivos com `aria-describedby="dialog-desc"` e só `PunchOutCatalogs.tsx` tinha a descrição correspondente; B5-963: `ApprovalModals.tsx:35` no mesmo caso. No HEAD de 25/12 há 38 ocorrências.
- **Escopo — fazer:** nos arquivos de `src/components/**`: renderizar uma descrição real ligada ao atributo, ou remover o atributo quando a janela não precisa de descrição.
- **Escopo — NÃO fazer:** arquivos de `src/pages/**` (E173); mudar layout ou texto visível.
- **Arquivos/objetos esperados:** arquivos de `src/components/**` listados por `git grep -l 'aria-describedby="dialog-desc"' src/components`
- **Checklist de conclusão:**
  - [ ] 🔄 Lista dos arquivos de `src/components` com o atributo, medida no HEAD
  - [ ] Em cada arquivo da lista: o `id` referenciado existe no mesmo diálogo, ou o atributo foi removido
  - [ ] Teste automatizado: 2 diálogos da lista expõem descrição acessível
  - [ ] Inventário atualizado: B5-963 → resolvido (E172); B5-948 → parcial (E172), conclui em E173
  - [ ] CP-R1 completo
- **Evidência a anexar:** lista antes/depois e teste.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E173 — Diálogos com descrição para leitor de tela (páginas)
- **Rastreio:** B5-948
- **Onda / ordem:** Onda 8 · depende de: E002 · paralelo com: E172, E176, E178
- **Objetivo de negócio:** o mesmo ganho de E172 nas janelas que vivem dentro das páginas.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B5-948 (ver E172); parte dos 36 arquivos está em `src/pages/**`.
- **Escopo — fazer:** o mesmo tratamento de E172 nos arquivos de `src/pages/**`.
- **Escopo — NÃO fazer:** arquivos de `src/components/**` (E172).
- **Arquivos/objetos esperados:** arquivos de `src/pages/**` listados por `git grep -l 'aria-describedby="dialog-desc"' src/pages`
- **Checklist de conclusão:**
  - [ ] 🔄 Lista dos arquivos de `src/pages` com o atributo, medida no HEAD
  - [ ] Depois de E172 e E173: nenhum `aria-describedby="dialog-desc"` sem o `id` correspondente no mesmo arquivo (comando e saída registrados)
  - [ ] Inventário atualizado: B5-948 → resolvido (E172, E173)
  - [ ] CP-R1 completo
- **Evidência a anexar:** lista antes/depois e saída do comando final.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E174 — Campos com rótulo e controles com nome; regra de lint passa a barrar
- **Rastreio:** B5-947, B5-954
- **Onda / ordem:** Onda 8 · depende de: E172, E173 · paralelo com: E177, E179
- **Objetivo de negócio:** todo campo de formulário tem nome para leitor de tela e o erro não volta, porque o lint passa a recusar.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · G · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B5-947: 171 campos sem rótulo associado em 44 arquivos, com a regra `jsx-a11y/label-has-associated-control` em aviso (`eslint.config.js:32`); B5-954: 26 controles sem nome acessível em 9 arquivos, entre eles a área de assinatura (`DigitalSignature.tsx:317`).
- **Escopo — fazer:** medir as ocorrências atuais; associar rótulo a cada campo e nome a cada controle; ao zerar, promover a regra de aviso para erro.
- **Escopo — NÃO fazer:** promover a regra antes de zerar; redesenhar formulários.
- **Arquivos/objetos esperados:** arquivos apontados por `npx eslint src --rule 'jsx-a11y/label-has-associated-control: error'`, `src/components/compras/DigitalSignature.tsx`, `eslint.config.js`
- **Checklist de conclusão:**
  - [ ] 🔄 Contagem atual por regra registrada (comando e saída)
  - [ ] As regras de rótulo e de nome acessível devolvem 0 ocorrências
  - [ ] `eslint.config.js` com a regra em erro e `npm run lint` verde
  - [ ] Inventário atualizado: B5-947, B5-954 → resolvido (E174)
  - [ ] CP-R1 completo
- **Evidência a anexar:** contagem antes/depois e saída do lint.
- **Rollback:** RB-R1
- **Se travar:** ST; se o volume não couber em um PR revisável, entregar por pasta em PRs seguidos da mesma etapa e promover a regra só no último.

### E175 — Botões de escolha, seletor usado como ação e 4 pontos a reconferir
- **Rastreio:** B5-949, B5-953, B5-955, B5-960, B5-961, B5-965
- **Onda / ordem:** Onda 8 · depende de: E174 · paralelo com: E184, E187
- **Objetivo de negócio:** leitor de tela anuncia qual prioridade está marcada e o cadastro de fornecedor não usa um seletor para disparar ação.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B5-960: botões de prioridade/metodologia em `SolicitacaoFormSteps.tsx:146,327` sem `aria-pressed` (segue sem no HEAD de 25/12); B5-965: `FornecedorModal.tsx:183` usa `<Select>` sem valor como comando. Não verificáveis na auditoria: rótulo exibido no seletor de status do contrato (B5-949), botão de prévia da seleção (B5-953), linha clicável de pedidos (B5-955) e aviso de lint na área de anexos (B5-961).
- **Escopo — fazer:** `aria-pressed` nos botões; trocar o seletor-ação por menu/botão de comando; conferir os 4 pontos e corrigir só o que se confirmar.
- **Escopo — NÃO fazer:** refazer o formulário de solicitação.
- **Arquivos/objetos esperados:** `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`, `src/components/compras/FornecedorModal.tsx`, `src/components/compras/ContractModal.tsx` (se confirmado)
- **Checklist de conclusão:**
  - [ ] 🔄 Os 2 achados reconfirmados no HEAD
  - [ ] ⚠ Os 4 pontos conferidos, cada um com "confirmado → corrigido" ou "não se confirma" e a evidência
  - [ ] Teste: botão marcado expõe `aria-pressed="true"`; adicionar ramo no fornecedor funciona por teclado
  - [ ] Resultado registrado + decisão de fluxo para os 4 pontos
  - [ ] Inventário atualizado: os 6 IDs → resolvido (E175)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e tabela dos 4 pontos.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E176 — Idiomas: cumprir a promessa de 3 idiomas ou corrigir a promessa
- **Rastreio:** B3-650, B4-853, B4-885, B4-889
- **Onda / ordem:** Onda 8 · depende de: E005 · paralelo com: E172, E173, E178
- **Objetivo de negócio:** o sistema não anuncia inglês e espanhol enquanto 99% das telas só existem em português.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · sim
- **Decisão pendente:** D29
- **Contexto mínimo (da auditoria):** `README.md:12,56` anuncia "Multi-idioma: PT-BR, EN, ES"; existem `src/locales/{pt,en,es}/translation.json` (77 chaves), mas só 3 arquivos usam `useTranslation` (igual no HEAD de 25/12).
- **Escopo — fazer:** D29 = (A) assumir português: corrigir o README, tirar o seletor de idioma da interface e manter os arquivos de tradução como base futura; ou (B) traduzir: esta etapa mede a cobertura, entrega as telas de maior uso e registra o restante por módulo.
- **Escopo — NÃO fazer:** tradução automática sem revisão; apagar `src/locales`.
- **Arquivos/objetos esperados:** `README.md` (linhas de idioma), componente do seletor de idioma em `src/features/layout/components/` ⚠ confirmar caminho na execução, `src/locales/**` (se B)
- **Checklist de conclusão:**
  - [ ] 🔄 Medição atual: arquivos que usam tradução × total de telas (comando e saída)
  - [ ] Resposta de D29 registrada (quem/quando)
  - [ ] Se (A): README sem a promessa e seletor fora da interface; se (B): lista das telas traduzidas e das pendentes, com a medição
  - [ ] Inventário atualizado: os 4 IDs → resolvido (E176) ou parcial com a lista pendente (se B)
  - [ ] CP-R1 completo
- **Evidência a anexar:** medição e captura.
- **Rollback:** RB-R1
- **Se travar:** ST; sem resposta em D29: aplicar (A).

### E177 — Documento de segurança (SECURITY.md) alinhado ao que existe
- **Rastreio:** B2-331, B3-618, B3-619, B3-621, B3-622, B4-869, B4-870, B4-871
- **Onda / ordem:** Onda 8 · depende de: E021, E176 · paralelo com: E174, E178, E179
- **Objetivo de negócio:** o documento de segurança deixa de citar números, funções e ferramentas que não correspondem ao sistema.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `DOCS/SECURITY.md` trazia data de auditoria de 19/06, contagem antiga de avisos do linter, duas funções descritas como usadas pela interface sem chamador, e um processo de revisão que cita ferramentas que não existem no repositório (`:3,11,28-39,86-87`). A classificação vigente está em `docs/agentes/secdef-classificacao.md`. A frase "14 (todos" já não aparece no HEAD de 25/12.
- **Escopo — fazer:** reescrever as seções apontadas citando a medição vigente e o processo real de revisão (o que roda no CI e o que é manual do dono); atualizar a data; se E021 registrou divergência no texto de passkey/MFA do README, corrigir essa frase.
- **Escopo — NÃO fazer:** detalhar falha de segurança aberta além do que a auditoria já publica (repositório público: citar o ID do item); alterar permissão no banco.
- **Arquivos/objetos esperados:** `DOCS/SECURITY.md`, `README.md` (frase de passkey/MFA, só se E021 apontou)
- **Checklist de conclusão:**
  - [ ] 🔄 Cada um dos 8 pontos conferido no HEAD ("ainda presente" ou "já corrigido", com a linha)
  - [ ] Nenhuma menção a ferramenta inexistente (`git grep -n "supabase--linter\|security--run_security_scan" DOCS/SECURITY.md` devolve 0)
  - [ ] Números citados trazem a fonte e a data da medição
  - [ ] Inventário atualizado: os 8 IDs → resolvido (E177)
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff e tabela dos 8 pontos.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E178 — Documento de backup (BACKUP_STRATEGY.md) dizendo a verdade
- **Rastreio:** B3-624, B3-625, B3-627
- **Onda / ordem:** Onda 8 · depende de: E129 · paralelo com: E172, E176, E177
- **Objetivo de negócio:** o dono lê no documento qual backup existe de fato e o que continua sem cópia.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `DOCS/BACKUP_STRATEGY.md:69-70` cita espelhamento de buckets com nomes que não existem (B3-624); `:16` cita um arquivo `.env.production` que não existe (B3-625); o roteiro mensal de verificação e o registro em "changelog de engenharia" não acontecem (B3-627).
- **Escopo — fazer:** corrigir nomes de buckets pelos reais; dizer onde os segredos vivem (secret do serviço); descrever o backup conforme o resultado de E129; marcar como lacuna declarada o que não existe (espelhamento de arquivos, verificação mensal).
- **Escopo — NÃO fazer:** criar rotina de backup (E129); prometer verificação que ninguém fará.
- **Arquivos/objetos esperados:** `DOCS/BACKUP_STRATEGY.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 trechos reconfirmados no HEAD
  - [ ] Nomes de bucket do documento = nomes existentes em produção (lista de E003)
  - [ ] Cada rotina citada tem "existe (onde roda)" ou "não existe (lacuna)"
  - [ ] Inventário atualizado: B3-624, B3-625, B3-627 → resolvido (E178)
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E179 — Atlas do código: CI e provedor de IA corretos
- **Rastreio:** B3-632, B3-633, B3-637, B3-667, B4-864, B4-866
- **Onda / ordem:** Onda 8 · depende de: E112 · paralelo com: E174, E177, E178
- **Objetivo de negócio:** quem consulta o Atlas encontra o pipeline e o provedor de IA que o sistema realmente usa.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `DOCS/CODEBASE_ATLAS/10_TESTES_CI.md:55,57` descreve um `ci.yml` inexistente e a ferramenta `tsgo` (o real é `main.yml` e `tsc --noEmit`); `05_EDGE_FUNCTIONS.md:26` e `01_ARQUITETURA_GERAL.md:15` citam "Lovable AI Gateway" (o código usa outro provedor, em `_shared/ai_gateway.ts`); `DOCS/AUDITORIA_QA_2026Q3.md:10,22` também cita `tsgo`. Presentes no HEAD de 25/12.
- **Escopo — fazer:** reescrever a seção de CI com os passos reais do workflow (já com o resultado de E112); trocar ferramenta e provedor pelos reais.
- **Escopo — NÃO fazer:** alterar workflow; atualizar contagens e rotas (E180).
- **Arquivos/objetos esperados:** `DOCS/CODEBASE_ATLAS/10_TESTES_CI.md`, `DOCS/CODEBASE_ATLAS/05_EDGE_FUNCTIONS.md` (seção de IA), `DOCS/CODEBASE_ATLAS/01_ARQUITETURA_GERAL.md` (linha do provedor), `DOCS/AUDITORIA_QA_2026Q3.md` (menção a `tsgo`)
- **Checklist de conclusão:**
  - [ ] 🔄 Trechos reconfirmados no HEAD
  - [ ] `git grep -n "tsgo\|ci\.yml\|Lovable AI Gateway" DOCS` devolve 0 (ou só em documento marcado como histórico)
  - [ ] Passos de CI descritos = passos de `.github/workflows/main.yml` no HEAD (conferência linha a linha registrada)
  - [ ] Inventário atualizado: os 6 IDs → resolvido (E179)
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff e grep.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E180 — Atlas do código: contagens, rotas e mapas atualizados
- **Rastreio:** B3-635, B3-639, B3-641, B3-643, B3-644, B3-645, B3-661, B4-863, B4-867, B4-868, B5-940
- **Onda / ordem:** Onda 8 · depende de: E076, E179 · paralelo com: E184, E188
- **Objetivo de negócio:** os mapas de telas, funções e tabelas batem com o sistema e deixam de envelhecer a cada entrega.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** o Atlas citava 32 funções (havia 41 a 43), 123 tabelas (o arquivo de tipos tinha bem mais), uma função de limpeza já removida, chamadores errados de 2 funções (`system-simulation`, `ai-supplier-suggestion`), tabela de rotas sem 4 rotas reais e controle de acesso descrito por `usePermissions` (hoje é `requiredRole` nas rotas); os mapas escritos à mão do item 9.6 do plano de compras ficaram para trás (B5-940).
- **Escopo — fazer:** atualizar cada ponto; onde houver arquivo gerado (inventário de E076), trocar o número fixo por referência ao arquivo gerado.
- **Escopo — NÃO fazer:** reescrever o Atlas inteiro; mexer nos geradores (E186).
- **Arquivos/objetos esperados:** `DOCS/CODEBASE_ATLAS/01_ARQUITETURA_GERAL.md`, `03_FRONTEND_MAP.md`, `04_BACKEND_MAP.md`, `05_EDGE_FUNCTIONS.md`, `06_UI_COMPONENTS.md`, `09_*.md` ⚠ confirmar nome na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Tabela dos 11 pontos com o valor do documento × valor medido no HEAD (comando de cada medição)
  - [ ] Rotas do documento = rotas de `src/routes/AppRoutes.tsx` (diferença = 0)
  - [ ] Nenhum número fixo de funções/tabelas sem a fonte e a data
  - [ ] Inventário atualizado: os 11 IDs → resolvido (E180)
  - [ ] CP-R0 completo
- **Evidência a anexar:** tabela e diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E181 — Auditorias antigas marcadas como históricas e promessas fictícias retiradas
- **Rastreio:** B3-638, B3-647, B3-654, B3-658, B3-662, B3-664, B3-665, B3-669, B3-672, B3-673, B4-855, B4-856
- **Onda / ordem:** Onda 8 · depende de: E180 · paralelo com: E184, E185
- **Objetivo de negócio:** ninguém toma como atual um relatório de meses atrás que dá nota "de produção" e cita integrações que nunca existiram.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** documentos de auditoria antigos afirmam integrações Bitrix24/Banco Inter/WhatsApp "OK" sem código (B3-638, B3-654, B4-855), funções de servidor que nunca existiram (B3-662, B4-856), contagens antigas (B3-647, B3-664), uma tabela de retenção nunca criada — a solução adotada foi uma função (B3-658), referência a memória de ferramenta externa (B3-665), uma migration "aplicada" que não existe com esse nome (B3-669), nota 96/100 sem reavaliação (B3-672) e gatilhos pesados síncronos tratados como pendência assumida (B3-673).
- **Escopo — fazer:** aviso no topo de cada relatório antigo ("histórico — não reflete o sistema atual; ver auditoria de 29/11 e este plano"); retirar do diagrama de arquitetura as integrações inexistentes; corrigir a referência da memória externa; registrar B3-658 e B3-673 como "solução vigente / pendência assumida" na linha de origem.
- **Escopo — NÃO fazer:** reescrever relatórios antigos; implementar integração; apagar os arquivos.
- **Arquivos/objetos esperados:** `DOCS/AUDIT-COMPREHENSIVE-SYSTEM-REPORT.md`, `DOCS/AUDITORIA_BACKEND.md`, `DOCS/AUDITORIA_BACKEND_V2.md`, `DOCS/AUDITORIA_BACKEND_V3.md`, `DOCS/AUDITORIA_CODIGO_2026Q3.md`, `DOCS/AUDITORIA_QA_2026Q3.md`, `DOCS/CODEBASE_ATLAS/01_ARQUITETURA_GERAL.md` (diagrama), `DOCS/MELHORIAS_PENDENTES.md` (só a linha dos gatilhos)
- **Checklist de conclusão:**
  - [ ] 🔄 Os 12 pontos conferidos no HEAD
  - [ ] Os 6 relatórios antigos abrem com o aviso de histórico e a data
  - [ ] Diagrama de arquitetura sem Bitrix24/Banco Inter/WhatsApp (`git grep -n` registrado)
  - [ ] Inventário atualizado: os 12 IDs → resolvido (E181)
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E182 — Decisões de arquitetura (ADRs) e regra da pasta de páginas: cumprir ou atualizar
- **Rastreio:** B3-629, B3-630, B3-631, B3-651, B3-705, B3-706, B4-872, B4-873, B4-879, B4-880, B4-886
- **Onda / ordem:** Onda 8 · depende de: E005, E175 · paralelo com: E178, E179
- **Objetivo de negócio:** as regras de organização do código que estão escritas são as que valem — sem migração eternamente "em andamento".
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · M · sim
- **Decisão pendente:** D30
- **Contexto mínimo (da auditoria):** ADR 0001 (arquitetura por feature): só 2 features têm `schemas/`, nenhuma tem `services/`, cerca de 60 hooks seguem fora (B3-629, B4-872); ADR 0002 cita papéis e mecanismo de papel antigos (B3-630, B3-631, B4-873); `docs/conventions/pages-directory.md` lista 10 componentes a mover de `src/pages` que não foram movidos (B3-651, B3-705, B4-879, B4-886) e aponta para um `linting-roadmap.md` e um plugin que não existem (B3-706, B4-880). Link quebrado presente no HEAD de 25/12.
- **Escopo — fazer:** sempre: ADR 0002 com os papéis e o mecanismo reais; link quebrado resolvido. D30 = (A) registrar nos ADRs que a migração por feature e a regra da pasta ficam como estão (estado "parcial, congelado") e tirar a lista de pendências; ou (B) mover os 10 componentes neste PR (passa a `codigo · R1`, CP-R1) e registrar a migração dos hooks como plano próprio em "Achados fora de escopo".
- **Escopo — NÃO fazer:** migrar os ~60 hooks dentro desta etapa; instalar plugin de lint novo sem aprovação.
- **Arquivos/objetos esperados:** `DOCS/ADR/0001-*.md` ⚠ confirmar nome na execução, `DOCS/ADR/0002-auth-strategy.md`, `docs/conventions/pages-directory.md`; se (B): os 10 arquivos listados nesse documento
- **Checklist de conclusão:**
  - [ ] 🔄 Estado atual medido (features com `schemas/`/`services/`; os 10 arquivos ainda em `src/pages`)
  - [ ] Resposta de D30 registrada (quem/quando)
  - [ ] ADR 0002 cita os papéis de `src/features/auth/types/authRoles.ts` e a tabela de papéis real
  - [ ] `docs/conventions/pages-directory.md` sem link quebrado e sem lista de migração pendente (A), ou com os 10 movidos e imports corrigidos (B)
  - [ ] Inventário atualizado: os 11 IDs → resolvido (E182) ou `encerrado por decisão` (A)
  - [ ] CP-R0 completo (CP-R1 se D30 = B)
- **Evidência a anexar:** medição e diff.
- **Rollback:** RB-R0 (RB-R1 se B)
- **Se travar:** ST; sem resposta em D30: aplicar (A).

### E183 — Documentos de excelência e de melhorias: nota e pendências reais
- **Rastreio:** B3-615, B3-616, B3-617, B3-676, B3-677, B3-678, B3-679, B3-696, B4-860, B4-876, B4-877
- **Onda / ordem:** Onda 8 · depende de: E067, E112, E117, E181 · paralelo com: E184, E185
- **Objetivo de negócio:** os documentos param de dar "10/10" a áreas com pendência conhecida e de listar como feito o que não roda.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `DOCS/ENGINEERING_EXCELLENCE.md:30,50-51` promete Storybook, cabeçalhos de cache e telemetria separada por origem que não existem (B3-615, B3-616, B3-617, B4-876) e certifica 10/10 (B4-877); `DOCS/MELHORIAS_PENDENTES.md` está parado em 13/07, cita 5 rotinas auto-invocadas (eram 9), "Testes 10/10" e dois scripts "bloqueantes de CI" que nenhum workflow chama (`db-explain-analyze`, `realtime-audit`) (B3-676 a B3-679, B3-696, B4-860).
- **Escopo — fazer:** retirar ou marcar como "não planejado" o que não existe; trocar as notas por uma tabela "o que roda de fato" com a fonte (resultado de E067, E112 e E117, incluindo o destino dos 6 testes planejados); dizer que os 4 scripts são manuais; atualizar a data.
- **Escopo — NÃO fazer:** ligar os scripts ao CI (seria R3 e não está pedido); implementar Storybook ou cache.
- **Arquivos/objetos esperados:** `DOCS/ENGINEERING_EXCELLENCE.md`, `DOCS/MELHORIAS_PENDENTES.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 11 pontos conferidos no HEAD
  - [ ] Nenhuma nota "10/10" sem evidência citada; contagem de rotinas com fonte e data (E003/E066)
  - [ ] `git grep -n "Storybook" DOCS/ENGINEERING_EXCELLENCE.md` devolve 0 ou a linha diz "não planejado"
  - [ ] Inventário atualizado: os 11 IDs → resolvido (E183)
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E184 — Roteiro de reversão de migration igual ao processo real
- **Rastreio:** B3-680, B3-681, B3-682, B4-878
- **Onda / ordem:** Onda 8 · depende de: E073 · paralelo com: E175, E180, E183
- **Objetivo de negócio:** quem precisar desfazer uma mudança de banco segue um roteiro que existe e funciona.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `DOCS/RUNBOOKS/rollback-template.md` exige um roteiro por migration (0 roteiros para mais de 380 migrations), manda validar com uma ferramenta que não existe no repositório e anunciar em um canal `#eng-ops` que não é verificável (B3-680, B3-681, B3-682, B4-878).
- **Escopo — fazer:** reescrever o modelo para o processo vigente (reversão versionada em `supabase/rollbacks/`, aplicada pelo canal oficial de migration com aprovação); trocar a validação por comando real do repositório; trocar o canal pelo aviso combinado com o dono.
- **Escopo — NÃO fazer:** criar roteiros retroativos para as migrations antigas.
- **Arquivos/objetos esperados:** `DOCS/RUNBOOKS/rollback-template.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Texto reconfirmado no HEAD
  - [ ] ⚠ Canal de aviso confirmado com o dono (existe `#eng-ops`? se não, qual é o aviso real) e registrado
  - [ ] Cada passo do modelo cita arquivo, comando ou workflow que existe no repositório
  - [ ] Inventário atualizado: B3-680, B3-681, B3-682, B4-878 → resolvido (E184)
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E185 — Guias dos agentes (AGENTS.md e docs/agentes) sem números e linhas vencidos
- **Rastreio:** B1-320, B1-321, B3-689, B3-690, B3-693, B4-883, B5-931
- **Onda / ordem:** Onda 8 · depende de: E003, E165 · paralelo com: E181, E183
- **Objetivo de negócio:** os agentes que trabalham no repositório partem de instruções corretas — menos erro repetido.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `AGENTS.md:100-101` e `docs/agentes/deploy.md:30,38` citam 31 funções publicadas (eram 41) e descrevem `migrate-helper` como existente (B1-320, B3-689); `banco.md:28-30` e `github-ci.md:94` apontam a linha errada da auditoria de RLS (B1-321); `servicos-externos.md:25-26` tem 5 referências de linha vencidas (B3-690); `secdef-classificacao.md:19` afirma 20 rotinas, todas como `postgres` (B3-693); `mapa-repo.md` lista 6 scripts soltos (eram 12) (B4-883); a revisão prometida de `punchout_catalogs` nunca foi registrada (B5-931).
- **Escopo — fazer:** corrigir cada ponto pela medição atual; trocar número de linha por nome de função/passo quando possível; registrar a revisão de `punchout_catalogs` com o resultado de E165.
- **Escopo — NÃO fazer:** mudar regras de trabalho dos agentes; mover scripts.
- **Arquivos/objetos esperados:** `AGENTS.md`, `docs/agentes/deploy.md`, `docs/agentes/banco.md`, `docs/agentes/github-ci.md`, `docs/agentes/servicos-externos.md`, `docs/agentes/secdef-classificacao.md`, `docs/agentes/mapa-repo.md`, `docs/agentes/catalogo-e-fornecedores.md` ⚠ confirmar nome na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Tabela dos 7 pontos: valor do documento × valor medido (comando ou consulta e data)
  - [ ] Contagem e dono das rotinas agendadas vêm da fotografia de E003
  - [ ] `git grep -n "migrate-helper" AGENTS.md docs/agentes` devolve 0 ou só frase no passado
  - [ ] Inventário atualizado: os 7 IDs → resolvido (E185)
  - [ ] CP-R0 completo
- **Evidência a anexar:** tabela e diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E186 — Inventário e documentos gerados: geradores e textos corrigidos
- **Rastreio:** B3-694, B3-697, B3-698, B3-702, B3-704, B4-882
- **Onda / ordem:** Onda 8 · depende de: E076 · paralelo com: E187, E188
- **Objetivo de negócio:** os documentos gerados automaticamente saem certos na origem, em vez de serem corrigidos à mão a cada vez.
- **Tipo · Risco · Esforço · Aprovação humana:** ci · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `inventario/README.md:23-24` ainda descreve como não resolvida uma divergência de projeto já corrigida (B3-694, B3-702, B4-882; no HEAD de 25/12 a menção está na linha 26); `docs/ci/README.md:19` gerado não cita o passo de auditoria de RLS do `main.yml` (B3-697); o gerador `scripts/ci/gerar-matriz-edge-tabela.mjs:50-51` lista a pasta `tests` como função (B3-698); `scripts/inventario/` é a única pasta de scripts sem README (B3-704).
- **Escopo — fazer:** corrigir o texto do README do inventário; excluir `tests` no gerador (ou exigir `index.ts`) e regenerar a matriz; criar `scripts/inventario/README.md`; incluir o passo de RLS na fonte de onde `docs/ci/README.md` é gerado.
- **Escopo — NÃO fazer:** alterar o comportamento de qualquer workflow — se a fonte do README de CI for um bloco de comentário dentro do workflow, a mudança é só no comentário.
- **Arquivos/objetos esperados:** `inventario/README.md`, `scripts/ci/gerar-matriz-edge-tabela.mjs`, `docs/mapa/MATRIZ_EDGE_TABELA.md` (regenerado), `scripts/inventario/README.md` (novo), `docs/ci/README.md` (regenerado), `.github/workflows/main.yml` (só bloco de comentário `# docs:`, ⚠ confirmar na execução se é essa a fonte)
- **Checklist de conclusão:**
  - [ ] 🔄 Os 6 pontos reconfirmados no HEAD
  - [ ] Aprovação humana registrada (quem/quando) antes do merge, por tocar arquivo de workflow
  - [ ] Matriz regenerada sem a linha `tests`; `docs/ci/README.md` cita a auditoria de RLS
  - [ ] Diff do workflow limitado a linhas de comentário (conferido no PR)
  - [ ] Inventário atualizado: os 6 IDs → resolvido (E186)
  - [ ] CP-R3 completo
- **Evidência a anexar:** diff e saída dos geradores.
- **Rollback:** RB-R3 (reverter o commit)
- **Se travar:** ST; se a fonte não for o workflow, a etapa cai para `docs · R0` e segue CP-R0.

### E187 — Três documentos menores alinhados ao código
- **Rastreio:** B3-614, B3-628, B3-699
- **Onda / ordem:** Onda 8 · depende de: E002 · paralelo com: E175, E186, E188
- **Objetivo de negócio:** os guias de arquitetura deixam de ensinar um uso da ponte com o PIM que o sistema bloqueia.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `DOCS/ARCHITECTURE_GUIDE.md:36-121` descreve a ponte externa aceitando inserir/alterar/apagar/RPC, quando a lista liberada só permite leitura das views do PIM (B3-614); `DOCS/page-transitions.md:11-14` tem exemplo diferente de `config.ts` (B3-628); `docs/arsenal-auditoria/README.md:5` cita uma stack (Bitrix24, n8n etc.) que não existe neste repositório sem dizer que é material genérico (B3-699).
- **Escopo — fazer:** reescrever a seção da ponte pela lista liberada real (considerando o resultado de E162); sincronizar o exemplo de transições; marcar o arsenal como genérico.
- **Escopo — NÃO fazer:** mudar a lista liberada ou o código das transições.
- **Arquivos/objetos esperados:** `DOCS/ARCHITECTURE_GUIDE.md`, `DOCS/page-transitions.md`, `docs/arsenal-auditoria/README.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 trechos reconfirmados no HEAD
  - [ ] Operações descritas para a ponte = operações aceitas por `_shared/external-bridge-allowlist.ts` no HEAD
  - [ ] Exemplo de transições igual ao `config.ts` (comparação registrada)
  - [ ] Inventário atualizado: B3-614, B3-628, B3-699 → resolvido (E187)
  - [ ] CP-R0 completo
- **Evidência a anexar:** diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E188 — Código de segurança sem uso: remover o que ninguém chama
- **Rastreio:** B3-562, B3-655, B4-721
- **Onda / ordem:** Onda 8 · depende de: E002 · paralelo com: E180, E186, E187
- **Objetivo de negócio:** some do código a falsa impressão de proteção — funções "de segurança" que existem e não são usadas.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/security.ts`: `sanitize`, `isDangerous` e `auditLog` sem uso (só `openExternalUrl` tem consumidor) (B3-562); `secureStorage.ts` sem nenhum consumidor (B4-721); `_shared/security.ts` ainda exporta `validateTenant()` como função descontinuada que não valida nada (B3-655; presente no HEAD de 25/12, `:186`).
- **Escopo — fazer:** confirmar a ausência de chamadores e remover os trechos mortos. Recomendação do plano para o código órfão: remover (ligar exigiria definir o que proteger, o que a auditoria não pede).
- **Escopo — NÃO fazer:** remover `openExternalUrl`; mudar onde os dados de sessão são guardados.
- **Arquivos/objetos esperados:** `src/lib/security.ts`, `src/lib/secureStorage.ts` ⚠ confirmar caminho na execução, `supabase/functions/_shared/security.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 `git grep` de cada símbolo: 0 chamadores fora do próprio arquivo e de testes (saída registrada)
  - [ ] `git grep -n "validateTenant" supabase/functions src` devolve 0
  - [ ] Typecheck do front e `deno check` das funções sem erro novo
  - [ ] Inventário atualizado: B3-562, B3-655, B4-721 → resolvido (E188)
  - [ ] CP-R2 completo (1 função que importa `_shared/security.ts` chamada após o deploy)
- **Evidência a anexar:** greps e resposta real.
- **Rollback:** RB-R2
- **Se travar:** ST; se aparecer chamador, manter o símbolo e registrar.

### E189 — Caderno de pendências: levantamento de código morto atualizado
- **Rastreio:** PEN-08
- **Onda / ordem:** Onda 8 · depende de: E108, E188 · paralelo com: E186, E187
- **Objetivo de negócio:** a lista de "código que pode ser apagado" reflete o que sobrou, evitando retrabalho de quem for limpar.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** o caderno de pendências registra que `docs/pendencias/hk-dead-mortos.md` ficou desatualizado: em 17/12 havia 16 órfãos reais, 7 foram removidos (#1256) e 3 foram ligados (#1252 a #1254).
- **Escopo — fazer:** medir de novo os órfãos depois de E108 e E188 e reescrever o arquivo com a lista vigente (ou "zerado").
- **Escopo — NÃO fazer:** remover código nesta etapa.
- **Arquivos/objetos esperados:** `docs/pendencias/hk-dead-mortos.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Medição atual com o comando usado e a data
  - [ ] Arquivo lista só o que ainda existe no HEAD, com a origem de cada item
  - [ ] Inventário atualizado: PEN-08 → resolvido (E189)
  - [ ] CP-R0 completo
- **Evidência a anexar:** saída da medição e diff.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E190 — Verificação da Onda 8
- **Rastreio:** estrutural (§6, verificação de onda); cobre os IDs de E172–E189
- **Onda / ordem:** Onda 8 · depende de: E172, E173, E174, E175, E176, E177, E178, E179, E180, E181, E182, E183, E184, E185, E186, E187, E188, E189 · paralelo com: nenhuma
- **Objetivo de negócio:** certeza de que nenhum documento corrigido voltou a divergir e de que a acessibilidade ficou protegida pelo lint.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os itens de acessibilidade (seção B.5), de "documentos que prometem" (Anexo de docs, seções B.3 e B.4) e de código morto foram distribuídos em E172–E189.
- **Escopo — fazer:** reexecutar os greps de controle de cada etapa da onda; conferir CSV e matriz; conferir que o lint de acessibilidade está em erro e verde.
- **Escopo — NÃO fazer:** corrigir pendência (volta para a etapa de origem).
- **Arquivos/objetos esperados:** `execucao/E190.md`
- **Checklist de conclusão:**
  - [ ] Cada etapa da onda está `concluída`, `bloqueada (Dxx)` ou `encerrada por decisão` no CSV
  - [ ] Greps de controle de E172–E189 reexecutados no HEAD, com a saída registrada
  - [ ] Resultado registrado + decisão de fluxo: lista do que segue aberto e por quê
  - [ ] CP-L completo
- **Evidência a anexar:** saídas dos greps e resumo da onda.
- **Rollback:** RB-L
- **Se travar:** ST.
