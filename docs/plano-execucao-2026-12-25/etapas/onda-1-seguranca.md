# Onda 1 — Segurança e exposição (E006 a E029)

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano).
> Repositório público: cada etapa cita o ID do item na auditoria e não descreve a falha além do que a auditoria já publica.

**Objetivo de negócio:** fechar o que expõe a empresa (credencial, cadastro, acesso sem checagem) antes de mexer em qualquer outra coisa.
**Depende de:** Preparação (E001–E005).
**Paralelismo:** E006–E008 (credencial) em sequência; E009→E010/E011; E014→E015; E023→E024; as demais são independentes entre si. **Fecha com:** E029.

### E006 — [Dono] Trocar a senha da conta de QA que ficou exposta
- **Rastreio:** B1-263
- **Onda / ordem:** Onda 1 · depende de: E001 · paralelo com: E008, E009
- **Objetivo de negócio:** uma senha que já apareceu em arquivo público deixa de abrir qualquer porta.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** D01
- **Contexto mínimo (da auditoria):** B1-263: a credencial da conta admin de QA saiu dos testes mas foi escrita em claro em um arquivo de `docs/qa/`; como o repositório é público e o histórico do git guarda o valor, só a troca da senha resolve.
- **Escopo — fazer:** o dono (ou quem ele indicar) troca a senha da conta de QA no painel de Auth e atualiza os secrets `QA_*` usados pelo CI; o agente só confere.
- **Escopo — NÃO fazer:** reescrever histórico do git; copiar a senha antiga ou a nova para PR, commit, comentário ou evidência.
- **Arquivos/objetos esperados:** conta de QA em `auth.users` (produção); secrets `QA_USER_*`/`QA_ADMIN_*` do GitHub ⚠ confirmar nomes na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD que o arquivo citado em B1-263 ainda contém a credencial (sem reproduzir o valor)
  - [ ] Aprovação humana registrada (quem/quando) em `execucao/APROVACOES.md`
  - [ ] `updated_at` da conta de QA em produção é posterior à aprovação (consulta somente leitura)
  - [ ] Data de atualização dos secrets `QA_*` é posterior à troca
  - [ ] CP-R3 completo
- **Evidência a anexar:** data/hora da troca e da atualização dos secrets (sem valores).
- **Rollback:** RB-R3 (não se volta à senha exposta; se o CI quebrar, corrigir o secret)
- **Se travar:** ST; sem resposta do dono, E007 segue (remove o texto) e o risco fica registrado como aberto em E029.

### E007 — Remover a credencial em claro do arquivo de QA
- **Rastreio:** B1-263
- **Onda / ordem:** Onda 1 · depende de: E006 · paralelo com: E010
- **Objetivo de negócio:** quem abre o repositório deixa de encontrar e-mail e senha de administrador.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R3 · P · sim
- **Decisão pendente:** D01
- **Contexto mínimo (da auditoria):** B1-263 aponta `docs/qa/05-PROGRESSO.md:275` (linha no commit auditado; ⚠ confirmar a linha na execução) e pede trocar o valor por um marcador do tipo "<credencial oculta>".
- **Escopo — fazer:** substituir e-mail e senha pelo marcador; procurar com `git grep` outras ocorrências do mesmo valor no HEAD e tratá-las na mesma PR.
- **Escopo — NÃO fazer:** citar o valor no título, corpo ou comentários da PR; reescrever histórico.
- **Arquivos/objetos esperados:** `docs/qa/05-PROGRESSO.md`
- **Checklist de conclusão:**
  - [ ] `git grep` pelo valor antigo no HEAD devolve 0 ocorrências (comando registrado sem o valor)
  - [ ] Diff da PR não contém o valor na versão nova e o corpo da PR não o cita
  - [ ] Aprovação humana registrada (quem/quando)
  - [ ] Inventário atualizado: B1-263 → resolvido (E006, E007)
  - [ ] CP-R3 completo
- **Evidência a anexar:** link da PR e contagem do `git grep`.
- **Rollback:** RB-R0 (não reverter: reverter recoloca a credencial)
- **Se travar:** ST.

