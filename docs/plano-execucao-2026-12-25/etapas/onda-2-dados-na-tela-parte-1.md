# Onda 2 — Número fictício ou errado na tela, parte 1 (E030 a E045)

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano).

**Objetivo de negócio:** toda cifra, percentual e "insight" que o comprador ou o diretor lê na tela passa a vir de dado real — ou sai da tela.
**Depende de:** E002 (linha de base). **Paralelismo:** cada etapa mexe em arquivos próprios e pode correr em paralelo, exceto E034→E035 (mesmo arquivo). **Fecha com:** E061 (parte 2).
**Regra da onda:** onde não existe fonte real, a saída padrão é **remover o número** e mostrar "sem dado"; criar fonte nova (tabela, integração de mercado) não é escopo e vira achado.

### E030 — Negociação com IA: tirar cotações e economia fixas e ligar o botão "Saber mais"
- **Rastreio:** B3-395, B3-421, B3-422, B3-423, B3-424, B3-575, B4-780
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E031, E032
- **Objetivo de negócio:** o comprador não negocia com base em dólar, frete e economia inventados.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `NegociacaoIA.tsx`: cotação de dólar/frete e "Insight de Timing" literais (B3-395); `rating || 4.2`, `confianca || 85`, `tipo || 'Tático'` (B3-421); "Economia Total: R$ 245.2k" fixo (B3-422); botão "Saber mais" sem ação (B3-423, B3-575); `modelo_ia` gravado com nome diferente do modelo usado pela edge `ai-negotiation` (B3-424). Em 25/12 o literal "245.2" não aparece mais no HEAD.
- **Escopo — fazer:** remover os cards de cotação/timing sem fonte; trocar os 3 fallbacks por "sem dado"; somar a economia de `negotiation_analyses` (ou provar que já soma); dar destino ao botão ou removê-lo; gravar o modelo devolvido pela edge.
- **Escopo — NÃO fazer:** integrar fonte de câmbio/mercado; mudar o prompt ou o modelo da IA.
- **Arquivos/objetos esperados:** `src/pages/negociacao-ia/NegociacaoIA.tsx`, `supabase/functions/ai-negotiation/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Cada um dos 6 pontos reconfirmado no HEAD (presente/ausente, com arquivo:linha)
  - [ ] `git grep -nE "4\.2|\|\| 85|'Tático'|R\$ 5,24" src/pages/negociacao-ia` devolve 0
  - [ ] Fornecedor sem avaliação aparece como "sem dado" (teste automatizado)
  - [ ] B4-780 conferido: cards de sugestão usam campos da resposta da IA (registrar veredito)
  - [ ] Inventário atualizado: os 7 IDs → resolvido (E030)
  - [ ] CP-R2 completo
- **Evidência a anexar:** saída do grep, teste e captura da tela.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E031 — Catálogo de produtos: preço médio calculado sem ambiguidade
- **Rastreio:** B3-402
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E030, E032
- **Objetivo de negócio:** o "preço médio" do topo do catálogo não dá número errado nem "NaN" quando falta preço.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `CatalogoProdutos.tsx:55` calcula soma ÷ quantidade com `|| 0` sem parênteses nem guarda explícita de divisão por zero.
- **Escopo — fazer:** extrair o cálculo para função pura com guarda; teste de regressão (lista vazia, todos sem preço, mistos).
- **Escopo — NÃO fazer:** mudar a origem dos produtos (catálogo vem do PIM).
- **Arquivos/objetos esperados:** `src/pages/catalogo-produtos/CatalogoProdutos.tsx` e teste ao lado
- **Checklist de conclusão:**
  - [ ] 🔄 Expressão reconfirmada no HEAD
  - [ ] Teste cobre os 3 casos e passa
  - [ ] Inventário atualizado: B3-402 → resolvido (E031)
  - [ ] CP-R1 completo
- **Evidência a anexar:** saída do teste.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E032 — Relatório de negociações: fórmula de economia, comparação e meta
- **Rastreio:** B3-425, B3-426, B3-427, B3-428
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E030, E031
- **Objetivo de negócio:** a economia negociada que o diretor lê é uma conta coerente, comparada com o período anterior de verdade.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `useRelatorioNegociacoes.ts:142-146` mistura valor total com unitário (B3-425); `RelatorioNegociacoes.tsx:406` usa `as any` no modal (B3-426); o rótulo "+X% vs" compara o período com ele mesmo (B3-427); "Meta: 12%" é literal (B3-428).
- **Escopo — fazer:** economia = total × desconto; buscar o período anterior real para o rótulo; tipar o modal; trocar a meta fixa pela meta configurada (se E044 ainda não existir, remover o rótulo de meta).
- **Escopo — NÃO fazer:** criar tela de configuração de meta aqui.
- **Arquivos/objetos esperados:** `src/pages/relatorio-negociacoes/useRelatorioNegociacoes.ts`, `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 4 pontos reconfirmados no HEAD
  - [ ] Teste da fórmula com 1 cotação conhecida bate com a conta manual registrada
  - [ ] `git grep -n "as any" src/pages/relatorio-negociacoes` devolve 0
  - [ ] Inventário atualizado: B3-425, B3-426, B3-427, B3-428 → resolvido (E032)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura do relatório.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E033 — Relatórios: gráfico de economia, SLA do fornecedor e distribuição reais
