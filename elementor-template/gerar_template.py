#!/usr/bin/env python3
"""Gera o template Elementor (JSON) da landing page MatchClub.

Uso:  python3 gerar_template.py
Saída: matchclub-landing-page.json (importar em Elementor > Templates > Importar)

Edite as constantes abaixo (cores, links, imagens) e rode de novo para regerar.
"""
import itertools
import json
import os

# ----------------------------------------------------------------- tokens
LARANJA = "#C8522C"
LARANJA_HOVER = "#B04522"
LARANJA_SUAVE = "rgba(200, 82, 44, 0.1)"
VERDE = "#0B3B2C"
CREME = "#F6F4EF"
CREME_ESCURO = "#EDE9E0"
CAMPO = "#F8F6F1"
BRANCO = "#FFFFFF"
TEXTO = "#1C1917"
TEXTO_2 = "#57534E"
TEXTO_3 = "#78716C"
BORDA = "#E6E2D9"
CLARO = "#F6F4EF"
CLARO_82 = "rgba(246, 244, 239, 0.82)"
CLARO_78 = "rgba(246, 244, 239, 0.78)"
CLARO_70 = "rgba(246, 244, 239, 0.7)"
CLARO_55 = "rgba(246, 244, 239, 0.55)"
PESSEGO = "#E9A98E"
RODAPE = "#1C1917"

F_TITULO = "Outfit"
F_TEXTO = "Inter"
F_MONO = "JetBrains Mono"

LARGURA = 1120

LINK_PORTAL = "https://matchpoint.otimazze.com.br/"
LINK_WHATSAPP = "https://wa.me/5500000000000"

IMG = "https://framerusercontent.com/images/"
IMG_LOGO = IMG + "FsoYkZD7d058MEEVdpJalcUx28.png"
IMG_HERO_BG = IMG + "9tWFAKbFyiIt9SYwYDpYGtYGQvk.jpg"
IMG_DASH = IMG + "ibvdtESatf1c1xiO7oHs9Qf28.png"
IMG_QUADRAS = IMG + "fPQRRcqSRukEZhzcs8JzOAwP6sw.png"
IMG_CHAVES = IMG + "IIccY2DqBl5ghD4krFKCMN3czLc.png"
IMG_AULAS = IMG + "d2wdtIjyzotEwZfoLDAC0JZAtQ.png"

# ----------------------------------------------------------------- helpers
_ids = itertools.count(0x1a2b3c0)


def uid():
    return format(next(_ids), "x")[-7:]


def px(v, unit="px"):
    return {"unit": unit, "size": v, "sizes": []}


def box(t=0, r=0, b=0, l=0, unit="px"):
    return {"unit": unit, "top": str(t), "right": str(r), "bottom": str(b),
            "left": str(l), "isLinked": len({t, r, b, l}) == 1}


def radius(v):
    return box(v, v, v, v)


def typo(prefix, family, size, weight="400", lh=None, ls=None, transform=None,
         size_tablet=None, size_mobile=None, lh_unit="em"):
    s = {
        f"{prefix}typography_typography": "custom",
        f"{prefix}typography_font_family": family,
        f"{prefix}typography_font_size": px(size),
        f"{prefix}typography_font_weight": str(weight),
    }
    if lh is not None:
        s[f"{prefix}typography_line_height"] = px(lh, lh_unit)
    if ls is not None:
        s[f"{prefix}typography_letter_spacing"] = px(ls)
    if transform:
        s[f"{prefix}typography_text_transform"] = transform
    if size_tablet:
        s[f"{prefix}typography_font_size_tablet"] = px(size_tablet)
    if size_mobile:
        s[f"{prefix}typography_font_size_mobile"] = px(size_mobile)
    return s


def link(url, external=False):
    return {"url": url, "is_external": "on" if external else "", "nofollow": "", "custom_attributes": ""}


def container(children, **s):
    settings = {"content_width": "full", "flex_direction": "column"}
    settings.update(s)
    return {"id": uid(), "elType": "container", "isInner": False,
            "settings": settings, "elements": children}


def boxed(children, **s):
    """Seção de largura total com conteúdo centralizado em 1120px."""
    settings = {"content_width": "boxed", "boxed_width": px(LARGURA),
                "flex_direction": "column",
                "padding": box(96, 24, 96, 24),
                "padding_mobile": box(64, 20, 64, 20)}
    settings.update(s)
    return {"id": uid(), "elType": "container", "isInner": False,
            "settings": settings, "elements": children}


def widget(kind, **s):
    return {"id": uid(), "elType": "widget", "widgetType": kind,
            "settings": s, "elements": []}