### E008 — Ligar a varredura de segredos e a proteção de push no repositório
- **Rastreio:** B5-970
- **Onda / ordem:** Onda 1 · depende de: E001 · paralelo com: E006, E009
- **Objetivo de negócio:** o GitHub passa a barrar o próximo segredo antes de ele ficar público.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** D01
- **Contexto mínimo (da auditoria):** B5-970: os documentos já dizem que o repositório é público, mas a auditoria não pôde confirmar se `secret_scanning` e `secret_scanning_push_protection` estão ligados nas configurações.
- **Escopo — fazer:** ler o estado atual pela API do GitHub; com aprovação, ligar os dois; listar alertas abertos (só contagem e tipo).
- **Escopo — NÃO fazer:** tratar alertas que apareçam (viram achado); mudar visibilidade do repositório.
- **Arquivos/objetos esperados:** configuração `security_and_analysis` do repositório `adm01-debug/Promo_Supply_V2`
- **Checklist de conclusão:**
  - [ ] Estado antes/depois de `secret_scanning` e `push_protection` registrado
  - [ ] Aprovação humana registrada (quem/quando) antes de ligar
  - [ ] Contagem de alertas abertos registrada (sem valores)
  - [ ] Inventário atualizado: B5-970 → resolvido (E008)
  - [ ] CP-R3 completo
- **Evidência a anexar:** resposta da API antes e depois (campos de status).
- **Rollback:** RB-R3 (voltar o campo ao valor anterior)
- **Se travar:** ST; se o plano do GitHub não oferecer o recurso, registrar a resposta exata da API.

### E009 — Verificar se o cadastro público pela API segue aberto
- **Rastreio:** B1-264, B1-265, B1-266
- **Onda / ordem:** Onda 1 · depende de: E003 · paralelo com: E006, E008
- **Objetivo de negócio:** saber, com dado de hoje, se um desconhecido consegue criar conta no sistema.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** a tela de cadastro foi removida e o novo usuário nasce como `viewer` (migration `20261126122905`), mas em 28/11 o snapshot mostrava `disable_signup: false` (B1-265, B1-266) e o usuário novo ainda era vinculado à empresa de produção (B1-264).
- **Escopo — fazer:** ler em E003 a configuração de Auth (`disable_signup`) e a definição atual de `handle_new_user`; registrar o que vale hoje.
- **Escopo — NÃO fazer:** criar usuário de teste em produção; alterar configuração.
- **Arquivos/objetos esperados:** `execucao/E009.md`; função `public.handle_new_user` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Valor atual de `disable_signup` registrado com data
  - [ ] Trecho de `handle_new_user` que define empresa/organização do novo usuário registrado
  - [ ] Resultado registrado + decisão de fluxo: E010 e E011 seguem, ou são dispensadas com a prova
  - [ ] CP-L completo
- **Evidência a anexar:** saída da consulta de configuração e da definição da função.
- **Rollback:** RB-L
- **Se travar:** ST.

### E010 — [Dono] Desligar o cadastro público no painel de Auth
- **Rastreio:** B1-265, B1-266
- **Onda / ordem:** Onda 1 · depende de: E009 · paralelo com: E007, E011
- **Objetivo de negócio:** só entra no sistema quem a empresa convidar.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** D02
- **Contexto mínimo (da auditoria):** B1-265 pede desligar "Allow new users to sign up" no projeto `lmypcdfsrgfftzhxawao`; esconder a aba não fecha a API.
- **Escopo — fazer:** com a resposta de D02, o dono desliga a opção; o agente relê a configuração.
- **Escopo — NÃO fazer:** mexer em provedores de login (E027) ou em usuários existentes.
- **Arquivos/objetos esperados:** configuração de Auth do projeto (campo `disable_signup`)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando)
  - [ ] Leitura posterior mostra `disable_signup: true`
  - [ ] Convite de usuário pelo admin continua funcionando (1 convite real à conta de QA ou ⚠ confirmar na execução o caminho de teste)
  - [ ] Inventário atualizado: B1-265, B1-266 → resolvido (E010)
  - [ ] CP-R3 completo
- **Evidência a anexar:** leitura da configuração antes/depois.
- **Rollback:** RB-R3 (religar a opção no painel)
- **Se travar:** ST.