- **Rastreio:** B3-430, B3-431, B3-432, B3-433, B3-434, B4-795
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E034, E036
- **Objetivo de negócio:** a tela de Relatórios para de mostrar "95% de SLA" para todo fornecedor e um gráfico que é só texto.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `Relatorios.tsx:151` `economiaMensal: []` e `SavingsChart` só com texto (B3-430); `:142` `taxaEntrega ... 95 // Mock` (B3-431); `distribuicaoTipo: []` (B3-432); `DistributionCharts` importado e nunca montado (B3-433, B4-795) — em 25/12 já aparece `<DistributionCharts` em `Relatorios.tsx`; abas lazy não verificadas por dentro (B3-434).
- **Escopo — fazer:** série mensal real de economia; SLA = entregas no prazo ÷ entregas (previsão × entrega dos pedidos); distribuição por tipo calculada ou campo removido; conferir se `DistributionCharts` montado mostra dado real; listar o que cada aba lazy exibe.
- **Escopo — NÃO fazer:** refazer os componentes das abas (mock interno de outra aba vira achado).
- **Arquivos/objetos esperados:** `src/pages/relatorios/Relatorios.tsx`, `src/pages/relatorios/RelatoriosCharts.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 5 pontos reconfirmados no HEAD
  - [ ] `git grep -n "Mock for now\|simplified for brevity" src/pages/relatorios` devolve 0
  - [ ] SLA de 1 fornecedor confere com consulta direta aos pedidos (registrada)
  - [ ] Veredito por aba lazy registrado (fecha B3-434)
  - [ ] Inventário atualizado: os 6 IDs → resolvido (E033)
  - [ ] CP-R1 completo
- **Evidência a anexar:** consulta de conferência e capturas.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E034 — Histórico de compras: rótulo do gráfico, "Benchmark IA" e anúncio de previsão
- **Rastreio:** B3-379, B3-380, B3-383
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E033, E036
- **Objetivo de negócio:** o histórico diz o que realmente mostra e não chama de "IA" uma conta de 5% de desconto.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `HistoricoSourcingTab.tsx:156` chama de "Volume" um gráfico de preço (B3-379); `HistoricoProdutosTab.tsx:87` mostra `avgPrice * 0.95` como "Benchmark IA" (B3-380); `HistoricoCompras.tsx:381-391` mantém o card "previsões neurais em desenvolvimento" (B3-383).
- **Escopo — fazer:** corrigir o rótulo; trocar o benchmark pelo menor preço histórico (`minPrice`) com rótulo honesto; remover o card de anúncio.
- **Escopo — NÃO fazer:** construir previsão de demanda.
- **Arquivos/objetos esperados:** `src/pages/historico/HistoricoSourcingTab.tsx`, `src/pages/historico/HistoricoProdutosTab.tsx`, `src/pages/historico/HistoricoCompras.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] `git grep -n "0.95\|neurais" src/pages/historico` devolve 0
  - [ ] Inventário atualizado: B3-379, B3-380, B3-383 → resolvido (E034)
  - [ ] CP-R1 completo