def heading(text, tag="h2", color=TEXTO, align="left", **s):
    base = {"title": text, "header_size": tag, "title_color": color, "align": align}
    base.update(s)
    return widget("heading", **base)


def texto(html, color=TEXTO_2, align="left", **s):
    base = {"editor": html, "text_color": color, "align": align}
    base.update(s)
    return widget("text-editor", **base)


def eyebrow(text, align="left", color=LARANJA):
    return heading(text, tag="p", color=color, align=align,
                   **typo("", F_MONO, 12, "600", 1.2, 0.96, "uppercase"),
                   _margin=box(0, 0, 16, 0))


def h2(text, align="left", color=TEXTO, max_w=None):
    s = typo("", F_TITULO, 38, "700", 1.14, -0.95, size_tablet=34, size_mobile=30)
    if max_w:
        s.update({"_element_width": "initial", "_element_custom_width": px(max_w),
                  "_element_custom_width_mobile": px(100, "%")})
    return heading(text, tag="h2", color=color, align=align, **s)


def botao(text, url, estilo="laranja", tamanho="g", external=False, full=False, icon=None, align="left", **extra):
    pad = box(13, 22, 13, 22) if tamanho == "g" else box(11, 20, 11, 20)
    fs = 15 if tamanho == "g" else 14
    s = {
        "text": text, "link": link(url, external), "align": "justify" if full else align,
        "border_radius": radius(9999), "text_padding": pad,
        **typo("", F_TEXTO, fs, "600", 1),
    }
    if estilo == "laranja":
        s.update({"background_color": LARANJA, "button_text_color": BRANCO,
                  "button_background_hover_color": LARANJA_HOVER, "hover_color": BRANCO})
    else:
        s.update({"background_color": BRANCO, "button_text_color": TEXTO,
                  "button_background_hover_color": CREME_ESCURO, "hover_color": TEXTO,
                  "border_border": "solid", "border_width": radius(1), "border_color": BORDA})
    if icon:
        s.update({"selected_icon": {"value": icon, "library": "fa-solid"},
                  "icon_align": "left", "icon_indent": px(8)})
    s.update(extra)
    return widget("button", **s)


def imagem(url, w=None, rad=0, **s):
    base = {"image": {"url": url, "id": "", "alt": "", "source": "library"},
            "image_size": "full", "align": "left"}
    if w:
        base["width"] = px(w, "%")
    if rad:
        base["image_border_radius"] = radius(rad)
    base.update(s)
    return widget("image", **base)


def card(children, bg=BRANCO, rad=18, pad=28, borda=True, **s):
    st = {"background_background": "classic", "background_color": bg,
          "border_radius": radius(rad), "padding": box(pad, pad, pad, pad),
          "flex_gap": {"unit": "px", "size": 0, "column": "0", "row": "0"}}
    if borda:
        st.update({"border_border": "solid", "border_width": radius(1), "border_color": BORDA})
    st.update(s)
    return container(children, **st)


def grid(children, cols, gap=20, cols_tablet=None, **s):
    st = {"container_type": "grid",
          "grid_columns_grid": px(cols, "fr"),
          "grid_columns_grid_tablet": px(cols_tablet or min(cols, 2), "fr"),
          "grid_columns_grid_mobile": px(1, "fr"),
          "grid_rows_grid": px(1, "fr"),
          "grid_auto_flow": "row",
          "grid_gaps": {"unit": "px", "size": gap, "column": str(gap), "row": str(gap), "isLinked": True}}
    st.update(s)
    return container(children, **st)


def icon_box(icon, titulo, desc, box_size=42, icon_size=18, rad=12):
    pad = (box_size - icon_size) // 2
    return widget(
        "icon-box",
        selected_icon={"value": icon, "library": "fa-solid"},
        view="stacked", shape="square", position="top", text_align="left",
        title_text=titulo, description_text=desc, title_size="h3",
        primary_color=LARANJA_SUAVE, secondary_color=LARANJA,
        icon_size=px(icon_size), icon_padding=px(pad), border_radius=radius(rad),
        icon_space=px(22), title_bottom_space=px(10),
        title_color=TEXTO, description_color=TEXTO_2,
        **typo("title_", F_TITULO, 20, "600", 1.3, -0.2),
        **typo("description_", F_TEXTO, 15, "400", 1.6, -0.3),
    )


def lista(itens, cor_texto=TEXTO_2, cor_icone=TEXTO, inline=False, icone="fas fa-check", gap=10,
          fs=14, cor_hover=None, **s):
    base = {
        "icon_list": [{"_id": uid(), "text": t if isinstance(t, str) else t[0],
                       "selected_icon": {"value": icone, "library": "fa-solid" if icone else ""},
                       **({"link": link(t[1], len(t) > 2 and t[2])} if not isinstance(t, str) else {})}
                      for t in itens],
        "icon_color": cor_icone, "text_color": cor_texto, "icon_size": px(12),
        "text_indent": px(10), "space_between": px(gap),
        **typo("icon_", F_TEXTO, fs, "400" if not inline else "500", 1.45),
    }
    if inline:
        base["view"] = "inline"
    if cor_hover:
        base["text_color_hover"] = cor_hover
    base.update(s)
    return widget("icon-list", **base)