### E011 — Novo usuário sem convite não entra na empresa de produção
- **Rastreio:** B1-264
- **Onda / ordem:** Onda 1 · depende de: E009 · paralelo com: E010
- **Objetivo de negócio:** mesmo que uma conta seja criada por engano, ela não enxerga dados da empresa.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D02
- **Contexto mínimo (da auditoria):** B1-264: falta a parte "vínculo de grupo explícito" — `handle_new_user` ainda preenche `tenant_id`/`current_organization_id` automaticamente para cadastro sem convite.
- **Escopo — fazer:** migration nova que altera `handle_new_user` para não vincular empresa sem convite, com arquivo de reversão em `supabase/rollbacks/`; aplicar pelo workflow `aplicar-migration-prod.yml` após aprovação.
- **Escopo — NÃO fazer:** alterar usuários existentes; mexer em policies de outras tabelas.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_handle_new_user_sem_vinculo.sql`, `supabase/rollbacks/<novo>_revert.sql`; função `public.handle_new_user`
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Arquivo de reversão existe na mesma PR
  - [ ] Definição da função em produção após o apply não preenche empresa para usuário sem convite (consulta registrada)
  - [ ] Convite existente continua vinculando a empresa do convite (teste ⚠ confirmar caminho na execução)
  - [ ] Inventário atualizado: B1-264 → resolvido (E011)
  - [ ] CP-R3 completo
- **Evidência a anexar:** run do workflow de migration e consulta da função.
- **Rollback:** RB-R3 (aplicar o arquivo de reversão pelo mesmo workflow)
- **Se travar:** ST; se D02 = manter cadastro aberto, a etapa continua válida (o vínculo é o risco).

### E012 — Bloqueio por senha errada valendo também no servidor
- **Rastreio:** B1-277, B2-333, B3-620
- **Onda / ordem:** Onda 1 · depende de: E003, E005 · paralelo com: E013, E017
- **Objetivo de negócio:** quem tenta adivinhar senha é barrado mesmo sem passar pela tela.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · M · sim
- **Decisão pendente:** D03
- **Contexto mínimo (da auditoria):** B1-277: o bloqueio após 5 erros vale só na tela; o gancho de servidor foi criado mas, pelo Anexo F, o recurso exige plano Team/Enterprise da Supabase (custo). B2-333: o hook de tela volta a liberar em erro de rede. B3-620: parâmetros de HIBP/lockout não estão no repositório.
- **Escopo — fazer:** registrar D03; se (A) contratar o plano: o dono liga o Auth Hook e o agente verifica; se (B) não contratar: registrar risco aceito e deixar o item `encerrado por decisão`; em ambos, anotar os parâmetros de senha lidos em E003.
- **Escopo — NÃO fazer:** contratar plano; mudar o fluxo de login no front; criar bloqueio alternativo por conta própria.
- **Arquivos/objetos esperados:** configuração de Auth Hooks do projeto; `execucao/E012.md`
- **Checklist de conclusão:**
  - [ ] Resposta de D03 registrada (quem/quando)
  - [ ] Se (A): leitura da configuração mostra o hook ativo e 1 tentativa com conta de QA bloqueada é recusada pela API
  - [ ] Se (B): matriz marca B1-277 e B2-333 como `encerrado por decisão` com o link da resposta
  - [ ] Parâmetros de senha/HIBP atuais registrados (fecha B3-620)
  - [ ] Inventário atualizado: B1-277, B2-333, B3-620 → resolvido (E012)
  - [ ] CP-R3 completo
- **Evidência a anexar:** leitura da configuração e resposta do dono.
- **Rollback:** RB-R3 (desligar o hook no painel)
- **Se travar:** ST; sem resposta: vale (B) provisório, item segue aberto no relatório final.

### E013 — Bucket de imagens de produto: fechar a listagem para anônimos
- **Rastreio:** B1-278
- **Onda / ordem:** Onda 1 · depende de: E003 · paralelo com: E012, E019
- **Objetivo de negócio:** as fotos continuam abrindo no catálogo, mas ninguém de fora lista o acervo inteiro.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-278: tipo e tamanho já estão travados no bucket `product-images`; continua aberta a parte "enumerável por anônimo" (policy de leitura inclui `anon` para o prefixo `products/`).
- **Escopo — fazer:** migration que restringe a policy de listagem, mantendo a leitura por URL do arquivo; reversão versionada.
- **Escopo — NÃO fazer:** tornar o bucket privado sem medir o impacto nas telas; apagar arquivos.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_storage_product_images_listagem.sql`; policy `storage_produtos_leitura_publica`
- **Checklist de conclusão:**
  - [ ] 🔄 Policy atual lida em produção e registrada
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Após o apply: listagem anônima do prefixo é recusada e 1 imagem do catálogo segue abrindo por URL
  - [ ] Inventário atualizado: B1-278 → resolvido (E013)
  - [ ] CP-R3 completo
- **Evidência a anexar:** policy antes/depois e as 2 respostas HTTP.
- **Rollback:** RB-R3
- **Se travar:** ST; se as telas dependerem de listagem anônima, parar e registrar quais.