- **Evidência a anexar:** capturas antes/depois.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E035 — Histórico de compras: detalhamento alcançável e limpeza de estado morto
- **Rastreio:** B3-381, B3-382, B4-796, B4-833
- **Onda / ordem:** Onda 2 · depende de: E034 · paralelo com: E037, E038
- **Objetivo de negócio:** o usuário consegue abrir o detalhe de uma compra no histórico; o que não funciona sai do código.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `HistoricoCompras.tsx:68-70` define `handleDrilldown` sem nenhum chamador (B3-381, B4-796); estados `showAdvancedFilters`, `comparisonEnabled`, `comparisonPeriod` e import `COLORS` sem uso (B3-382, B4-833). Em 25/12 `handleDrilldown` já tem 5 ocorrências: pode estar ligado.
- **Escopo — fazer:** provar por onde o modal abre (ou ligar a um clique de linha); apagar estados e imports mortos apontados pelo eslint no arquivo.
- **Escopo — NÃO fazer:** criar filtros avançados ou comparação de período.
- **Arquivos/objetos esperados:** `src/pages/historico/HistoricoCompras.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Chamadores de `handleDrilldown` listados (arquivo:linha)
  - [ ] Teste ou gravação: clique abre o modal com o registro certo
  - [ ] `npx eslint src/pages/historico/HistoricoCompras.tsx` sem aviso de variável/import não usado
  - [ ] Inventário atualizado: B3-381, B3-382, B4-796, B4-833 → resolvido (E035)
  - [ ] CP-R1 completo
- **Evidência a anexar:** saída do eslint e gravação.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E036 — Dashboard de Compras: salvar o layout arrumado e os filtros favoritos
- **Rastreio:** B3-348, B4-738
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E033, E034
- **Objetivo de negócio:** o comprador arruma o painel uma vez e encontra igual no dia seguinte.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ComprasDashboard.tsx:116` lê o layout (`loadFromDb`) e `:389` renderiza o painel arrastável, mas `saveToDb` nunca é chamado e `FilterFavoritesManager` era import morto (B3-348, B4-738). Em 25/12 o componente de favoritos já é montado em `ExecutiveFiltersBar.tsx` e `saveToDb` não aparece mais no dashboard.
- **Escopo — fazer:** provar se arrastar um bloco persiste após recarregar; se não, ligar o salvamento ao fim do arraste; remover import morto; conferir que favoritos salvam e reaplicam.
- **Escopo — NÃO fazer:** criar tabela nova (se não houver onde gravar, parar: é R3).
- **Arquivos/objetos esperados:** `src/pages/dashboard/ComprasDashboard.tsx`; hook de layout ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Estado no HEAD registrado (onde salva, quem chama)
  - [ ] Gravação: mover bloco → recarregar → posição mantida
  - [ ] Gravação: salvar favorito → recarregar → favorito listado e aplicável
  - [ ] Inventário atualizado: B3-348, B4-738 → resolvido (E036)
  - [ ] CP-R1 completo
- **Evidência a anexar:** as 2 gravações e a linha gravada no banco (consulta).
- **Rollback:** RB-R1
- **Se travar:** ST.

### E037 — Painel executivo: insights com valores calculados e botões com destino
- **Rastreio:** B3-472, B3-586, B3-611, B4-767
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E035, E038
- **Objetivo de negócio:** o diretor não lê "+ R$ 142.500/ano" nem "média do setor 18%" que ninguém mediu.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ExecutiveAIInsights.tsx:37-38` (18%, 5,2%, R$ 142.500), `:60-61` (12%, 2,4 dias), `:86` (R$ 22.000) são literais; `:172-176` botão de ação sem `onClick` (B3-586). Em 25/12 o texto "(18%)" não aparece mais no HEAD.
- **Escopo — fazer:** calcular impacto e atraso a partir de `metrics`, ou remover a frase; mapear os 4 rótulos de ação para rotas existentes.
- **Escopo — NÃO fazer:** inventar benchmark de setor; chamar IA para gerar o texto.
- **Arquivos/objetos esperados:** `src/components/compras/executive/ExecutiveAIInsights.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Literais reconfirmados no HEAD (presente/ausente)
  - [ ] `git grep -nE "142\.500|22\.000|2\.4 dias|\(18%\)" src/components/compras/executive` devolve 0
  - [ ] Cada botão de ação navega para rota existente (teste)
  - [ ] Inventário atualizado: B3-472, B3-586, B3-611, B4-767 → resolvido (E037; a parte de `DashboardInsights` fecha em E041)
  - [ ] CP-R1 completo
