# Plano: prospecção de clubes de tênis e beach tennis (Apify + Google Sheets)

**Situação:** aprovado em 26/12/2026 e construído em `prospeccao/`. Falta instalar e validar com 10 locais.

## 1. Objetivo

Encontrar donos e gestores de clubes de tênis e beach tennis e vender a eles um **sistema de reservas e financeiro**. Tudo é acompanhado em uma planilha.

O teste responde a uma pergunta: *essa forma de prospectar gera demonstrações a um custo e esforço que valem a pena?*

**Metas (uma cidade, 50 clubes válidos, 2 a 3 semanas de contato)**

| Medida | Conta | Meta |
|---|---|---|
| Contato válido | clubes com telefone ou WhatsApp que funciona ÷ clubes válidos | 70% |
| Decisor identificado | decisores com confiança alta ou média ÷ 20 clubes de maior nota | 40% |
| Resposta | clubes que responderam ÷ clubes contatados | 10% |
| Demonstrações | total marcado | 2 ou mais |

São metas propostas, não médias de mercado. Com 50 clubes, servem como sinal, não como prova.

**Fora do teste:** tela no MarketingFlow, Apollo integrado, n8n, CRM, envio automático de mensagens e texto gerado por IA.

**O que seria um fracasso, mesmo funcionando:** disparo em massa, número bloqueado, anotações apagadas por uma nova busca ou gasto inesperado na Apify.

## 2. Caminhos considerados

| Caminho | Prós | Contras |
|---|---|---|
| Importar CSV à mão | Sem código nem chave | Limpeza e nota repetidas a cada busca |
| Integração pronta Apify → Sheets | Pouca configuração | Não resolve duplicados, nota nem proteção das anotações |
| **Botão na planilha (Google Apps Script)**, escolhido | Busca, limpeza e nota em um menu | Configurar o script uma vez |

Também decidido: Apify no plano gratuito, só planilha, Apollo apenas para consulta manual.

## 3. Uso no dia a dia

A planilha ganha o menu **Prospecção**:

| Item do menu | O que faz |
|---|---|
| Preparar planilha | Cria as abas, listas de opções e modelos. Pode rodar de novo sem apagar dados |
| Configurar chave Apify | Pede a chave e a guarda fora das células |
| 1. Buscar clubes | Mostra o custo máximo, pede confirmação e inicia as buscas ativas |
| 2. Buscar avaliações | Faz o mesmo, só para os clubes aprovados na triagem |
| Recalcular notas | Atualiza notas e prioridade |
| Montar lista de hoje | Atualiza a aba Hoje |

**Rotina diária**
1. Abrir **Hoje**, com até 10 clubes.
2. Clicar no link do WhatsApp, revisar o texto e enviar.
3. Marcar o resultado em **Clubes**. A próxima data é calculada sozinha.

## 4. Abas

| Aba | Conteúdo |
|---|---|
| **Buscas** | Cidade, termo, limite, ativa, situação, última execução, custo, código da execução |
| **Dados brutos** | Retorno da Apify, com origem e data. Não editar |
| **Clubes** | Uma linha por clube |
| **Hoje** | Contatos do dia |
| **Mensagens** | Modelos editáveis |
| **Painel** | Metas, funil, resultado por cidade e mensagem, custo por contato |
| **Não contatar** | Pedidos de saída e exclusões |
| **Config** | Pesos, limites, seu nome, nome do produto, sistemas concorrentes |

**Colunas de Clubes**
- **Automáticas:** código do local, nome, categoria, cidade, endereço, telefone, celular provável, site, e-mail, Instagram, nota no Google, número de avaliações, reclamações encontradas, link do Maps, origem e data.
- **Preenchidas por você:** válido, tipo (arena, clube, academia), quadras, como reserva hoje, sistema atual, fontes de receita, arena nova ou em expansão, decisor, cargo, fonte do decisor, confiança, observações.
- **Acompanhamento:** nota, prioridade, status, último contato, próxima ação, data da próxima ação, modelo usado, motivo da perda.

**Regra central:** uma nova busca atualiza só as colunas automáticas. Nunca altera o que você preencheu.

## 5. Coleta