### E014 — CORS: verificar as origens aceitas pelas funções em produção
- **Rastreio:** B4-719
- **Onda / ordem:** Onda 1 · depende de: E003 · paralelo com: E016, E017
- **Objetivo de negócio:** confirmar que só o endereço do sistema conversa com as funções de servidor.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B4-719: `health-dashboard` passou a usar `buildCorsHeaders(req)` a partir de `ALLOWED_ORIGINS`; o rate limit segue liberando em erro por decisão registrada (não é escopo). No HEAD de 25/12 existe `supabase/functions/_shared/allowed_origins.ts`.
- **Escopo — fazer:** `git grep` por `Access-Control-Allow-Origin` fixo em `supabase/functions/`; conferir em E003 se o secret `ALLOWED_ORIGINS` existe (só o nome).
- **Escopo — NÃO fazer:** alterar função ou secret.
- **Arquivos/objetos esperados:** `execucao/E014.md`; `supabase/functions/**` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Lista das funções que ainda respondem com origem `*` (ou "nenhuma")
  - [ ] Existência do secret `ALLOWED_ORIGINS` registrada (sem valor)
  - [ ] Resultado registrado + decisão de fluxo: E015 segue ou é dispensada
  - [ ] CP-L completo
- **Evidência a anexar:** saída do `git grep`.
- **Rollback:** RB-L
- **Se travar:** ST.

### E015 — CORS: restringir as funções que ainda aceitam qualquer origem
- **Rastreio:** B4-719
- **Onda / ordem:** Onda 1 · depende de: E014 · paralelo com: E018, E026
- **Objetivo de negócio:** site de terceiros não consegue chamar as funções do sistema pelo navegador de um usuário logado.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B4-719 (ver E014); a correção usa o helper compartilhado e o secret de origens permitidas.
- **Escopo — fazer:** trocar o cabeçalho fixo pelo helper nas funções listadas em E014; provisionar `ALLOWED_ORIGINS` se faltar (pelo dono).
- **Escopo — NÃO fazer:** mudar o rate limit (decisão registrada na auditoria); tocar em função fora da lista de E014.
- **Arquivos/objetos esperados:** `supabase/functions/<funções listadas em E014>/index.ts`; secret `ALLOWED_ORIGINS`
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) para o secret/deploy
  - [ ] `git grep` por origem `*` nas funções da lista devolve 0
  - [ ] Chamada real com origem do sistema responde com o cabeçalho certo; com origem estranha, sem o cabeçalho
  - [ ] Inventário atualizado: B4-719 → resolvido (E014, E015)
  - [ ] CP-R3 completo
- **Evidência a anexar:** as 2 respostas HTTP e o run do deploy.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E016 — Exigir login no portão de entrada de 4 funções de servidor
- **Rastreio:** B1-319, B4-865
- **Onda / ordem:** Onda 1 · depende de: E003 · paralelo com: E014, E019
- **Objetivo de negócio:** a produção fica igual ao que o repositório declara: essas funções só atendem quem está logado.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-319/B4-865: `supabase/config.toml` e o script de deploy já estão reconciliados; faltava um deploy que tocasse `run-audit`, `system-simulation`, `telemetry` e `process-outbox` para o gateway passar a exigir JWT (hoje valem só as checagens do próprio código).
- **Escopo — fazer:** conferir em E003 a configuração publicada das 4 funções; com aprovação, disparar o deploy pelo workflow `deploy-edge-functions.yml` listando as 4.
- **Escopo — NÃO fazer:** alterar `config.toml` ou o workflow; mexer nas funções que devem ficar sem JWT (lista do `config.toml`).
- **Arquivos/objetos esperados:** funções `run-audit`, `system-simulation`, `telemetry`, `process-outbox` em produção (campo `verify_jwt`)
- **Checklist de conclusão:**
  - [ ] 🔄 `verify_jwt` publicado das 4 funções lido antes (pode já estar certo)
  - [ ] Aprovação humana registrada (quem/quando) antes do deploy
  - [ ] Leitura posterior mostra `verify_jwt = true` nas 4
  - [ ] Chamada sem token a cada uma devolve 401
  - [ ] Inventário atualizado: B1-319, B4-865 → resolvido (E016)
  - [ ] CP-R3 completo
- **Evidência a anexar:** run do deploy e as 4 respostas HTTP.
- **Rollback:** RB-R2
- **Se travar:** ST; `process-outbox` pode ser aposentada em E071 — se já não existir, registrar e seguir com as outras 3.