- **Evidência a anexar:** grep, teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E038 — Painel executivo: filtro de categoria e fornecedor filtrando de verdade
- **Rastreio:** B3-473, B4-763
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E035, E037
- **Objetivo de negócio:** ao filtrar por fornecedor, o gráfico mostra os gastos daquele fornecedor — não a série inteira multiplicada por 0,3.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ExecutiveChartsRow.tsx:76-95` aplicava `multiplier = 0.4/0.3` em vez de recortar os dados (B3-473, B4-763). Em 25/12 `multiplier` não aparece mais na pasta `executive`: provar.
- **Escopo — fazer:** provar que o filtro recorta os dados na origem (`useExecutiveDashboardData`); se não, aplicar o recorte real.
- **Escopo — NÃO fazer:** mover agregação para o banco (isso é E121/E122).
- **Arquivos/objetos esperados:** `src/components/compras/executive/ExecutiveChartsRow.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 `git grep -n multiplier src/components/compras/executive` registrado
  - [ ] Com 1 fornecedor filtrado, o total do gráfico = soma dos pedidos dele no período (consulta registrada)
  - [ ] Inventário atualizado: B3-473, B4-763 → resolvido (E038)
  - [ ] CP-R1 completo (ou CP-L, se já estava certo)
- **Evidência a anexar:** consulta e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E039 — Painel executivo: projeção de crescimento e matriz de Kraljic sem exemplo fixo
- **Rastreio:** B3-474, B3-475, B4-739, B4-772
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E040, E041
- **Objetivo de negócio:** matriz vazia aparece como vazia, não com "Matéria Prima A" e "Energia Elétrica" de mentira.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ExecutiveDrillDownModal.tsx:161` projeção "+8.4%" literal (B3-474); `KraljicMatrix.tsx:104-108` cai em 4 categorias de exemplo quando `category_strategies` está vazia e `:219-225` "AI Strategic Advisory" é um if/else (B3-475, B4-739, B4-772). Em 25/12 "Matéria Prima A" não aparece mais no HEAD.
- **Escopo — fazer:** projeção calculada do histórico ou removida; estado vazio explícito na matriz; renomear o bloco "AI" para o que ele é (regra fixa).
- **Escopo — NÃO fazer:** popular `category_strategies` ou `produto_fornecedores`.
- **Arquivos/objetos esperados:** `src/components/compras/executive/ExecutiveDrillDownModal.tsx`, `src/components/compras/executive/KraljicMatrix.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] `git grep -nE "8\.4%|Matéria Prima A" src/components/compras/executive` devolve 0
  - [ ] Teste: tabela vazia → mensagem de estado vazio
  - [ ] Inventário atualizado: B3-474, B3-475, B4-739, B4-772 → resolvido (E039)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E040 — Painel executivo: "período anterior" calculado, não multiplicado