# ================================================================= SEÇÕES

# ---------------------------------------------------------------- HEADER
header = container(
    [
        container([
            imagem(IMG_LOGO, image_size="full", width=px(152, "px"), link_to="custom", link=link("#hero"),
                   _element_width="auto"),
            lista([("Recursos", "#recursos"), ("Na prática", "#na-pratica"), ("Planos", "#planos"), ("FAQ", "#faq")],
                  inline=True, icone="", gap=28, cor_texto=TEXTO_2, cor_hover=TEXTO, fs=14,
                  _element_width="auto", hide_mobile="hidden-mobile", hide_tablet="hidden-tablet"),
            container([
                botao("Portal do Sócio", LINK_PORTAL, "branco", "p", external=True,
                      icon="fas fa-sign-in-alt", _element_width="auto",
                      hide_mobile="hidden-mobile"),
                botao("Agendar demonstração", "#contato", "laranja", "p", _element_width="auto"),
            ], flex_direction="row", flex_align_items="center", flex_justify_content="flex-end",
               width=px(380, "px"), width_mobile=px(210, "px"), _flex_size="none", flex_gap={"unit": "px", "size": 10, "column": "10", "row": "10"}),
        ], content_width="boxed", boxed_width=px(LARGURA), flex_direction="row",
           flex_justify_content="space-between", flex_align_items="center",
           min_height=px(68), padding=box(0, 24, 0, 24), padding_mobile=box(0, 16, 0, 16)),
    ],
    content_width="full", padding=box(0, 0, 0, 0),
    background_background="classic", background_color="rgba(246, 244, 239, 0.9)",
    border_border="solid", border_width=box(0, 0, 1, 0), border_color="#E0DED9",
    sticky="top", sticky_on=["desktop", "tablet", "mobile"], sticky_effects_offset=0,
    z_index=99, _element_id="topo",
    custom_css="selector{backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);}",
)