### Etapa 1: encontrar
- Coletor `compass/crawler-google-places`.
- Termos iniciais: `beach tennis`, `arena de areia`, `clube de tênis`, `quadra de tênis`.
- Limite: 50 locais por termo, ou seja, até 200 locais.
- Ligado: contatos do site (`scrapeContacts`). Idioma: `pt-BR`.
- Desligado: busca de pessoas, redes sociais detalhadas, imagens e detalhes extras.
- Locais fechados são removidos na planilha, porque o filtro da Apify é cobrado por local.

### Etapa 2: triagem
- Duplicados: mesmo código do local. Mesmo telefone ou site gera um **aviso** para revisão, pois unidades da mesma rede podem compartilhar contato.
- Fechados ficam fora. Lojas e quadras públicas são sinalizadas pela categoria, e você confirma em **válido**.
- Quem está em **Não contatar** não entra.

### Etapa 3: avaliações, só dos válidos
- Coletor `compass/Google-Maps-Reviews-Scraper`: 10 avaliações mais recentes por clube, com dados pessoais dos autores desligados.
- Procura termos sobre reserva, horário, atendimento e cobrança. Guarda trecho e data para você conferir, porque palavra encontrada não garante reclamação.

### Etapa 4: decisor, só dos 20 melhores
Pesquisa manual, nesta ordem: site, Instagram, CNPJ e quadro de sócios. Em clube associativo, buscar presidente ou diretor de esportes.
- **Alta:** confirmado pelo clube ou por duas fontes.
- **Média:** uma fonte clara e atual.
- **Baixa:** indício.

### Custo estimado no plano gratuito (US$ 5 por mês)

| Item | Conta | US$ |
|---|---|---|
| Locais | 200 × 0,004 | 0,80 |
| Contatos do site | 200 × 0,002 | 0,40 |
| Avaliações | 50 clubes × 10 × 0,0006 | 0,30 |
| **Total** | | **1,50** |

Preços consultados em 26/12/2026; conferir antes de executar. Há ainda uma taxa de início inferior a US$ 0,01 por execução.

**Proteções de gasto:** limite por execução enviado à Apify, confirmação antes de cada busca, limite mensal na conta e primeira execução com só 10 locais (cerca de US$ 0,06).

## 6. Nota (0 a 100)

| Grupo | Critério | Pontos |
|---|---|---|
| **Encaixe (35)** | Reserva por WhatsApp, telefone ou direct | 15 |
| | Sem sistema de reservas, confirmado | 10 |
| | Reclamação sobre reserva ou cobrança | 5 |
| | Duas ou mais fontes de receita | 5 |
| **Porte (25)** | Avaliações: 200 ou mais / 75 a 199 / 25 a 74 | 15 / 10 / 5 |
| | Quadras: 6 ou mais / 3 a 5 / 1 a 2 | 10 / 7 / 3 |
| **Contato (20)** | Celular provável | 8 |
| | E-mail | 4 |
| | Instagram | 3 |
| | Decisor com confiança alta ou média | 5 |
| **Momento (20)** | Arena nova (até 12 meses) ou em expansão | 12 |
| | Reclamação nos últimos 90 dias | 8 |

**Prioridade:** A = 70 ou mais, B = 45 a 69, C = abaixo de 45.

- Campo vazio vale zero e aparece como **"a confirmar"**. Assim, falta de informação não vira ponto.
- Antes da pesquisa manual, a ordem usa só os dados automáticos. Os primeiros são os que você pesquisa.
- Quem já usa concorrente recebe a marca **Troca de sistema** e fica em uma visão separada.

## 7. Contato

**Funil:** Novo → Qualificado → Contatado → Respondeu → Demonstração → Teste/Proposta → Cliente ou Perdido.

| Dia | Ação |
|---|---|
| 1 | Primeira mensagem |
| 4 | Retorno curto |
| 10 | Última mensagem |
| Depois | Pausa de 90 dias |

Qualquer resposta interrompe a sequência. Pedido de saída vai para **Não contatar** na hora.

**Reserva por WhatsApp**
> Oi! Aqui é {seu_nome}, da {produto}. Vi que as reservas da {clube} são feitas pelo WhatsApp. Vocês ainda controlam os horários na mão? Quem cuida dessa parte aí?

**Reclamação confirmada nas avaliações**
> Oi! Aqui é {seu_nome}, da {produto}. Vi comentários no Google sobre dificuldade para marcar horário na {clube}. Trabalho com um sistema de reservas e financeiro para clubes. Com quem posso falar sobre isso?