- **Rastreio:** B2-337
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E039, E041
- **Objetivo de negócio:** as setas de "subiu/caiu" do painel do diretor comparam com o mês anterior real.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B2-337: `useDashboardKPIs.ts` está limpo, mas `useExecutiveDashboardData.ts:388` (`prev = c.value * 0.92`) e `:433` fabricam período anterior, compliance e ciclo médio com multiplicadores fixos.
- **Escopo — fazer:** calcular o período anterior com a mesma consulta deslocada no tempo; sem dado anterior, não mostrar variação.
- **Escopo — NÃO fazer:** mudar os KPIs principais; criar RPC nova (E121).
- **Arquivos/objetos esperados:** `src/hooks/useExecutiveDashboardData.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Multiplicadores reconfirmados no HEAD
  - [ ] `git grep -nE "\* 0\.9[0-9]?" src/hooks/useExecutiveDashboardData.ts` devolve 0
  - [ ] Teste: 2 meses de dados → variação = (atual − anterior) ÷ anterior
  - [ ] Inventário atualizado: B2-337 → resolvido (E040)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e consulta de conferência.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E041 — Insights do dashboard: conformidade real, impacto calculado e botão com destino
- **Rastreio:** B3-447, B3-594
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E039, E040
- **Objetivo de negócio:** "98% dos fornecedores com documentação em dia" só aparece se for verdade.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `DashboardInsights.tsx:87` literal de 98%; `:154` "Impacto" decidido pela posição na lista; `:170-173` botão de ação sem `onClick` (B3-447, B3-594). O Anexo H registra o 98% como tratado: reconfirmar.
- **Escopo — fazer:** contar fornecedores com documento válido ou remover o insight; impacto derivado do próprio insight; rota por insight.
- **Escopo — NÃO fazer:** criar cadastro de documentos.
- **Arquivos/objetos esperados:** `src/components/compras/DashboardInsights.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] `git grep -n "98%" src/components/compras/DashboardInsights.tsx` devolve 0 (ou valor vem de variável)
  - [ ] Cada botão navega para rota existente (teste)
  - [ ] Inventário atualizado: B3-447, B3-594 → resolvido (E041)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E042 — Matriz de risco de fornecedores: critérios declarados em vez de fórmula escondida
- **Rastreio:** B3-461, B4-773
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E043, E045
- **Objetivo de negócio:** quem lê "risco alto" sabe de onde veio a nota e não confunde regra de exemplo com análise.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `RiskHeatMap.tsx:100-104`: `avaliacao || 4.5`, risco financeiro derivado da avaliação e risco geopolítico fixo por categoria ("Eletrônicos"/"Tecnologia" = 60, senão 15); pesos arbitrários (B3-461, B4-773). O Anexo H cita ajuste do risco geopolítico: reconfirmar.
- **Escopo — fazer:** tirar o fallback 4.5 (sem avaliação = "sem dado"); mover pesos e regra para constantes nomeadas e exibir a legenda "como é calculado" na tela.
- **Escopo — NÃO fazer:** criar score de risco persistido ou integrar bureau de crédito.
- **Arquivos/objetos esperados:** `src/components/compras/RiskHeatMap.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Fórmulas reconfirmadas no HEAD
  - [ ] `git grep -n "|| 4.5" src/components/compras/RiskHeatMap.tsx` devolve 0
  - [ ] Legenda de cálculo visível na tela (captura)
  - [ ] Inventário atualizado: B3-461, B4-773 → resolvido (E042)
  - [ ] CP-R1 completo
- **Evidência a anexar:** captura e diff das constantes.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E043 — Clima de compras: variação comparada com o período anterior
- **Rastreio:** B3-460, B4-778
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E042, E045
- **Objetivo de negócio:** a seta de tendência do "clima" reflete mudança real, não um número de tabela.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `PurchaseClimateWidget.tsx:123-124`: `trendValue` = 5.2 / −3.8 / 0.5 conforme a faixa do score (B3-460, B4-778). Em 25/12 o trecho `5.2 : trend` não aparece mais no HEAD: provar.
- **Escopo — fazer:** provar que a variação vem de comparação com período anterior; se não, calcular com os mesmos `stats` do período anterior ou esconder a variação.
- **Escopo — NÃO fazer:** guardar histórico em tabela nova.
- **Arquivos/objetos esperados:** `src/components/compras/PurchaseClimateWidget.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Origem atual de `trendValue` registrada (arquivo:linha)
  - [ ] `git grep -nE "5\.2|3\.8" src/components/compras/PurchaseClimateWidget.tsx` devolve 0
  - [ ] Inventário atualizado: B3-460, B4-778 → resolvido (E043)
  - [ ] CP-R1 completo (ou CP-L)