### E017 — Menu: Aprovações e Auditoria só para quem tem o papel
- **Rastreio:** B1-268, B1-269
- **Onda / ordem:** Onda 1 · depende de: E002 · paralelo com: E012, E014
- **Objetivo de negócio:** o comprador comum deixa de ver no menu telas que não pode abrir.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-268/B1-269: `AppSidebar.tsx` já esconde os itens `/admin/*` com `requiredRole`, mas Aprovações e Auditoria (linhas 141–142 no commit auditado) seguem visíveis a todos; os papéis das rotas estão em `src/routes/AppRoutes.tsx:78-84`.
- **Escopo — fazer:** pôr `requiredRole` nos dois itens usando as mesmas constantes `ROLES_*` das rotas (extraídas para um módulo único); zerar o contador da seção quando os itens somem.
- **Escopo — NÃO fazer:** mudar quem pode acessar as rotas; redesenhar o menu.
- **Arquivos/objetos esperados:** `src/features/layout/components/AppSidebar.tsx`, `src/routes/AppRoutes.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD que os dois itens ainda não têm `requiredRole`
  - [ ] Teste automatizado: usuário `buyer` não vê os 2 itens; `admin` vê
  - [ ] Menu e rotas importam as constantes do mesmo módulo (`git grep` registrado)
  - [ ] Inventário atualizado: B1-268, B1-269 → resolvido (E017)
  - [ ] CP-R1 completo
- **Evidência a anexar:** saída do teste e captura do menu com perfil comum.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E018 — Indicadores de Compras e Pedidos respeitando a empresa selecionada
- **Rastreio:** B1-267
- **Onda / ordem:** Onda 1 · depende de: E002, E003 · paralelo com: E015, E026
- **Objetivo de negócio:** ao escolher uma empresa do grupo, os números do topo da tela são daquela empresa, não do grupo todo.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-267: a lista de Pedidos já filtra; faltava levar `empresaIds` até as RPCs `get_compras_dashboard_metrics` e `get_compras_sla_metrics` (parâmetro `p_empresa_ids`). No HEAD de 25/12 o `git grep p_empresa_ids` já devolve ocorrências: pode estar feito.
- **Escopo — fazer:** provar no HEAD e em produção se as duas RPCs recebem e aplicam o filtro; se o front não passar o parâmetro, completar só a passagem no hook.
- **Escopo — NÃO fazer:** criar/alterar RPC (se faltar no banco, vira R3: parar e registrar).
- **Arquivos/objetos esperados:** `src/features/**/useDashboardKPIs*` ⚠ confirmar caminho na execução; RPCs `get_compras_dashboard_metrics`, `get_compras_sla_metrics` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Assinatura atual das 2 RPCs em produção registrada
  - [ ] Com 1 empresa selecionada, o total do KPI bate com `count` filtrado por essa empresa (consulta registrada)
  - [ ] Inventário atualizado: B1-267 → resolvido (E018)
  - [ ] CP-R1 completo (ou CP-L, se nada precisou mudar)
- **Evidência a anexar:** consulta de conferência e captura dos KPIs.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E019 — Consulta de orçamento por centro de custo checando a empresa de quem pede
- **Rastreio:** B1-302
- **Onda / ordem:** Onda 1 · depende de: E003 · paralelo com: E013, E016
- **Objetivo de negócio:** usuário de uma empresa não lê orçamento de outra.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-302 (achado FN-11): 3 das 4 funções foram corrigidas; `check_budget_availability` seguia sem checar a empresa do chamador.
- **Escopo — fazer:** migration que acrescenta a checagem de empresa na função, com reversão; aplicar pelo canal oficial.
- **Escopo — NÃO fazer:** alterar as outras 3 funções; mudar a assinatura usada pelo front.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_check_budget_availability_tenant.sql`, `supabase/rollbacks/<novo>_revert.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Definição atual da função em produção registrada (pode já ter a checagem)
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Chamada com centro de custo de outra empresa é recusada; da própria empresa, responde
  - [ ] Inventário atualizado: B1-302 → resolvido (E019)
  - [ ] CP-R3 completo
- **Evidência a anexar:** run da migration e as 2 chamadas.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E020 — Endereços de retorno do login: revisar a lista permitida
- **Rastreio:** B5-951
- **Onda / ordem:** Onda 1 · depende de: E003 · paralelo com: E021, E023
- **Objetivo de negócio:** link de recuperação de senha só leva o usuário para endereço da empresa.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B5-951: suspeita de lista de Redirect URLs permissiva; é configuração do painel (Authentication > URL Configuration) e não pôde ser lida na auditoria.
- **Escopo — fazer:** ler a lista em E003; propor a lista mínima (domínios do sistema); o dono aplica no painel.
- **Escopo — NÃO fazer:** disparar e-mails de recuperação para contas reais como teste.
- **Arquivos/objetos esperados:** configuração de Auth (`site_url`, `uri_allow_list`)
- **Checklist de conclusão:**
  - [ ] 🔄 Lista atual registrada
  - [ ] Aprovação humana registrada (quem/quando) se houver mudança
  - [ ] Lista final não tem curinga fora dos domínios do sistema
  - [ ] Login e recuperação de senha da conta de QA seguem funcionando
  - [ ] Inventário atualizado: B5-951 → resolvido (E020)
  - [ ] CP-R3 completo
- **Evidência a anexar:** lista antes/depois.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E021 — Passkey: provar de ponta a ponta e dar baixa
- **Rastreio:** B3-393, B3-483, B3-541, B3-559, B4-714, B4-888, B5-971
- **Onda / ordem:** Onda 1 · depende de: E003 · paralelo com: E020, E023
- **Objetivo de negócio:** o que o sistema anuncia sobre login por biometria passa a ser verdade comprovada.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** em 29/11 o cadastro gravava o `attestationObject` sem extrair a chave e o login estava desligado por falta de verificação de assinatura (B3-483, B3-559, B4-714). Em 25/12 o README diz que cadastro e login funcionam e o texto "passkey desabilitado" não existe mais no código: precisa de prova.
- **Escopo — fazer:** apontar arquivo:linha onde `webauthn-register` extrai a chave pública e onde `webauthn-authenticate` verifica a assinatura; conferir versão publicada das 2 funções; conferir se o README descreve o estado real.
- **Escopo — NÃO fazer:** implementar verificação (se faltar, vira achado com etapa nova aprovada pelo dono).
- **Arquivos/objetos esperados:** `supabase/functions/webauthn-register/index.ts`, `supabase/functions/webauthn-authenticate/index.ts`, `README.md` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 arquivo:linha da extração da chave e da verificação de assinatura registrados (ou "ausente")
  - [ ] Funções publicadas em produção conferem com o HEAD (data do último deploy)
  - [ ] Resultado registrado + decisão de fluxo: tudo provado → baixa; algo ausente → "Achados fora de escopo" e README corrigido em E177
  - [ ] Inventário atualizado: os 7 IDs → resolvido (E021) ou reaberto com o motivo
  - [ ] CP-L completo
- **Evidência a anexar:** trechos de código citados e lista de funções publicadas.
- **Rollback:** RB-L
- **Se travar:** ST.

### E022 — Segundo fator obrigatório para administradores
- **Rastreio:** B3-484, OBS-F-02
- **Onda / ordem:** Onda 1 · depende de: E005 · paralelo com: E024, E026
- **Objetivo de negócio:** uma senha vazada de administrador, sozinha, não abre o sistema.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R3 · M · sim
- **Decisão pendente:** D04
- **Contexto mínimo (da auditoria):** B3-484: o MFA usa a API real, mas nunca é exigido no login e o QR code era inalcançável; Anexo F (OBS-F-02): zero usuários com 2FA ativo. O Anexo H registra "MFA obrigatório" como pendente por decisão.
- **Escopo — fazer:** com D04 respondida, exigir o segundo fator no login dos papéis escolhidos e garantir que a tela de cadastro do fator (QR) abre; combinar com os admins a data de corte.
- **Escopo — NÃO fazer:** exigir de todos os usuários sem decisão; recriar códigos de backup.
- **Arquivos/objetos esperados:** `src/hooks/useMFA.ts`, `src/pages/auth/Auth.tsx`, tela de configuração de MFA ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD que o login não exige o fator
  - [ ] Aprovação humana registrada (quem/quando), com a data de corte
  - [ ] Conta admin de QA sem fator é levada ao cadastro do fator; com fator, só entra após o código
  - [ ] Papel comum segue entrando sem fator (se D04 = só admins)
  - [ ] Inventário atualizado: B3-484, OBS-F-02 → resolvido (E022)
  - [ ] CP-R3 completo
- **Evidência a anexar:** gravação/capturas dos 2 logins de QA.
- **Rollback:** RB-R1
- **Se travar:** ST; sem resposta em D04, não iniciar.

### E023 — Permissão granular: mapear onde ela realmente vale
- **Rastreio:** B4-717, B3-493
- **Onda / ordem:** Onda 1 · depende de: E002 · paralelo com: E020, E021
- **Objetivo de negócio:** o dono enxerga quais telas obedecem à matriz de permissões e quais só olham o papel.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B4-717: as 44 permissões foram semeadas em produção (PR #296), mas a aplicação seguia restrita a 2 telas; B3-493: o HOC `withPermission` (`PermissionGate.tsx:58`) não tem nenhum uso.
- **Escopo — fazer:** listar usos de `PermissionGate`/`usePermission` por rota; listar rotas `/admin/*` protegidas só por papel.
- **Escopo — NÃO fazer:** alterar qualquer proteção.
- **Arquivos/objetos esperados:** `execucao/E023.md`; `src/components/security/PermissionGate.tsx` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Tabela rota × tipo de proteção (papel / permissão / nenhuma)
  - [ ] Contagem de usos de `withPermission` registrada
  - [ ] Resultado registrado + decisão de fluxo: E024 remove o HOC; ampliar a matriz para outras telas não é escopo (vira achado)
  - [ ] CP-L completo
- **Evidência a anexar:** saída dos `git grep`.
- **Rollback:** RB-L
- **Se travar:** ST.

### E024 — Remover o HOC de permissão que ninguém usa
- **Rastreio:** B4-717, B3-493
- **Onda / ordem:** Onda 1 · depende de: E023 · paralelo com: E022, E026
- **Objetivo de negócio:** some do código uma peça de segurança que parece ativa e não protege nada.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-493: `withPermission` definido e nunca usado. Ligar × remover: recomendação = remover, porque ligar muda quem acessa o quê (R3) e a auditoria não pede isso.
- **Escopo — fazer:** apagar o HOC e seus tipos órfãos; manter `PermissionGate`.
- **Escopo — NÃO fazer:** aplicar permissão granular em rotas; alterar a matriz no banco.
- **Arquivos/objetos esperados:** `src/components/security/PermissionGate.tsx`
- **Checklist de conclusão:**
  - [ ] `git grep withPermission -- src` devolve 0
  - [ ] Mapa de E023 anexado ao inventário como estado final de B4-717
  - [ ] Inventário atualizado: B3-493, B4-717 → resolvido (E023, E024)
  - [ ] CP-R1 completo
- **Evidência a anexar:** saída do `git grep` e do typecheck.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E025 — Rotinas de segurança que existem no banco mas não têm agenda
- **Rastreio:** B4-751, B4-734
- **Onda / ordem:** Onda 1 · depende de: E003, E005 · paralelo com: E027, E028
- **Objetivo de negócio:** avisos de troca de segredo e limpeza de pedidos de senha vencidos passam a rodar sozinhos — ou ficam registrados como desligados de propósito.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · P · sim
- **Decisão pendente:** D05
- **Contexto mínimo (da auditoria):** B4-751: em 28/11 `check_secret_rotation_due_daily`, `cleanup_expired_password_resets_daily` e `security_definer_drift_quarterly` não estavam entre os jobs ativos. No HEAD de 25/12 há `cron.schedule` para as duas primeiras em migrations — falta conferir produção. B4-734: `scim_provisioning_log` e `secret_rotation_schedule` sem nada que escreva.
- **Escopo — fazer:** conferir em E003 quais das 3 rodam; agendar por migration as que faltam e D05 aprovar; registrar as 2 tabelas sem escritor como "sem uso".
- **Escopo — NÃO fazer:** construir provisionamento SCIM ou rotação automática de segredo.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_cron_rotinas_seguranca.sql`; `cron.job`
- **Checklist de conclusão:**
  - [ ] 🔄 Estado dos 3 jobs em produção registrado
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Cada job agendado tem 1 execução com sucesso em `cron.job_run_details`
  - [ ] Inventário atualizado: B4-751, B4-734 → resolvido (E025)
  - [ ] CP-R3 completo
- **Evidência a anexar:** consulta de `cron.job` antes/depois.
- **Rollback:** RB-R3 (`cron.unschedule` dos jobs criados)
- **Se travar:** ST; sem resposta em D05: não agendar e registrar como desligado.

### E026 — SSO: endereços do SAML vindos da configuração
- **Rastreio:** B3-360
- **Onda / ordem:** Onda 1 · depende de: E002 · paralelo com: E015, E022
- **Objetivo de negócio:** a tela de SSO mostra o endereço certo em qualquer ambiente, sem texto fixo.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-360: `SSOConfig.tsx:316` e `:320` trazem as URLs de ACS e metadata como literal; `:235` usa `window.location.origin` para o endpoint SCIM.
- **Escopo — fazer:** derivar as 3 URLs de `VITE_SUPABASE_URL`.
- **Escopo — NÃO fazer:** alterar o fluxo de SSO ou criar configuração nova.
- **Arquivos/objetos esperados:** `src/**/SSOConfig.tsx` ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD que os literais ainda existem
  - [ ] `git grep 'supabase.co/auth/v1/sso'` em `src/` devolve 0
  - [ ] As 3 URLs exibidas em produção são as mesmas de antes (captura)
  - [ ] Inventário atualizado: B3-360 → resolvido (E026)
  - [ ] CP-R1 completo
- **Evidência a anexar:** captura da tela antes/depois.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E027 — Login com Google: religar ou migrar os 2 usuários
- **Rastreio:** B3-346, B3-388, OBS-F-03
- **Onda / ordem:** Onda 1 · depende de: E003, E005 · paralelo com: E025, E028
- **Objetivo de negócio:** ninguém fica trancado para fora e o botão "Google" ou funciona ou some.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** D06
- **Contexto mínimo (da auditoria):** B3-346: o login Google não navega após sucesso; B3-388: nunca testado em execução real; Anexo F (OBS-F-03): há 2 usuários que só têm login Google e o provedor Google está desligado.
- **Escopo — fazer:** com D06: (A) religar o provedor e tratar o retorno do login; ou (B) remover o botão e criar senha/convite para os 2 usuários.
- **Escopo — NÃO fazer:** apagar usuários; mexer em outros provedores.
- **Arquivos/objetos esperados:** `src/pages/auth/Auth.tsx`; configuração de provedores de Auth
- **Checklist de conclusão:**
  - [ ] 🔄 Estado do provedor e contagem de usuários só-Google registrados
  - [ ] Aprovação humana registrada (quem/quando) com a opção escolhida
  - [ ] Se (A): login Google de teste entra e cai na tela inicial; se (B): botão ausente e os 2 usuários com outro meio de acesso
  - [ ] Inventário atualizado: B3-346, B3-388, OBS-F-03 → resolvido (E027)
  - [ ] CP-R3 completo
- **Evidência a anexar:** captura do login e leitura da configuração.
- **Rollback:** RB-R3
- **Se travar:** ST; sem resposta em D06, não iniciar.

### E028 — Banco: restringir quem conecta e exigir conexão cifrada
- **Rastreio:** OBS-F-01
- **Onda / ordem:** Onda 1 · depende de: E003, E005 · paralelo com: E025, E027
- **Objetivo de negócio:** o banco de produção deixa de aceitar conexão direta de qualquer lugar.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** D07
- **Contexto mínimo (da auditoria):** Anexo F, "achados novos" em aberto (OBS-F-01): o banco aceita qualquer IP e não exige SSL; depende de decisão do dono porque pode derrubar integrações que conectam direto.
- **Escopo — fazer:** levantar quem conecta direto (workflows, MCPs, n8n); com D07, o dono ativa "Enforce SSL" e a lista de IPs no painel.
- **Escopo — NÃO fazer:** aplicar a restrição sem a lista de integrações conferida.
- **Arquivos/objetos esperados:** configurações de rede do projeto Supabase (SSL enforcement, network restrictions)
- **Checklist de conclusão:**
  - [ ] Lista de clientes que conectam direto registrada
  - [ ] Aprovação humana registrada (quem/quando)
  - [ ] Leitura posterior mostra SSL obrigatório e restrição ativa
  - [ ] Workflow `aplicar-migration-prod.yml` (modo conferência) e o app seguem conectando
  - [ ] Inventário atualizado: OBS-F-01 → resolvido (E028)
  - [ ] CP-R3 completo
- **Evidência a anexar:** configuração antes/depois e 1 run de workflow após a mudança.
- **Rollback:** RB-R3 (remover a restrição no painel)
- **Se travar:** ST; sem resposta em D07, não iniciar.

### E029 — Verificação da Onda 1
- **Rastreio:** estrutural (§6, verificação de onda); cobre os IDs de E006–E028
- **Onda / ordem:** Onda 1 · depende de: E006, E007, E008, E009, E010, E011, E012, E013, E014, E015, E016, E017, E018, E019, E020, E021, E022, E023, E024, E025, E026, E027, E028 · paralelo com: nenhuma
- **Objetivo de negócio:** o dono recebe uma página dizendo o que ficou fechado em segurança e o que ainda depende dele.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os itens de segurança da auditoria (seções B.1 e 3.x do Anexo B) foram distribuídos em E006–E028.
- **Escopo — fazer:** conferir no CSV e na matriz o status de cada etapa/ID da onda; reexecutar as leituras-chave (cadastro público, `verify_jwt`, policy do bucket, jobs).
- **Escopo — NÃO fazer:** corrigir o que estiver pendente (volta para a etapa de origem).
- **Arquivos/objetos esperados:** `execucao/E029.md`
- **Checklist de conclusão:**
  - [ ] Cada etapa E006–E028 está `concluída`, `bloqueada (Dxx)` ou `encerrada por decisão` no CSV
  - [ ] Nenhum ID da onda está `aberto` na matriz sem etapa responsável
  - [ ] Leituras-chave reexecutadas e registradas com data
  - [ ] Resultado registrado + decisão de fluxo: lista do que segue aberto e por quê
  - [ ] CP-L completo
- **Evidência a anexar:** resumo da onda (1 página).
- **Rollback:** RB-L
- **Se travar:** ST.