**Já usa um sistema**
> Oi! Aqui é {seu_nome}, da {produto}. Vi que vocês usam o {sistema}. Ele também controla mensalistas e pagamentos ou isso fica em planilha?

**Dia 4**
> Oi! Passando para saber se minha mensagem chegou a quem cuida das reservas da {clube}. Posso mostrar em 15 minutos como funciona?

**Dia 10**
> Oi! Não quero incomodar, então esta é minha última mensagem. Se organizar reservas e mensalidades virar prioridade na {clube}, é só me chamar.

**Perguntas para a conversa**
1. Quantos horários ficam vagos por falta ou cancelamento?
2. Como vocês sabem quem está com a mensalidade atrasada?
3. Quanto tempo leva para fechar o caixa do mês?

O link do WhatsApp só abre a conversa com o texto. **Quem envia é sempre você.** Telefone fixo aparece como ligação.

## 8. Dados e segurança

- A chave da Apify fica nas propriedades do script. Quem **edita** a planilha pode conseguir vê-la, então o acesso de edição deve ser restrito.
- Guardar só o necessário, com origem e data. Sem CPF, endereço residencial ou telefone pessoal obtido fora de canais do clube.
- Sem resposta após 6 meses: apagar os dados do decisor. Em **Não contatar**, manter só o mínimo para respeitar o pedido.
- Google restringe a coleta automatizada em seus termos. É um risco aceito no teste, reduzido pelo volume pequeno e por dados públicos sem login.
- Esses cuidados não substituem orientação jurídica sobre LGPD se a operação crescer.

## 9. Orientações para a construção

- Script em `prospeccao/Codigo.gs`, um arquivo só, para copiar e colar no Apps Script. Guia de instalação em `prospeccao/README.md`. O MarketingFlow não muda.
- Limpeza, nota, datas e mensagens em funções sem dependência do Google, testadas com Node.
- Buscas podem passar do tempo máximo do Apps Script. O script inicia a execução, salva o código e um acionador verifica o fim; depois remove o acionador.
- Bloqueio contra duplo clique: uma busca em andamento não inicia de novo.
- Autenticação por cabeçalho, nunca na URL. A chave não aparece em mensagens nem registros.
- Texto coletado é gravado como texto, para que nada seja interpretado como fórmula.
- Resultado com falha ou parcial fica visível em **Buscas**. Uma nova tentativa exige nova confirmação de custo.

**Pronto quando:** buscar duas vezes não duplica clubes nem altera anotações; a nota bate com exemplos calculados à mão; quem está em Não contatar nunca aparece em Hoje; o custo máximo é mostrado antes da cobrança; o teste com 10 locais chega completo à planilha.

## 10. Etapas

1. **Construir** script, testes e guia, sem usar sua conta.
2. **Instalar:** você cria a planilha, cola o script e informa a chave.
3. **Validar** com 10 locais e conferir dados e custo.
4. **Buscar** até 200 locais, fazer a triagem e completar até 50 válidos.
5. **Pesquisar** os 20 melhores e iniciar até 10 contatos por dia.
6. **Decidir** ao fim de 2 a 3 semanas:
   - **Ampliar:** metas de resposta e demonstração atingidas. Próxima cidade e, se fizer falta, tela no MarketingFlow.
   - **Ajustar:** contatos bons e poucas respostas. Mudar mensagem ou público.
   - **Parar ou trocar a fonte:** contatos ruins mesmo após corrigir os termos.

**O que você precisa ter antes da etapa 2:** cidade do teste, conta Apify, conta Google e o nome do produto. Se 200 locais não renderem 50 válidos, ampliar para cidades vizinhas dentro do limite de gasto.

## 11. Ajustes feitos na construção

- **Troca de sistema:** é uma coluna (**Abordagem**) para filtrar, não uma visão separada.
- **Reclamação:** conta só avaliação de até 3 estrelas sobre reserva, atendimento ou cobrança. A mensagem sobre reclamação só é usada quando você marca **Reclamação confirmada = Sim**.
- **Mensagens:** "em {clube}" evita erro entre "da arena" e "do clube". Há um modelo neutro para quando não se sabe como o clube reserva.
- **Painel:** barras de texto em vez de gráficos, para funcionar no celular.
- **Colunas novas:** WhatsApp confirmado, Contato funciona e datas de primeiro contato, resposta e demonstração, que alimentam o painel.
- **Buscas:** uma execução por vez. A primeira linha já vem com limite de 10 locais.
