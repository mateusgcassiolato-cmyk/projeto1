# Prospecção de clubes: plano de construção

**Objetivo:** planilha Google com menu que busca clubes na Apify, prioriza e organiza contatos.
**Desenho aprovado:** `docs/superpowers/specs/2026-12-26-prospeccao-clubes-apify-planilha-design.md`
**Arquitetura:** `prospeccao/Codigo.gs` é um arquivo único. A primeira parte tem regras puras; a segunda liga as regras ao Google Sheets e à Apify. Os testes carregam o arquivo no Node com Sheets e Apify simulados.

## Restrições
- Nenhuma mensagem é enviada automaticamente. Nenhuma busca começa sem confirmação do custo.
- Uma busca por vez, com `maxTotalChargeUsd`. Falha interrompe a fila e não repete a cobrança.
- Uma nova busca só altera colunas automáticas.
- A chave fica nas propriedades do script e vai no cabeçalho.
- Sem fórmulas, para funcionar em qualquer idioma da planilha.

## Riscos cobertos por testes
1. Coluna movida pelo usuário: localizar pelo título.
2. Texto coletado que parece fórmula: neutralizar.
3. Dois cliques em Buscar: não iniciar outra execução.
4. Execução parcial: importar o que veio, sinalizar e parar a fila.
5. Resultado marcado duas vezes em Hoje: contar uma vez.

## Tarefas
- [x] **1. Regras:** telefone, texto seguro, nota, reclamações, sequência de contato, mensagens, lista de hoje, painel. Testes em `regras.test.js`.
- [x] **2. Planilha e Apify:** abas, menu, fila, importação e edição. Testes em `fluxo.test.js`.
- [x] **3. Guia:** `prospeccao/README.md`, com instalação, primeiro teste, rotina e problemas comuns.

Verificação: `node --test prospeccao/testes/*.test.js`
