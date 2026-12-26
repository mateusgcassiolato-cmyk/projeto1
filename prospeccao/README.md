# Prospecção de clubes: guia da planilha

Busca clubes de tênis e beach tennis na Apify, calcula prioridade e organiza seus contatos no Google Sheets. Nenhuma mensagem é enviada sozinha.

## Instalar (uma vez, no computador)

1. Crie uma planilha em [sheets.new](https://sheets.new).
2. Abra **Extensões > Apps Script**, apague o que estiver lá e cole todo o conteúdo de [`Codigo.gs`](Codigo.gs). Salve.
3. Volte à planilha e recarregue a página. O menu **Prospecção** aparece em alguns segundos.
4. Clique em **Prospecção > Preparar planilha**. O Google pede autorização. Como o script é seu e não foi verificado pelo Google, pode aparecer um aviso; confira se é o seu projeto e siga em **Avançado**. Depois, clique em **Preparar planilha** de novo.
5. Na aba **Config**, preencha **Seu nome** e **Nome do produto**.
6. Na Apify, copie a chave em **Settings > API & Integrations** e defina um limite de gasto mensal.
7. Clique em **Prospecção > Configurar chave Apify** e cole a chave. Não a coloque em uma célula.

A aba vazia que veio com a planilha pode ser apagada.

> Quem pode **editar** a planilha pode conseguir ver a chave. Compartilhe a edição só com quem você confia.

## Primeiro teste (10 locais, cerca de US$ 0,06)

1. Na aba **Buscas**, preencha a **Cidade** da primeira linha, por exemplo `Campinas`. Ela já vem com limite 10.
2. Clique em **1. Buscar clubes**, confira o custo e confirme.
3. Aguarde alguns minutos. **Situação** muda para **Concluída**.
4. Confira os clubes e compare o custo com o mostrado na sua conta Apify.

Deu certo? Preencha a cidade nas outras linhas, marque **Ativa = Sim** e use limite 50. Buscar de novo é cobrado de novo, mesmo para clubes já conhecidos.

O gasto é limitado pelo número de locais. Há também um teto por busca enviado à Apify, que não aceita menos de US$ 0,50; isso é um limite, não o valor cobrado.

## Preparar os clubes

1. Em **Clubes**, marque **Válido** = Sim ou Não. A coluna **Alerta** aponta possíveis lojas, quadras públicas e contatos repetidos.
2. Clique em **2. Buscar avaliações**. Ela lê só os válidos ainda não lidos.
3. Clique em **Recalcular notas** para ordenar pela nota.
4. Nos 20 primeiros, preencha as colunas amarelas. **A confirmar** mostra o que falta.
   - **Sistema atual:** escreva `Nenhum` se confirmou que não há, ou o nome do sistema.
   - **Reclamação confirmada:** marque Sim só depois de ler o trecho.
   - **WhatsApp confirmado:** use quando achar um número melhor. Só números de canais do clube.
5. Mude o **Status** para **Qualificado** quando o clube estiver pronto para contato.

## Rotina diária

1. Clique em **Montar lista de hoje**.
2. Na aba **Hoje**, abra o WhatsApp, revise o texto e envie.
3. Escolha o **Resultado**. A planilha agenda o retorno (dias 1, 4 e 10, depois 90 dias de pausa).

O menu só aparece no computador. No celular dá para abrir os links e marcar o resultado de uma lista já montada.

**Pediu para não contatar** tira o clube de Hoje e das próximas buscas.

## Cuidados

- Pode mover colunas e criar novas. Não mude os títulos originais.
- Evite ordenar ou apagar linhas enquanto houver uma busca **Buscando**.
- A cada mês, use **Apagar decisores sem resposta (6 meses)**.
- Preços mudam. Confira os valores em **Config** antes de buscas grandes, porque a estimativa e o teto de gasto dependem deles.

## Se algo der errado

| O que aparece | O que fazer |
|---|---|
| Menu não aparece | Recarregue a página e confira se o script foi salvo |
| "Apify respondeu 401" | Gere uma chave nova e configure de novo |
| "Apify respondeu 402" | Crédito ou limite de gasto atingido na Apify |
| "Maximum cost per run is less than..." | Versão antiga do script. Cole o `Codigo.gs` atual |
| **Parcial** | O que veio foi importado e a fila parou. Confira na Apify antes de repetir |
| **Falhou** | Veja **Detalhe** e as execuções na Apify antes de repetir, para não pagar duas vezes |
| "Falta a coluna..." | Devolva o título original da coluna |

## Para desenvolvedores

`node --test prospeccao/testes/*.test.js` roda as regras e o fluxo com Google Sheets e Apify simulados.