# ---------------------------------------------------------------- HERO
hero = container(
    [
        container([
            heading("Sistema de gestão para clubes de tênis", tag="p", color=LARANJA, align="center",
                    **typo("", F_MONO, 12, "600", 1.2, 0.96, "uppercase"),
                    _element_width="auto",
                    _background_background="classic", _background_color=LARANJA_SUAVE,
                    _border_border="solid", _border_width=radius(1), _border_color="rgba(200, 82, 44, 0.22)",
                    _border_radius=radius(9999), _padding=box(6, 14, 6, 14), _margin=box(0, 0, 24, 0)),
            heading("Toda a gestão do seu clube de tênis em um só lugar.", tag="h1", align="center",
                    **typo("", F_TITULO, 52, "700", 1.08, -1.56, size_tablet=46, size_mobile=36),
                    _element_width="initial", _element_custom_width=px(640),
                    _element_custom_width_mobile=px(100, "%"), _margin=box(0, 0, 24, 0)),
            texto("<p>Chega de planilhas, cadernos na recepção e grupos de WhatsApp sem fim. "
                  "Controle quadras de saibro, aulas, reposições, chaves triangulares, bistrô e Pix "
                  "em uma plataforma feita para o tênis.</p>", align="center",
                  **typo("", F_TEXTO, 18, "400", 1.6, -0.36, size_mobile=16),
                  _element_width="initial", _element_custom_width=px(580),
                  _element_custom_width_mobile=px(100, "%"), _margin=box(0, 0, 16, 0)),
            container([
                botao("Testar grátis por 14 dias", "#contato", "laranja", _element_width="auto"),
                botao("Ver o sistema por dentro", "#na-pratica", "branco", _element_width="auto"),
            ], flex_direction="row", flex_justify_content="center", flex_wrap="wrap",
               flex_gap={"unit": "px", "size": 12, "column": "12", "row": "12"}, padding=box(8, 0, 0, 0)),
            heading("14 dias grátis &nbsp;•&nbsp; Sem cartão de crédito &nbsp;•&nbsp; Implantação assistida em 48h",
                    tag="p", color="#44403C", align="center", **typo("", F_TEXTO, 13, "500", 1.2),
                    _margin=box(24, 0, 56, 0)),
            container([
                imagem(IMG_DASH, rad=12, width=px(100, "%")),
            ], background_background="classic", background_color=BRANCO,
               border_radius=radius(22), padding=box(12, 12, 12, 12),
               width=px(980, "px"), width_mobile=px(100, "%"), _flex_size="none",
               box_shadow_box_shadow_type="yes",
               box_shadow_box_shadow={"horizontal": 0, "vertical": 24, "blur": 56, "spread": 0,
                                      "color": "rgba(28, 25, 23, 0.10)"}),
        ], content_width="boxed", boxed_width=px(LARGURA), flex_align_items="center",
           flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"}),
    ],
    _element_id="hero", flex_align_items="center",
    padding=box(64, 24, 80, 24), padding_mobile=box(48, 16, 56, 16),
    background_background="classic", background_color=CREME,
    background_image={"url": IMG_HERO_BG, "id": "", "source": "library"},
    background_position="center center", background_size="cover", background_repeat="no-repeat",
    background_overlay_background="gradient",
    background_overlay_color="rgba(246, 244, 239, 0.94)", background_overlay_color_stop=px(0, "%"),
    background_overlay_color_b=VERDE, background_overlay_color_b_stop=px(100, "%"),
    background_overlay_gradient_angle=px(180, "deg"),
    custom_css=(
        "selector::before{background-image:linear-gradient(180deg, rgba(246,244,239,.94) 0%, "
        "rgba(246,244,239,.82) 42%, rgba(246,244,239,.2) 74%, rgba(11,59,44,.92) 96%, #0B3B2C 100%) !important;"
        "opacity:1 !important;}"
    ),
)

# ---------------------------------------------------------------- NÚMEROS


def stat(num, label):
    return container([
        heading(num, tag="p", color=CLARO, **typo("", F_TITULO, 36, "700", 1.1),
                _margin=box(0, 0, 8, 0)),
        heading(label, tag="p", color=CLARO_78, **typo("", F_TEXTO, 14, "400", 1.4)),
    ], flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"})


numeros = boxed([
    grid([stat("120+", "Clubes de tênis gerenciados"), stat("85 mil", "Reservas de quadra por mês"),
          stat("12h", "Economizadas por semana"), stat("60%", "Menos inadimplência em 90 dias")],
         cols=4, gap=24, cols_tablet=2, grid_columns_grid_mobile=px(2, "fr")),
], background_background="classic", background_color=VERDE,
   padding=box(40, 24, 56, 24), padding_mobile=box(32, 20, 48, 20))

# ---------------------------------------------------------------- PROBLEMA
problemas = [
    ("fas fa-calendar-times", "Conflitos de horário e reservas duplicadas",
     "Dois sócios no mesmo horário da Quadra 1, bloqueios de chuva avisados tarde demais e recepção sobrecarregada no WhatsApp."),
    ("fas fa-file-alt", "Planilhas e cadernos que nunca batem",
     "Agenda em um lugar, controle de aulas no caderno do professor e comandas do bistrô anotadas no papel."),
    ("fas fa-sync-alt", "Reposições e créditos sem rastreabilidade",
     "Difícil saber quantas aulas o aluno já usou no ciclo, quem tem direito a reposição por chuva e quem está sem agendar."),
    ("fas fa-exclamation-circle", "Inadimplência percebida tarde demais",
     "Mensalidades vencidas, consumos do bistrô esquecidos e cobranças manuais constrangedoras todo início de mês."),
]
problema = boxed([
    eyebrow("O cenário atual"),
    h2("Gerir um clube de tênis não deveria ser um quebra-cabeça.", max_w=560),
    grid([card([icon_box(i, t, d)], rad=18, pad=28) for i, t, d in problemas], cols=2,
         _margin=box(40, 0, 0, 0)),
], _element_id="problema", background_background="classic", background_color=CREME,
   flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"})

# ---------------------------------------------------------------- RECURSOS
modulos = [
    ("fas fa-calendar-check", "Reserva de Quadras",
     "Disponibilidade em tempo real, valores por horário, uso técnico e bloqueio rápido por chuva ou manutenção."),
    ("fas fa-graduation-cap", "Aulas & Reposições",
     "Chamada diária do professor, controle de cota mensal, validade de ciclo e crédito automático para dias de chuva."),
    ("fas fa-trophy", "Chaves Triangulares",
     "Etapas mensais com grupos de 3 tenistas, pontuação automática, tabela de classificação e envio de placar."),
    ("fas fa-mug-hot", "Bistrô & Comandas",
     "PDV integrado ao cadastro do sócio com categorias, busca rápida e fechamento direto na fatura mensal."),
    ("fas fa-wallet", "Financeiro & Pix",
     "Faturas unificadas de mensalidade, aulas e bistrô com vencimentos claros e baixa automática via Pix."),
    ("fas fa-users", "Portal do Sócio",
     "Cada tenista e professor acessa seus horários, chaves e faturas com login próprio na marca do seu clube."),
]
recursos = boxed([
    eyebrow("Um sistema, todos os módulos"),
    h2("Tudo o que a rotina do tênis exige — conectado de ponta a ponta.", max_w=600),
    grid([card([icon_box(i, t, d, box_size=40, rad=10)], rad=18, pad=26) for i, t, d in modulos], cols=3,
         _margin=box(40, 0, 0, 0)),
], _element_id="recursos", background_background="classic", background_color=CREME_ESCURO,
   flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"})

# ---------------------------------------------------------------- NA PRÁTICA


def vitrine(tag, titulo, desc, img, imagem_esquerda=False):
    txt = container([
        eyebrow(tag),
        heading(titulo, tag="h3", **typo("", F_TITULO, 26, "700", 1.2, -0.52, size_mobile=22),
                _margin=box(0, 0, 16, 0)),
        texto(f"<p>{desc}</p>", **typo("", F_TEXTO, 15, "400", 1.6, -0.3)),
    ], width=px(45, "%"), width_mobile=px(100, "%"), flex_justify_content="center",
       flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"},
       padding=box(0, 16, 0, 16) if not imagem_esquerda else box(0, 0, 0, 0),
       padding_mobile=box(0, 0, 0, 0))
    fig = container([
        imagem(img, rad=12, width=px(100, "%"),
               image_border_border="solid", image_border_width=radius(1), image_border_color=BORDA),
    ], width=px(55, "%"), width_mobile=px(100, "%"))
    filhos = [fig, txt] if imagem_esquerda else [txt, fig]
    return container(filhos, flex_direction="row", flex_direction_mobile="column",
                     flex_align_items="center",
                     flex_gap={"unit": "px", "size": 40, "column": "40", "row": "24"},
                     background_background="classic", background_color=BRANCO,
                     border_border="solid", border_width=radius(1), border_color=BORDA,
                     border_radius=radius(22), padding=box(28, 28, 28, 28),
                     padding_mobile=box(20, 20, 20, 20))


na_pratica = boxed([
    eyebrow("Por dentro do MatchClub"),
    h2("Telas reais do sistema em operação.", max_w=600),
    texto("<p>Nada de telas genéricas: veja como professores, recepção e tenistas usam o MatchClub todos os dias.</p>",
          **typo("", F_TEXTO, 18, "400", 1.6, -0.36, size_mobile=16),
          _element_width="initial", _element_custom_width=px(520), _element_custom_width_mobile=px(100, "%"),
          _margin=box(16, 0, 40, 0)),
    container([
        vitrine("Quadras & Horários", "Disponibilidade em tempo real e gestão de bloqueios.",
                "Visualize quadras de saibro ou rápidas com tarifa por hora, horários livres e modo de uso técnico para treinos e manutenção.",
                IMG_QUADRAS),
        vitrine("Chaves Triangulares", "Torneios e etapas mensais que rodam sozinhos.",
                "Monte chaves por classe, acompanhe o progresso dos confrontos, combine jogos pelo WhatsApp e registre placares em segundos.",
                IMG_CHAVES, imagem_esquerda=True),
        vitrine("Aulas & Créditos", "Controle total de cota mensal e reposições.",
                "Saiba exatamente quem cumpriu a cota do mês, quem tem créditos de falta ou chuva e quem precisa de atenção prioritária.",
                IMG_AULAS),
    ], flex_gap={"unit": "px", "size": 40, "column": "40", "row": "40"}),
], _element_id="na-pratica", background_background="classic", background_color=CREME,
   flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"})

# ---------------------------------------------------------------- PASSOS
passos_dados = [
    ("01", "Configuramos para você", "Importamos seus sócios, quadras, horários e tabelas de preço em até 48 horas."),
    ("02", "Sua equipe começa a usar", "Treinamento rápido para recepção e professores, com suporte humano direto no WhatsApp."),
    ("03", "Você acompanha tudo", "Tenistas reservam, jogam chaves e pagam via Pix enquanto você vê tudo no painel."),
]
passos = boxed([
    eyebrow("No ar em 3 passos"),
    h2("Implantação guiada sem parar o seu clube.", max_w=600),
    grid([card([
        heading(n, tag="span", color=LARANJA, **typo("", F_MONO, 14, "700", 1.2), _margin=box(0, 0, 20, 0)),
        heading(t, tag="h3", **typo("", F_TITULO, 20, "600", 1.3, -0.2), _margin=box(0, 0, 10, 0)),
        texto(f"<p>{d}</p>", **typo("", F_TEXTO, 15, "400", 1.6, -0.3)),
    ], bg=CREME, rad=18, pad=28) for n, t, d in passos_dados], cols=3, _margin=box(40, 0, 0, 0)),
], _element_id="como-funciona", background_background="classic", background_color=BRANCO,
   flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"})

# ---------------------------------------------------------------- PLANOS


def plano(nome, selo, preco, itens, destaque=False):
    cor_t = CLARO if destaque else TEXTO
    selo_w = heading(selo, tag="span", color=BRANCO if destaque else TEXTO_2,
                     **typo("", F_TEXTO, 12, "600", 1.2), _element_width="auto",
                     _background_background="classic",
                     _background_color=LARANJA if destaque else CREME_ESCURO,
                     _border_radius=radius(9999), _padding=box(4, 10, 4, 10))
    topo = container([
        heading(nome, tag="h3", color=cor_t, **typo("", F_TITULO, 24, "700", 1.2), _element_width="auto"),
        selo_w,
    ], flex_direction="row", flex_justify_content="space-between", flex_align_items="center",
       flex_gap={"unit": "px", "size": 8, "column": "8", "row": "8"})
    cor_mes = "rgba(246, 244, 239, 0.7)" if destaque else TEXTO_3
    valor = heading(
        f'{preco} <span style="font-family:{F_TEXTO},sans-serif;font-size:14px;font-weight:500;'
        f'letter-spacing:0;color:{cor_mes}">/mês</span>',
        tag="p", color=BRANCO if destaque else TEXTO,
        **typo("", F_TITULO, 40, "700", 1, -0.8), _margin=box(24, 0, 24, 0))
    lst = lista(itens, cor_texto="rgba(246, 244, 239, 0.9)" if destaque else TEXTO_2,
                cor_icone=CLARO if destaque else TEXTO, gap=10, fs=14,
                _margin=box(0, 0, 32, 0))
    btn = botao("Testar 14 dias grátis", "#contato", "laranja" if destaque else "branco", full=True)
    extra = {}
    if destaque:
        extra = {"box_shadow_box_shadow_type": "yes",
                 "box_shadow_box_shadow": {"horizontal": 0, "vertical": 20, "blur": 44, "spread": 0,
                                           "color": "rgba(11, 59, 44, 0.18)"},
                 "border_border": "solid", "border_width": radius(1), "border_color": VERDE}
    c = card([topo, valor, lst, btn], bg=VERDE if destaque else BRANCO, rad=20, pad=32, **extra)
    c["settings"]["flex_justify_content"] = "space-between"
    return c


planos = boxed([
    eyebrow("Planos"),
    h2("Um plano para cada fase do clube.", max_w=600),
    texto("<p>14 dias grátis para testar sem compromisso, sem cartão de crédito e sem fidelidade.</p>",
          **typo("", F_TEXTO, 18, "400", 1.6, -0.36, size_mobile=16),
          _element_width="initial", _element_custom_width=px(520), _element_custom_width_mobile=px(100, "%"),
          _margin=box(16, 0, 40, 0)),
    grid([
        plano("Saque", "Clubes pequenos", "R$ 197",
              ["Até 2 quadras de tênis", "Reserva online em tempo real", "Gestão de alunos & turmas",
               "Cobrança de mensalidades via Pix", "Suporte humano no WhatsApp"]),
        plano("Smash", "Mais escolhido", "R$ 397",
              ["Quadras ilimitadas", "Portal do Sócio com sua marca", "Chaves triangulares & ranking",
               "Bistrô & controle financeiro completo", "Automação e avisos no WhatsApp"], destaque=True),
        plano("Grand Slam", "Redes & alto volume", "R$ 697",
              ["Múltiplas unidades e sedes", "Torneios e chaves avançadas", "Relatórios executivos & DRE",
               "Gerente de conta dedicado", "Integrações & API personalizada"]),
    ], cols=3, cols_tablet=1, grid_columns_grid_tablet=px(1, "fr")),
], _element_id="planos", background_background="classic", background_color=CREME,
   flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"})

# ---------------------------------------------------------------- FAQ
faq_itens = [
    ("O sistema serve exclusivamente para clubes de tênis?",
     "Sim. O MatchClub foi desenhado para a rotina real de clubes e academias de tênis — quadras de saibro ou rápida, aulas avulsas ou mensais, reposições por chuva e chaves triangulares."),
    ("Como funcionam as reposições de aula em dias de chuva?",
     "Na chamada diária, o professor marca a aula como suspensa por chuva e o sistema gera automaticamente o crédito de reposição com prazo configurável (ex.: 60 dias)."),
    ("Os sócios precisam baixar algum aplicativo?",
     "Não é obrigatório. O Portal do Sócio funciona direto no navegador do celular ou computador, com login próprio e visual do seu clube."),
    ("Vocês ajudam a migrar os dados das nossas planilhas?",
     "Sim! Nossa equipe importa seus sócios, quadras, turmas e valores em até 48 horas, sem custo adicional na implantação."),
    ("Existe multa ou contrato de fidelidade?",
     "Não. Você testa grátis por 14 dias sem cartão de crédito e pode cancelar ou mudar de plano quando quiser."),
]
faq_widget = widget(
    "toggle",
    tabs=[{"_id": uid(), "tab_title": q, "tab_content": f"<p>{a}</p>"} for q, a in faq_itens],
    selected_icon={"value": "fas fa-plus", "library": "fa-solid"},
    selected_active_icon={"value": "fas fa-minus", "library": "fa-solid"},
    icon_align="right", title_html_tag="div", faq_schema="yes",
    border_width=px(0), space_between=px(12),
    title_background=BRANCO, title_color=TEXTO, tab_active_color=TEXTO,
    title_padding=box(22, 24, 22, 24),
    icon_color=TEXTO, icon_active_color=LARANJA, icon_space=px(16),
    content_background_color=BRANCO, content_color=TEXTO_2, content_padding=box(0, 24, 22, 24),
    **typo("title_", F_TITULO, 17, "600", 1.35),
    **typo("content_", F_TEXTO, 15, "400", 1.6),
    _element_width="initial", _element_custom_width=px(740), _element_custom_width_mobile=px(100, "%"),
    _margin=box(40, 0, 0, 0),
    custom_css=("selector .elementor-toggle-item{border-radius:16px;overflow:hidden;background:#fff;}"
                "selector .elementor-tab-title{border:0 !important;}"
                "selector .elementor-tab-content{border:0 !important;}"),
)
faq = boxed([
    eyebrow("Dúvidas frequentes", align="center"),
    h2("Antes de entrar em quadra.", align="center"),
    faq_widget,
], _element_id="faq", background_background="classic", background_color=CREME_ESCURO,
   flex_align_items="center", flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"})

# ---------------------------------------------------------------- CONTATO


def campo(cid, tipo, label, ph):
    return {"_id": uid(), "custom_id": cid, "field_type": tipo, "field_label": label,
            "placeholder": ph, "required": "true", "width": "100"}


form = widget(
    "form",
    form_name="Demonstração MatchClub",
    form_fields=[campo("nome", "text", "Seu nome", "Ex.: José Silva"),
                 campo("whatsapp", "tel", "WhatsApp", "(00) 00000-0000"),
                 campo("clube", "text", "Nome do clube", "Ex.: Clube Saibro & Tênis"),
                 campo("cidade", "text", "Cidade / UF", "Ex.: Londrina / PR")],
    show_labels="yes", input_size="sm", button_text="Quero minha demonstração",
    button_size="md", button_width="100", button_align="stretch",
    submit_actions=["email"], email_subject="Nova solicitação de demonstração — MatchClub",
    success_message="Recebemos seu pedido! Entraremos em contato pelo WhatsApp em breve.",
    column_gap=px(0), row_gap=px(16), label_spacing=px(8),
    label_color=TEXTO_2, **typo("label_", F_TEXTO, 13, "500", 1.2),
    field_text_color=TEXTO, **typo("field_", F_TEXTO, 14, "400", 1.2),
    field_background_color=CAMPO, field_border_color=BORDA, field_border_width=radius(1),
    field_border_radius=radius(10),
    button_background_color=LARANJA, button_background_hover_color=LARANJA_HOVER,
    button_text_color=BRANCO, button_hover_color=BRANCO, button_border_radius=radius(9999),
    button_text_padding=box(16, 22, 16, 22), **typo("button_", F_TEXTO, 15, "600", 1),
    custom_css=("selector .elementor-field-textual{min-height:42px;padding:10px 12px;}"
                "selector .elementor-field::placeholder{color:#999;}"
                "selector .elementor-field-type-submit{margin-top:8px;}"),
)

contato = boxed([
    container([
        eyebrow("Agende sua demonstração", color=PESSEGO),
        h2("Pronto para colocar seu clube no automático?", color=CLARO),
        texto("<p>Mostramos o MatchClub funcionando ao vivo com a rotina do seu clube de tênis em uma conversa de 20 minutos.</p>",
              color=CLARO_82, **typo("", F_TEXTO, 16, "400", 1.6), _margin=box(16, 0, 24, 0)),
        botao("Prefiro falar no WhatsApp", LINK_WHATSAPP, "branco", external=True),
    ], width=px(45, "%"), width_tablet=px(100, "%"), flex_justify_content="center",
       flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"}),
    card([
        heading("Agende sua demonstração gratuita", tag="h3", **typo("", F_TITULO, 20, "600", 1.3, -0.2),
                _margin=box(0, 0, 24, 0)),
        form,
    ], rad=20, pad=32, borda=False, width=px(568, "px"), width_tablet=px(100, "%"), _flex_size="none"),
], _element_id="contato", background_background="classic", background_color=VERDE,
   flex_direction="row", flex_direction_tablet="column", flex_justify_content="space-between",
   flex_align_items="center", flex_gap={"unit": "px", "size": 48, "column": "48", "row": "48"},
   padding=box(88, 24, 88, 24))


# ---------------------------------------------------------------- RODAPÉ


def col_links(titulo, itens):
    return container([
        heading(titulo, tag="p", color=CLARO, **typo("", F_TITULO, 14, "600", 1.2), _margin=box(0, 0, 14, 0)),
        lista(itens, icone="", cor_texto=CLARO_70, cor_hover=CLARO, gap=12, fs=14),
    ], flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"})


rodape = boxed([
    container([
        container([
            imagem(IMG_LOGO, width=px(162, "px"),
                   custom_css="selector img{filter:brightness(0) invert(93%) sepia(12%) saturate(420%) hue-rotate(5deg);}",
                   _margin=box(0, 0, 18, 0)),
            texto("<p>Sistema de gestão para clubes de tênis.<br>Um sistema by Otimazze.</p>",
                  color=CLARO_70, **typo("", F_TEXTO, 14, "400", 1.55)),
        ], width=px(40, "%"), width_mobile=px(100, "%"),
           flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"}),
        container([
            col_links("Produto", [("Recursos", "#recursos"), ("Na prática", "#na-pratica"),
                                  ("Planos", "#planos"), ("FAQ", "#faq")]),
            col_links("Sistema", [("Portal do Sócio", LINK_PORTAL, True), ("Agendar demo", "#contato")]),
        ], width=px(200, "px"), width_mobile=px(100, "%"), _flex_size="none",
           flex_gap={"unit": "px", "size": 48, "column": "48", "row": "48"},
           flex_direction="column", flex_direction_mobile="row"),
    ], flex_direction="row", flex_direction_mobile="column", flex_justify_content="space-between",
       flex_gap={"unit": "px", "size": 40, "column": "40", "row": "40"}, padding=box(0, 0, 40, 0),
       border_border="solid", border_width=box(0, 0, 1, 0), border_color="rgba(246, 244, 239, 0.12)"),
    heading("© SINCE 2026 MatchClub — Sistema de gestão para clubes de tênis.", tag="p", color=CLARO_55,
            **typo("", F_MONO, 12, "400", 1.2), _margin=box(32, 0, 0, 0)),
], background_background="classic", background_color=RODAPE, padding=box(56, 24, 48, 24),
   flex_gap={"unit": "px", "size": 0, "column": "0", "row": "0"}, _element_id="rodape")

# ================================================================= MONTAGEM

PAGE_CSS = """html{scroll-behavior:smooth;}
body{background:#F6F4EF;}
#hero,#problema,#recursos,#na-pratica,#planos,#faq,#contato{scroll-margin-top:68px;}
.elementor-widget-heading .elementor-heading-title a{color:inherit;}
.elementor-widget-icon-list .elementor-icon-list-item a{transition:color .2s;}
.elementor-widget-button .elementor-button{transition:all .2s ease;}
.elementor-widget-button .elementor-button:hover{transform:translateY(-1px);}
"""

page_settings = {
    "template": "elementor_canvas",
    "hide_title": "yes",
    "background_background": "classic",
    "background_color": CREME,
    "custom_css": PAGE_CSS,
}


def doc(title, content, tipo="page", settings=None):
    return {"version": "0.4", "title": title, "type": tipo,
            "page_settings": settings if settings is not None else {}, "content": content}


aqui = os.path.dirname(os.path.abspath(__file__))
saidas = {
    "matchclub-landing-page.json": doc(
        "MatchClub — Landing Page (completa)",
        [header, hero, numeros, problema, recursos, na_pratica, passos, planos, faq, contato, rodape],
        settings=page_settings),
    "matchclub-header.json": doc("MatchClub — Header", [header], tipo="header"),
    "matchclub-footer.json": doc("MatchClub — Footer", [rodape], tipo="footer"),
    "matchclub-conteudo-sem-header-footer.json": doc(
        "MatchClub — Conteúdo (sem header/footer)",
        [hero, numeros, problema, recursos, na_pratica, passos, planos, faq, contato],
        settings={k: v for k, v in page_settings.items() if k != "template"} | {"template": "elementor_header_footer"}),
}
for nome, data in saidas.items():
    with open(os.path.join(aqui, nome), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print("gerado:", nome)
