# Template Elementor Pro — MatchClub (landing page)

Recriação da landing page `easier-mars-260768.framer.app` como template do Elementor Pro, feita com Containers (Flexbox e Grid).

## Arquivos

| Arquivo | O que é |
|---|---|
| `matchclub-landing-page.json` | **Página completa** (header fixo, todas as seções e rodapé). Use este se quiser só importar e pronto. |
| `matchclub-header.json` | Só o header, para o **Theme Builder › Header** (opcional). |
| `matchclub-footer.json` | Só o rodapé, para o **Theme Builder › Footer** (opcional). |
| `matchclub-conteudo-sem-header-footer.json` | As seções sem header e rodapé, para usar junto com os dois arquivos acima. |
| `imagens/` | Cópia de todas as imagens do site original (backup). |
| `gerar_template.py` | Script que gera os JSON. Troque cores, links e textos nele e rode `python3 gerar_template.py`. |

## Requisitos

- WordPress com **Elementor** 3.16 ou mais recente e **Elementor Pro**.
- Em **Elementor › Configurações › Recursos**, deixe ativos o **Flexbox Container** e o **Grid Container**. Em sites novos eles já vêm ativos.
- As fontes **Outfit**, **Inter** e **JetBrains Mono** vêm do Google Fonts e o Elementor carrega sozinho.

## Como instalar (página completa)

1. No WordPress, abra **Templates › Modelos Salvos** (Saved Templates) e clique em **Importar modelos**.
2. Escolha `matchclub-landing-page.json` e clique em **Importar agora**. As imagens são baixadas para a sua Biblioteca de Mídia durante a importação.
3. Crie uma página nova em **Páginas › Adicionar nova** e clique em **Editar com Elementor**.
4. Clique no ícone de pasta (**Adicionar modelo**), abra a aba **Meus Modelos** e insira **"MatchClub — Landing Page (completa)"**.
5. Na engrenagem (**Configurações da página**), escolha o layout **Elementor Canvas** para esconder o header e o rodapé do tema. Depois publique.
6. Opcional: em **Configurações › Leitura**, defina essa página como página inicial.

### Alternativa com Theme Builder (header e rodapé em todo o site)

1. Importe `matchclub-header.json` e `matchclub-footer.json` da mesma forma.
2. Em **Templates › Theme Builder**, publique cada um com a condição **Todo o site**.
3. Na página, insira o modelo **"MatchClub — Conteúdo (sem header/footer)"** com o layout **Elementor Largura Total**.

## Depois de importar, ajuste

- **WhatsApp:** o botão "Prefiro falar no WhatsApp" aponta para `https://wa.me/5500000000000`. Troque pelo número real.
- **Formulário:** em **Ações após envio › E-mail**, coloque o e-mail que vai receber os pedidos de demonstração. Por padrão vai para o e-mail do administrador.
- **Portal do Sócio:** aponta para `https://matchpoint.otimazze.com.br/`.
- **Logo do rodapé:** é o mesmo PNG do header, clareado com um filtro CSS. Se preferir, troque pela imagem `imagens/logo-matchclub-claro.png`.
- Os links do menu são âncoras: `#recursos`, `#na-pratica`, `#planos`, `#faq` e `#contato`. Os IDs ficam em **Avançado › ID CSS** de cada seção.

## Estrutura e estilo

Paleta: laranja `#C8522C`, verde `#0B3B2C`, creme `#F6F4EF`, creme escuro `#EDE9E0`, texto `#1C1917` e `#57534E`, rodapé `#1C1917`.
O conteúdo tem largura de 1120 px e as seções usam 96 px de espaçamento vertical.

1. **Header:** fixo no topo com fundo translúcido e desfoque. Logo, menu, "Portal do Sócio" e "Agendar demonstração".
2. **Hero** (`#hero`): foto da quadra com degradê creme→verde, selo, título H1, dois botões e a tela do sistema numa moldura com sombra.
3. **Números:** faixa verde com 120+, 85 mil, 12h e 60%.
4. **O cenário atual** (`#problema`): 4 cards em 2 colunas.
5. **Módulos** (`#recursos`): 6 cards em 3 colunas.
6. **Na prática** (`#na-pratica`): 3 blocos de texto e tela, alternando o lado.
7. **3 passos:** 3 cards numerados.
8. **Planos** (`#planos`): Saque, **Smash** (destaque em verde) e Grand Slam.
9. **FAQ** (`#faq`): 5 perguntas em sanfona, com schema de FAQ para o Google.
10. **Contato** (`#contato`): texto e formulário do Elementor Pro (nome, WhatsApp, clube, cidade/UF).
11. **Rodapé:** logo, links e copyright.

Tablet e celular já estão configurados: as grades viram 2 ou 1 coluna, os blocos lado a lado empilham, os títulos diminuem e o menu do header some no celular.