- **Evidência a anexar:** grep e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E044 — Metas (KPI, economia, comprador): uma só fonte e alerta funcionando
- **Rastreio:** B3-412, B3-445, B3-455, B3-462, B3-569, B3-571, B4-818
- **Onda / ordem:** Onda 2 · depende de: E002, E005 · paralelo com: E046, E047
- **Objetivo de negócio:** a meta que o gestor define vale para a empresa inteira (ou fica claro que é só daquele navegador).
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R3 · M · sim
- **Decisão pendente:** D31
- **Contexto mínimo (da auditoria):** metas de KPI (`kpiTargetsStore.ts`, 8 valores fixos) e de economia (`SavingsGoalPanel.tsx`) vivem em `localStorage`; metas de comprador só são lidas de `profiles`, nunca gravadas (B3-445); `loadTargetsFromDb` não tinha chamador (B3-569, B4-818) — em 25/12 já é chamado em `BuyerPerformanceDashboard.tsx`; `comparisonRadarData` calculado e não usado (B3-412).
- **Escopo — fazer:** sem depender de D31: remover o cálculo morto e provar que o alerta de meta do comprador dispara. Com D31 = (B) "por empresa": gravar as metas em tabela com RLS por empresa (migration + reversão) e ler dela.
- **Escopo — NÃO fazer:** criar a tabela sem D31; mudar os valores das metas.
- **Arquivos/objetos esperados:** `src/stores/kpiTargetsStore.ts`, `src/stores/buyerAlertsStore.ts`, `src/components/compras/SavingsGoalPanel.tsx`, `src/components/compras/KPITargetsConfig.tsx`, `src/pages/buyer/BuyerPerformanceDashboard.tsx`; se (B): `supabase/migrations/<novo>_metas_por_empresa.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Chamadores de `loadTargetsFromDb` e uso de `comparisonRadarData` registrados
  - [ ] Teste: meta abaixo do realizado gera alerta no painel do comprador
  - [ ] Resposta de D31 registrada; se (B): aprovação humana registrada (quem/quando) antes da migration e meta gravada por um usuário aparece para outro da mesma empresa
  - [ ] Inventário atualizado: os 7 IDs → resolvido (E044) ou `encerrado por decisão` (D31 = A)
  - [ ] CP-R3 completo (se houve migration) ou CP-R1
- **Evidência a anexar:** teste, resposta do dono e consulta da tabela.
- **Rollback:** RB-R3 (reversão da migration) / RB-R1
- **Se travar:** ST; sem D31, entregar só a parte sem decisão e manter os 4 IDs de persistência abertos.

### E045 — Busca automática e sugestão de IA mostrando fornecedores reais
- **Rastreio:** B3-372, B3-444, B4-779, PEN-09
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E042, E043
- **Objetivo de negócio:** a busca mostra os fornecedores realmente integrados e o progresso real, não "XBZ 10.172 produtos" fixo.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `BuscaAutomatica.tsx:18-23` lista `fornecedoresAPI` literal e progresso encenado pela posição no array (B3-372, B3-444, B4-779) — presente no HEAD de 25/12 (`:24`); caderno de pendências (PEN-09): `AISupplierSuggestion` mostra fornecedor fixo.
- **Escopo — fazer:** lista vinda das integrações/fornecedores ativos; progresso ligado aos `resultados` recebidos; `AISupplierSuggestion` usando fornecedor do banco ou estado vazio.
- **Escopo — NÃO fazer:** importar catálogo para este sistema (catálogo é do PIM).
- **Arquivos/objetos esperados:** `src/components/compras/BuscaAutomatica.tsx`, `src/components/**/AISupplierSuggestion.tsx` ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Literais reconfirmados no HEAD
  - [ ] `git grep -n "fornecedoresAPI\|10.172" src/` devolve 0
  - [ ] Teste: sem resultados → nenhum fornecedor marcado como "encontrado"
  - [ ] Inventário atualizado: B3-372, B3-444, B4-779, PEN-09 → resolvido (E045)
  - [ ] CP-R1 completo
- **Evidência a anexar:** grep, teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.
