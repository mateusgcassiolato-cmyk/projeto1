/**
 * Prospecção de clubes de tênis e beach tennis (Google Sheets + Apify).
 * Cole este arquivo inteiro em Extensões > Apps Script. Guia: README.md.
 *
 * Parte 1: regras, sem acesso ao Google. Datas são textos AAAA-MM-DD.
 * Parte 2: planilha, menu e Apify.
 */

// ===================================================================
// PARTE 1: REGRAS
// ===================================================================

var CONFIG = [
  ['Seu nome', '', 'Aparece nas mensagens'],
  ['Nome do produto', '', 'Aparece nas mensagens'],
  ['Contatos por dia', 10, 'Limite da aba Hoje, contando os já feitos no dia'],
  ['Avaliações por clube', 10, 'Quantas avaliações recentes ler'],
  ['Sistemas concorrentes', 'playtomic, letzplay', 'Separados por vírgula. Procurados no endereço do site'],
  ['Preço: local (US$)', 0.004, 'Confira em apify.com/compass/crawler-google-places'],
  ['Preço: contatos do site (US$)', 0.002, 'Por local, no mesmo coletor'],
  ['Preço: avaliação (US$)', 0.0006, 'Confira em apify.com/compass/Google-Maps-Reviews-Scraper'],
  ['Prioridade A a partir de', 70, 'Nota mínima'],
  ['Prioridade B a partir de', 45, 'Nota mínima'],
  ['Pontos: reserva manual', 15, 'WhatsApp, telefone ou direct'],
  ['Pontos: sem sistema', 10, 'Só quando Sistema atual = Nenhum'],
  ['Pontos: reclamação', 5, 'Reclamação sobre reserva, atendimento ou cobrança'],
  ['Pontos: várias receitas', 5, 'Duas ou mais fontes de receita'],
  ['Pontos: 200+ avaliações', 15, 'Porte'],
  ['Pontos: 75 a 199 avaliações', 10, 'Porte'],
  ['Pontos: 25 a 74 avaliações', 5, 'Porte'],
  ['Pontos: 6+ quadras', 10, 'Porte'],
  ['Pontos: 3 a 5 quadras', 7, 'Porte'],
  ['Pontos: 1 a 2 quadras', 3, 'Porte'],
  ['Pontos: celular', 8, 'Contato'],
  ['Pontos: e-mail', 4, 'Contato'],
  ['Pontos: Instagram', 3, 'Contato'],
  ['Pontos: decisor', 5, 'Confiança alta ou média'],
  ['Pontos: arena nova', 12, 'Nova (até 12 meses) ou em expansão'],
  ['Pontos: reclamação recente', 8, 'Últimos 90 dias']
];

var MODELOS = [
  ['Reserva manual', 'Reserva por WhatsApp, telefone ou direct', 'Oi! Aqui é {seu_nome}, da {produto}. Vi que as reservas em {clube} são feitas {canal}. Vocês ainda controlam os horários na mão? Quem cuida dessa parte aí?'],
  ['Reclamação', 'Só quando Reclamação confirmada = Sim', 'Oi! Aqui é {seu_nome}, da {produto}. Vi comentários no Google sobre reservas e atendimento em {clube}. Trabalho com um sistema de reservas e financeiro para clubes. Com quem posso falar sobre isso?'],
  ['Já usa sistema', 'Quando Sistema atual tem um nome', 'Oi! Aqui é {seu_nome}, da {produto}. Vi que vocês usam o {sistema}. Ele também controla mensalistas e pagamentos ou isso fica em planilha?'],
  ['Primeiro contato', 'Quando ainda não se sabe como o clube reserva', 'Oi! Aqui é {seu_nome}, da {produto}. Como vocês organizam as reservas de quadra em {clube} hoje? Quem cuida dessa parte aí?'],
  ['Dia 4', 'Primeiro retorno', 'Oi! Passando para saber se minha mensagem chegou a quem cuida das reservas em {clube}. Posso mostrar em 15 minutos como funciona?'],
  ['Dia 10', 'Última mensagem', 'Oi! Não quero incomodar, então esta é minha última mensagem. Se organizar reservas e mensalidades virar prioridade em {clube}, é só me chamar.']
];

var CANAIS = { 'WhatsApp': 'pelo WhatsApp', 'Telefone': 'por telefone', 'Direct': 'pelo direct do Instagram' };
var EM_CONVERSA = ['Respondeu', 'Demonstração', 'Teste/Proposta'];
var SITES_COMPARTILHADOS = ['instagram.com', 'facebook.com', 'linktr.ee', 'wa.me', 'whatsapp.com', 'google.com', 'bio.link', 'linkbio.co'];
var ASSUNTOS = /reserv|agend|marcar|horario|atend|respond|cobran|cobrad|cobrar|mensalid|pagament|whats/;

function configPadrao() {
  var c = {};
  CONFIG.forEach(function (x) { c[x[0]] = x[1]; });
  return c;
}

function semAcento(t) {
  return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Remove do início os sinais que o Sheets interpretaria como fórmula. */
function textoSeguro(t) {
  return String(t == null ? '' : t).replace(/^[\s=+\-@]+/, '').trim();
}

/** Telefone brasileiro com DDD, ou null. */
function telefone(t) {
  var original = String(t == null ? '' : t).trim();
  if (/^\+(?!\s*55)/.test(original)) return null;
  var d = original.replace(/\D/g, '');
  if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2);
  d = d.replace(/^0+/, '');
  if (d.length !== 10 && d.length !== 11) return null;
  var celular = d.length === 11 && d.charAt(2) === '9';
  if (d.length === 11 && !celular) return null;
  var meio = d.length - 4;
  return { digitos: d, celular: celular, texto: '(' + d.slice(0, 2) + ') ' + d.slice(2, meio) + '-' + d.slice(meio) };
}

function dominio(url) {
  var m = String(url || '').toLowerCase().match(/^(?:https?:\/\/)?(?:www\.)?([^\/?#:\s]+\.[^\/?#:\s]+)/);
  return m ? m[1] : '';
}

/** Domínio que identifica o clube; vazio para redes sociais e agregadores. */
function dominioProprio(url) {
  var d = dominio(url);
  var compartilhado = SITES_COMPARTILHADOS.some(function (s) { return d === s || d.slice(-s.length - 1) === '.' + s; });
  return compartilhado ? '' : d;
}

function somarDias(iso, dias) {
  var p = iso.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2] + dias)).toISOString().slice(0, 10);
}

function temConcorrente(c) {
  var s = semAcento(c['Sistema atual']);
  return s !== '' && s !== 'nenhum';
}

function situacaoReclamacao(c, hoje) {
  if (!c['Data da reclamação']) return '';
  return c['Data da reclamação'] >= somarDias(hoje, -90) ? 'Recente' : 'Antiga';
}

function pontuar(c, cfg, hoje) {
  var n = 0, falta = [];
  function soma(regra) { n += Number(cfg['Pontos: ' + regra]) || 0; }
  var aval = Number(c['Avaliações']) || 0, quadras = Number(c['Quadras']) || 0;

  if (CANAIS[c['Como reserva']]) soma('reserva manual');
  if (!c['Como reserva']) falta.push('reserva');
  if (semAcento(c['Sistema atual']) === 'nenhum') soma('sem sistema');
  if (!c['Sistema atual']) falta.push('sistema');
  if (Number(c['Fontes de receita']) >= 2) soma('várias receitas');

  if (aval >= 200) soma('200+ avaliações');
  else if (aval >= 75) soma('75 a 199 avaliações');
  else if (aval >= 25) soma('25 a 74 avaliações');
  if (quadras >= 6) soma('6+ quadras');
  else if (quadras >= 3) soma('3 a 5 quadras');
  else if (quadras >= 1) soma('1 a 2 quadras');
  if (!c['Quadras']) falta.push('quadras');

  if (celularDe(c)) soma('celular');
  if (c['E-mail']) soma('e-mail');
  if (c['Instagram']) soma('Instagram');
  if (decisorConfirmado(c)) soma('decisor'); else falta.push('decisor');

  if (c['Nova ou em expansão'] === 'Sim') soma('arena nova');
  var rec = c['Reclamação confirmada'] === 'Não' ? '' : situacaoReclamacao(c, hoje);
  if (rec) soma('reclamação');
  if (rec === 'Recente') soma('reclamação recente');

  return {
    nota: n,
    prioridade: n >= Number(cfg['Prioridade A a partir de']) ? 'A' : n >= Number(cfg['Prioridade B a partir de']) ? 'B' : 'C',
    confirmar: falta.join(', '),
    abordagem: temConcorrente(c) ? 'Troca de sistema' : 'Primeira compra'
  };
}

function decisorConfirmado(c) {
  return !!c['Decisor'] && (c['Confiança'] === 'Alta' || c['Confiança'] === 'Média');
}

function celularDe(c) {
  var t = telefone(c['WhatsApp confirmado']) || telefone(c['Celular provável']);
  return t && t.celular ? t.texto : '';
}

/** Avaliação ruim mais recente sobre reserva, atendimento ou cobrança. */
function acharReclamacao(avaliacoes) {
  var achadas = avaliacoes.filter(function (a) {
    return a.text && a.stars && a.stars <= 3 && a.publishedAtDate && ASSUNTOS.test(semAcento(a.text));
  }).sort(function (a, b) { return a.publishedAtDate < b.publishedAtDate ? 1 : -1; });
  if (!achadas.length) return null;
  return { trecho: textoSeguro(achadas[0].text).slice(0, 300), data: achadas[0].publishedAtDate.slice(0, 10) };
}

/** Campos do clube que mudam quando um resultado é registrado. */
function aplicarResultado(c, resultado, hoje, modelo) {
  var m = {};
  if (resultado === 'Mensagem enviada') {
    m['Último contato'] = hoje;
    if (!c['Contato funciona']) m['Contato funciona'] = 'Sim';
    if (EM_CONVERSA.indexOf(c['Status']) >= 0) { m['Data da próxima ação'] = somarDias(hoje, 2); return m; }
    var feitos = Number(c['Contatos feitos']) || 0;
    feitos = feitos >= 3 ? 1 : feitos + 1;
    var passo = [['Retorno do dia 4', 3], ['Última mensagem', 6], ['Reavaliar', 90]][feitos - 1];
    m['Status'] = 'Contatado';
    m['Contatos feitos'] = feitos;
    m['Próxima ação'] = passo[0];
    m['Data da próxima ação'] = somarDias(hoje, passo[1]);
    if (!c['Primeiro contato']) { m['Primeiro contato'] = hoje; m['Modelo usado'] = modelo || ''; }
  } else if (resultado === 'Respondeu' || resultado === 'Demonstração marcada') {
    var demo = resultado !== 'Respondeu';
    m['Status'] = demo ? 'Demonstração' : 'Respondeu';
    m['Contato funciona'] = 'Sim';
    if (!c['Primeiro contato']) m['Primeiro contato'] = hoje;
    if (!c['Respondeu em']) m['Respondeu em'] = hoje;
    if (demo && !c['Demonstração em']) m['Demonstração em'] = hoje;
    m['Próxima ação'] = demo ? 'Fazer demonstração' : 'Marcar demonstração';
    m['Data da próxima ação'] = somarDias(hoje, 1);
  } else if (resultado === 'Número não funciona') {
    m['Contato funciona'] = 'Não';
    m['Próxima ação'] = 'Achar outro contato';
    m['Data da próxima ação'] = '';
  } else if (resultado === 'Pediu para não contatar') {
    m['Status'] = 'Perdido';
    m['Motivo da perda'] = 'Pediu para não contatar';
    m['Próxima ação'] = '';
    m['Data da próxima ação'] = '';
  }
  return m;
}

function escolherModelo(c) {
  if (EM_CONVERSA.indexOf(c['Status']) >= 0) return '';
  var feitos = Number(c['Contatos feitos']) || 0;
  if (feitos === 1) return 'Dia 4';
  if (feitos === 2) return 'Dia 10';
  if (temConcorrente(c)) return 'Já usa sistema';
  if (c['Reclamação confirmada'] === 'Sim') return 'Reclamação';
  return CANAIS[c['Como reserva']] ? 'Reserva manual' : 'Primeiro contato';
}

function montarTexto(modelo, c, cfg) {
  var v = {
    seu_nome: cfg['Seu nome'], produto: cfg['Nome do produto'], clube: c['Clube'],
    sistema: c['Sistema atual'], canal: CANAIS[c['Como reserva']] || 'por mensagem'
  };
  return String(modelo || '').replace(/\{(\w+)\}/g, function (todo, k) { return v[k] == null ? todo : v[k]; });
}

function linkWhatsApp(numero, texto) {
  var t = telefone(numero);
  if (!t || !t.celular) return '';
  return 'https://wa.me/55' + t.digitos + (texto ? '?text=' + encodeURIComponent(texto) : '');
}

function bloqueado(c, naoContatar) {
  function numeros(x) {
    return ['Telefone', 'Celular provável', 'WhatsApp confirmado'].map(function (k) { return telefone(x[k]); })
      .filter(Boolean).map(function (t) { return t.digitos; });
  }
  var meus = numeros(c), site = dominioProprio(c['Site']);
  return naoContatar.some(function (n) {
    return (!!n['Código do local'] && n['Código do local'] === c['Código do local']) ||
      numeros(n).some(function (d) { return meus.indexOf(d) >= 0; }) ||
      (site !== '' && site === dominioProprio(n['Site']));
  });
}

function listaDeHoje(clubes, naoContatar, hoje, limite) {
  var feitos = clubes.filter(function (c) { return c['Último contato'] === hoje; }).length;
  var ativos = ['Qualificado', 'Contatado'].concat(EM_CONVERSA);
  return clubes.filter(function (c) {
    if (c['Válido'] !== 'Sim' || c['Contato funciona'] === 'Não' || c['Último contato'] === hoje) return false;
    if (ativos.indexOf(c['Status']) < 0 || bloqueado(c, naoContatar)) return false;
    var d = c['Data da próxima ação'];
    return d ? d <= hoje : c['Status'] === 'Qualificado';
  }).sort(function (a, b) {
    var da = a['Data da próxima ação'] || hoje, db = b['Data da próxima ação'] || hoje;
    if (da !== db) return da < db ? -1 : 1;
    return (Number(b['Nota']) || 0) - (Number(a['Nota']) || 0);
  }).slice(0, Math.max(0, limite - feitos));
}

/** Converte um resultado da Apify nas colunas automáticas de Clubes. */
function localParaClube(i, cidade, cfg, hoje) {
  var tels = [i.phoneUnformatted || i.phone].concat(i.phones || []).map(telefone).filter(Boolean);
  var cel = tels.filter(function (t) { return t.celular; })[0];
  var site = textoSeguro(i.website), insta = (i.instagrams || [])[0] || (dominio(site) === 'instagram.com' ? site : '');
  var categorias = semAcento([i.categoryName].concat(i.categories || []).join(' '));
  var avisos = [];
  if (/loja|artigos|store/.test(categorias)) avisos.push('Pode ser loja');
  if (/parque|praca|public/.test(categorias)) avisos.push('Pode ser quadra pública');
  if (/wa\.me|whatsapp\.com/.test(site)) avisos.push('Site abre o WhatsApp');
  if ((i.bookingLinks || []).length) avisos.push('Tem link de reserva no Google');
  var enderecos = [site].concat((i.bookingLinks || []).map(function (l) { return l && l.url; })).join(' ').toLowerCase();
  String(cfg['Sistemas concorrentes']).split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean)
    .forEach(function (s) { if (enderecos.indexOf(s) >= 0) avisos.push('Possível sistema: ' + s); });
  return {
    'Clube': textoSeguro(i.title), 'Telefone': tels.length ? tels[0].texto : '', 'Celular provável': cel ? cel.texto : '',
    'E-mail': textoSeguro((i.emails || [])[0]), 'Instagram': textoSeguro(insta), 'Site': site,
    'Categoria': textoSeguro(i.categoryName), 'Cidade': textoSeguro(i.city || cidade), 'Endereço': textoSeguro(i.address),
    'Nota no Google': i.totalScore == null ? '' : i.totalScore, 'Avaliações': i.reviewsCount == null ? '' : i.reviewsCount,
    'Alerta': avisos.join('; '), 'Maps': textoSeguro(i.url), 'Origem': 'Google Maps via Apify: ' + textoSeguro(i.searchString),
    'Coletado em': hoje, 'Código do local': i.placeId
  };
}

/** Acrescenta a cada clube o aviso de telefone ou site igual ao de outro. */
function avisarRepetidos(clubes) {
  var vistos = {};
  clubes.forEach(function (c) {
    var partes = String(c['Alerta'] || '').split('; ').filter(function (p) { return p && !/ igual ao de /.test(p); });
    var t = telefone(c['Telefone']), chaves = [];
    if (t) chaves.push(['Telefone', 't' + t.digitos]);
    if (dominioProprio(c['Site'])) chaves.push(['Site', 's' + dominioProprio(c['Site'])]);
    chaves.forEach(function (k) {
      if (vistos[k[1]]) partes.push(k[0] + ' igual ao de ' + vistos[k[1]]);
      else vistos[k[1]] = c['Clube'];
    });
    c['Alerta'] = partes.join('; ');
  });
}

function resumo(clubes, custo) {
  var v = clubes.filter(function (c) { return c['Válido'] === 'Sim'; });
  function conta(lista, f) { return lista.filter(f).length; }
  function contatado(c) { return !!c['Primeiro contato']; }
  function respondeu(c) { return !!c['Respondeu em']; }
  function grupos(campo) {
    var g = {};
    v.forEach(function (c) {
      var k = c[campo]; if (!k) return;
      g[k] = g[k] || { nome: k, clubes: 0, contatados: 0, responderam: 0 };
      g[k].clubes++;
      if (contatado(c)) g[k].contatados++;
      if (respondeu(c)) g[k].responderam++;
    });
    return Object.keys(g).map(function (k) { return g[k]; });
  }
  var melhores = v.slice().sort(function (a, b) { return (Number(b['Nota']) || 0) - (Number(a['Nota']) || 0); }).slice(0, 20);
  var ok = conta(v, function (c) { return c['Contato funciona'] === 'Sim'; });
  return {
    validos: v.length, contatoValido: ok, melhores: melhores.length, decisores: conta(melhores, decisorConfirmado),
    contatados: conta(v, contatado), responderam: conta(v, respondeu),
    demonstracoes: conta(v, function (c) { return !!c['Demonstração em']; }),
    clientes: conta(v, function (c) { return c['Status'] === 'Cliente'; }),
    porMensagem: grupos('Modelo usado'), porCidade: grupos('Cidade'),
    custo: custo, custoPorContato: ok ? custo / ok : null
  };
}

// ===================================================================
// PARTE 2: PLANILHA E APIFY
// ===================================================================

var API = 'https://api.apify.com/v2';
var COLETOR_LOCAIS = 'compass~crawler-google-places';
var COLETOR_AVALIACOES = 'compass~Google-Maps-Reviews-Scraper';
var MAX_AVALIACOES_CLUBES = 200;
var MAX_ERROS = 30;
var TETO_MINIMO = 0.5; // A Apify recusa execuções com teto menor, em US$.

var GRUPOS_CLUBES = [
  ['Resultado', '#e3e5e8', ['Prioridade', 'Nota']],
  ['Preenchido pela busca', '#d9e7fb', ['Clube', 'Telefone', 'Avaliações', 'Reclamação', 'Alerta']],
  ['Preenchido por você', '#fff0c2', ['Válido', 'Tipo', 'Quadras', 'Como reserva', 'Sistema atual', 'Fontes de receita', 'Nova ou em expansão', 'Reclamação confirmada', 'Decisor', 'Cargo', 'Fonte do decisor', 'Confiança', 'WhatsApp confirmado', 'Contato funciona', 'Observações']],
  ['Acompanhamento', '#d5eedd', ['Status', 'Próxima ação', 'Data da próxima ação', 'Último contato', 'Contatos feitos', 'Primeiro contato', 'Modelo usado', 'Respondeu em', 'Demonstração em', 'Motivo da perda']],
  ['Detalhes da busca', '#d9e7fb', ['A confirmar', 'Abordagem', 'Cidade', 'Endereço', 'Celular provável', 'E-mail', 'Instagram', 'Site', 'Maps', 'Categoria', 'Nota no Google', 'Trecho da reclamação', 'Data da reclamação', 'Avaliações lidas em', 'Origem', 'Coletado em', 'Código do local']]
];
var COLUNAS_LOCAL = ['Clube', 'Telefone', 'Avaliações', 'Alerta', 'Cidade', 'Endereço', 'Celular provável', 'E-mail', 'Instagram', 'Site', 'Maps', 'Categoria', 'Nota no Google', 'Origem', 'Coletado em'];
var COLUNAS_NOTA = ['Prioridade', 'Nota', 'Reclamação', 'A confirmar', 'Abordagem'];
var STATUS = ['Novo', 'Qualificado', 'Contatado', 'Respondeu', 'Demonstração', 'Teste/Proposta', 'Cliente', 'Perdido'];
var RESULTADOS = ['Mensagem enviada', 'Respondeu', 'Demonstração marcada', 'Número não funciona', 'Pediu para não contatar'];
var DATAS = ['Data da próxima ação', 'Último contato', 'Primeiro contato', 'Respondeu em', 'Demonstração em', 'Data da reclamação', 'Avaliações lidas em', 'Coletado em', 'Última execução', 'Data'];
var NUMEROS = ['Nota', 'Avaliações', 'Quadras', 'Fontes de receita', 'Contatos feitos', 'Nota no Google', 'Limite', 'Encontrados', 'Novos', 'Custo (US$)', 'Valor', '#'];
var OPCOES = {
  'Clubes': {
    'Válido': ['Sim', 'Não'], 'Tipo': ['Arena', 'Clube', 'Academia', 'Outro'], 'Como reserva': ['WhatsApp', 'Telefone', 'Direct', 'Sistema', 'Presencial'],
    'Nova ou em expansão': ['Sim', 'Não'], 'Reclamação confirmada': ['Sim', 'Não'], 'Confiança': ['Alta', 'Média', 'Baixa'],
    'Contato funciona': ['Sim', 'Não'], 'Status': STATUS
  },
  'Buscas': { 'Ativa': ['Sim', 'Não'] },
  'Hoje': { 'Resultado': RESULTADOS }
};
var ABAS = {
  'Hoje': ['#', 'Quando', 'Prioridade', 'Nota', 'Clube', 'Falar com', 'O que fazer', 'Mensagem', 'Abrir', 'Resultado', 'Texto da mensagem', 'Código do local'],
  'Clubes': GRUPOS_CLUBES.reduce(function (t, g) { return t.concat(g[2]); }, []),
  'Buscas': ['Ativa', 'Cidade', 'Termo', 'Limite', 'Situação', 'Encontrados', 'Novos', 'Última execução', 'Custo (US$)', 'Detalhe', 'Código da execução'],
  'Dados brutos': ['Coletado em', 'Termo', 'Clube', 'Categoria', 'Telefone', 'Site', 'Cidade', 'Endereço', 'Fechado', 'Maps', 'Código do local', 'Código da execução'],
  'Mensagens': ['Modelo', 'Quando usar', 'Texto'],
  'Painel': [],
  'Não contatar': ['Data', 'Clube', 'Telefone', 'Site', 'Código do local', 'Motivo'],
  'Config': ['Item', 'Valor', 'Explicação']
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Prospecção')
    .addItem('Preparar planilha', 'prepararPlanilha')
    .addItem('Configurar chave Apify', 'configurarChave')
    .addSeparator()
    .addItem('1. Buscar clubes', 'buscarClubes')
    .addItem('2. Buscar avaliações', 'buscarAvaliacoes')
    .addSeparator()
    .addItem('Recalcular notas', 'recalcularNotas')
    .addItem('Montar lista de hoje', 'montarHoje')
    .addItem('Atualizar painel', 'atualizarPainel')
    .addSeparator()
    .addItem('Apagar decisores sem resposta (6 meses)', 'limparDecisores')
    .addToUi();
}

// ---------- Acesso às abas, sempre pelo título da coluna ----------

function linhaTitulo_(nome) { return nome === 'Clubes' || nome === 'Hoje' ? 2 : 1; }

function aba_(nome) {
  var a = SpreadsheetApp.getActive().getSheetByName(nome);
  if (!a) throw new Error('A aba "' + nome + '" não existe. Use Prospecção > Preparar planilha.');
  return a;
}

function fuso_() { return SpreadsheetApp.getActive().getSpreadsheetTimeZone(); }
function hoje_() { return Utilities.formatDate(new Date(), fuso_(), 'yyyy-MM-dd'); }

function lerAba_(nome) {
  var aba = aba_(nome), t = linhaTitulo_(nome), cols = aba.getLastColumn(), col = {}, itens = [];
  if (cols) aba.getRange(t, 1, 1, cols).getValues()[0].forEach(function (c, i) { if (c !== '') col[c] = i; });
  ABAS[nome].forEach(function (c) {
    if (!(c in col)) throw new Error('Falta a coluna "' + c + '" na aba "' + nome + '". Devolva o título original.');
  });
  var n = aba.getLastRow() - t, tz = fuso_();
  if (n > 0) aba.getRange(t + 1, 1, n, cols).getValues().forEach(function (linha, i) {
    if (linha.every(function (v) { return v === ''; })) return;
    var o = { _linha: t + 1 + i };
    Object.keys(col).forEach(function (c) {
      var v = linha[col[c]];
      o[c] = Object.prototype.toString.call(v) === '[object Date]' ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v;
    });
    itens.push(o);
  });
  return { nome: nome, aba: aba, col: col, itens: itens };
}

function paraCelula_(coluna, v) {
  if (v == null) return '';
  if (DATAS.indexOf(coluna) >= 0 && /^\d{4}-\d\d-\d\d$/.test(v)) return Utilities.parseDate(v, fuso_(), 'yyyy-MM-dd');
  return typeof v === 'string' ? textoSeguro(v) : v;
}

function gravar_(L, linha, campos) {
  Object.keys(campos).forEach(function (c) { L.aba.getRange(linha, L.col[c] + 1).setValue(paraCelula_(c, campos[c])); });
}

/** Regrava só as colunas pedidas, sem tocar nas demais. */
function gravarColunas_(L, colunas) {
  if (!L.itens.length) return;
  var ini = L.itens[0]._linha, fim = L.itens[L.itens.length - 1]._linha;
  var porLinha = {};
  L.itens.forEach(function (x) { porLinha[x._linha] = x; });
  colunas.forEach(function (c) {
    var v = [];
    for (var l = ini; l <= fim; l++) v.push([porLinha[l] ? paraCelula_(c, porLinha[l][c]) : '']);
    L.aba.getRange(ini, L.col[c] + 1, v.length, 1).setValues(v);
  });
}

function anexar_(nome, objetos) {
  if (!objetos.length) return;
  var L = lerAba_(nome), cols = L.aba.getLastColumn(), ini = Math.max(L.aba.getLastRow(), linhaTitulo_(nome)) + 1;
  var falta = ini + objetos.length - 1 - L.aba.getMaxRows();
  if (falta > 0) L.aba.insertRowsAfter(L.aba.getMaxRows(), falta);
  L.aba.getRange(ini, 1, objetos.length, cols).setValues(objetos.map(function (o) {
    var linha = []; for (var i = 0; i < cols; i++) linha.push('');
    Object.keys(L.col).forEach(function (c) { linha[L.col[c]] = paraCelula_(c, o[c]); });
    return linha;
  }));
}

function config_() {
  var c = configPadrao();
  lerAba_('Config').itens.forEach(function (x) {
    if (!(x['Item'] in c) || x['Valor'] === '') return;
    if (typeof c[x['Item']] !== 'number') { c[x['Item']] = x['Valor']; return; }
    var n = Number(String(x['Valor']).replace(',', '.'));
    if (isNaN(n) || n < 0) throw new Error('Em Config, "' + x['Item'] + '" precisa ser um número.');
    c[x['Item']] = n;
  });
  return c;
}

// ---------- Preparação ----------

function prepararPlanilha() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(ABAS).forEach(function (nome) {
    var nova = !ss.getSheetByName(nome), aba = ss.getSheetByName(nome) || ss.insertSheet(nome), t = ABAS[nome];
    if (!nova && aba.getLastRow() > 0) { if (t.length) lerAba_(nome); return; }
    if (!t.length) return;
    if (aba.getMaxColumns() < t.length) aba.insertColumnsAfter(aba.getMaxColumns(), t.length - aba.getMaxColumns());
    var topo = linhaTitulo_(nome), linhas = aba.getMaxRows() - topo;
    aba.getRange(topo, 1, 1, t.length).setValues([t]).setFontWeight('bold').setBackground('#e8eaed');
    aba.setFrozenRows(topo);
    t.forEach(function (c, i) {
      var faixa = aba.getRange(topo + 1, i + 1, linhas, 1);
      if (DATAS.indexOf(c) >= 0) faixa.setNumberFormat('dd/MM/yyyy');
      else if (c === 'Custo (US$)') faixa.setNumberFormat('0.000');
      else if (NUMEROS.indexOf(c) < 0) faixa.setNumberFormat('@');
      var op = OPCOES[nome] && OPCOES[nome][c];
      if (op) faixa.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(op, true).setAllowInvalid(false).build());
      aba.setColumnWidth(i + 1, /^(Clube|Texto|Texto da mensagem|Trecho da reclamação|Observações|Detalhe|Quando usar|Explicação|Alerta|Item)$/.test(c) ? 240 : /^(#|Nota|Quadras|Limite)$/.test(c) ? 70 : 130);
    });
    colorir_(aba, nome, topo, linhas);
  });
  semear_();
  atualizarPainel();
  ss.toast('Planilha pronta. Próximo passo: preencha a aba Config e configure a chave Apify.');
}

function colorir_(aba, nome, topo, linhas) {
  if (nome === 'Clubes') {
    var c = 1;
    GRUPOS_CLUBES.forEach(function (g) {
      aba.getRange(1, c, 2, g[2].length).setBackground(g[1]);
      aba.getRange(1, c).setValue(g[0]).setFontWeight('bold');
      c += g[2].length;
    });
    aba.setFrozenColumns(3);
  }
  if (nome === 'Hoje') aba.hideColumns(ABAS['Hoje'].indexOf('Código do local') + 1);
  if (nome === 'Mensagens') aba.setColumnWidth(3, 700).getRange(2, 3, linhas, 1).setWrap(true);
  if (nome === 'Dados brutos') aba.protect().setDescription('Preenchido pela busca').setWarningOnly(true);
  var cores = { 'A': '#c6ead0', 'B': '#ffe9a8', 'C': '#e4e6e9', 'Novo': '#e4e6e9', 'Qualificado': '#cfe1fc', 'Contatado': '#ffe9a8', 'Respondeu': '#c6ead0', 'Demonstração': '#c6ead0', 'Cliente': '#9ad6ab', 'Perdido': '#fbd3cf', 'Recente': '#fbd3cf', 'Antiga': '#ffe9a8', 'Alta': '#c6ead0', 'Média': '#ffe9a8', 'Baixa': '#fbd3cf', 'Falhou': '#fbd3cf', 'Parcial': '#ffe9a8', 'Concluída': '#c6ead0' };
  var faixas = ['Prioridade', 'Status', 'Reclamação', 'Confiança', 'Situação'].filter(function (x) { return ABAS[nome].indexOf(x) >= 0; })
    .map(function (x) { return aba.getRange(topo + 1, ABAS[nome].indexOf(x) + 1, linhas, 1); });
  if (faixas.length) aba.setConditionalFormatRules(Object.keys(cores).map(function (k) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(k).setBackground(cores[k]).setRanges(faixas).build();
  }));
}

function semear_() {
  if (!lerAba_('Config').itens.length) anexar_('Config', CONFIG.map(function (x) { return { 'Item': x[0], 'Valor': x[1], 'Explicação': x[2] }; }));
  if (!lerAba_('Mensagens').itens.length) anexar_('Mensagens', MODELOS.map(function (x) { return { 'Modelo': x[0], 'Quando usar': x[1], 'Texto': x[2] }; }));
  // A primeira busca começa pequena, para conferir dados e custo.
  if (!lerAba_('Buscas').itens.length) anexar_('Buscas', ['beach tennis', 'arena de areia', 'clube de tênis', 'quadra de tênis'].map(function (t, i) {
    return { 'Ativa': i ? 'Não' : 'Sim', 'Termo': t, 'Limite': i ? 50 : 10 };
  }));
}

// ---------- Apify ----------

function configurarChave() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Chave Apify', 'Cole a chave (token) da sua conta. Ela não fica em nenhuma célula, mas quem pode editar esta planilha pode conseguir vê-la.', ui.ButtonSet.OK_CANCEL);
  var chave = r.getResponseText().trim();
  if (r.getSelectedButton() !== ui.Button.OK || !chave) return;
  try { apify_('get', '/users/me', null, chave); } catch (e) { ui.alert('A chave não foi salva. ' + e.message); return; }
  PropertiesService.getScriptProperties().setProperty('APIFY_TOKEN', chave);
  ui.alert('Conectado à Apify. Defina também um limite de gasto mensal na sua conta Apify.');
}

function apify_(metodo, caminho, corpo, chave) {
  chave = chave || PropertiesService.getScriptProperties().getProperty('APIFY_TOKEN');
  if (!chave) throw new Error('Configure a chave em Prospecção > Configurar chave Apify.');
  var op = { method: metodo, headers: { Authorization: 'Bearer ' + chave }, muteHttpExceptions: true };
  if (corpo) { op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
  var r = UrlFetchApp.fetch(API + caminho, op), codigo = r.getResponseCode(), dados = null;
  try { dados = JSON.parse(r.getContentText()); } catch (e) { /* tratado abaixo */ }
  if (codigo < 200 || codigo > 299 || dados === null) {
    throw new Error('Apify respondeu ' + codigo + ': ' + ((dados && dados.error && dados.error.message) || 'sem detalhes'));
  }
  return dados;
}

function execucao_(nova) {
  var p = PropertiesService.getScriptProperties();
  if (nova === undefined) return JSON.parse(p.getProperty('EXECUCAO') || 'null');
  if (nova === null) p.deleteProperty('EXECUCAO'); else p.setProperty('EXECUCAO', JSON.stringify(nova));
}

function gatilho_(ligar) {
  var g = ScriptApp.getProjectTriggers().filter(function (x) { return x.getHandlerFunction() === 'verificarBusca'; });
  if (ligar && !g.length) ScriptApp.newTrigger('verificarBusca').timeBased().everyMinutes(1).create();
  if (!ligar) g.forEach(function (x) { ScriptApp.deleteTrigger(x); });
}

function dolar_(v) { return 'US$ ' + v.toFixed(2).replace('.', ','); }

/** Executa com trava, para dois cliques não iniciarem duas buscas. */
function comTrava_(f) {
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(5000)) { SpreadsheetApp.getActive().toast('Outra operação está em andamento. Tente em um minuto.'); return; }
  try { return f(); } finally { trava.releaseLock(); }
}

function podeIniciar_() {
  if (!execucao_()) return true;
  gatilho_(true);
  SpreadsheetApp.getUi().alert('Já existe uma busca em andamento. Acompanhe na aba Buscas.');
  return false;
}

function confirmar_(titulo, texto) {
  var ui = SpreadsheetApp.getUi();
  return ui.alert(titulo, texto, ui.ButtonSet.YES_NO) === ui.Button.YES;
}

function buscarClubes() {
  comTrava_(function () {
    if (!podeIniciar_()) return;
    var ui = SpreadsheetApp.getUi(), L = lerAba_('Buscas'), cfg = config_();
    var ativas = L.itens.filter(function (b) { return b['Ativa'] === 'Sim' && b['Termo']; });
    if (!ativas.length) { ui.alert('Marque Ativa = Sim em pelo menos uma linha da aba Buscas.'); return; }
    var ruim = ativas.filter(function (b) { var n = Number(b['Limite']); return !b['Cidade'] || Math.floor(n) !== n || n < 1 || n > 500; })[0];
    if (ruim) { ui.alert('Na linha ' + ruim._linha + ' de Buscas, preencha a cidade e um limite de 1 a 500.'); return; }
    var locais = ativas.reduce(function (t, b) { return t + Number(b['Limite']); }, 0);
    var custo = locais * precoLocal_(cfg);
    if (!confirmar_('Buscar clubes', ativas.length + ' busca(s), até ' + locais + ' locais.\nCusto estimado: ' + dolar_(custo) + '.\n\nIniciar?')) return;
    L.itens.forEach(function (b) {
      if (ativas.indexOf(b) >= 0) gravar_(L, b._linha, { 'Situação': 'Na fila', 'Detalhe': '' });
      else if (b['Situação'] === 'Na fila') gravar_(L, b._linha, { 'Situação': 'Não iniciada' });
    });
    iniciarProxima_();
  });
}

function precoLocal_(cfg) { return cfg['Preço: local (US$)'] + cfg['Preço: contatos do site (US$)']; }

/** Teto enviado à Apify: custo previsto mais um centavo para a taxa de início, respeitando o mínimo dela. */
function iniciar_(coletor, entrada, custo) {
  var teto = Math.max(TETO_MINIMO, Math.ceil(custo * 100 - 1e-6) / 100 + 0.01).toFixed(2);
  return apify_('post', '/acts/' + coletor + '/runs?timeout=3600&maxTotalChargeUsd=' + teto, entrada).data;
}

function iniciarProxima_() {
  var L = lerAba_('Buscas'), b = L.itens.filter(function (x) { return x['Situação'] === 'Na fila'; })[0];
  if (!b) { gatilho_(false); return; }
  var cidade = String(b['Cidade']).trim(), limite = Number(b['Limite']);
  try {
    var r = iniciar_(COLETOR_LOCAIS, {
      searchStringsArray: [String(b['Termo'])], locationQuery: /bra[sz]il/i.test(cidade) ? cidade : cidade + ', Brasil',
      maxCrawledPlacesPerSearch: limite, language: 'pt-BR', scrapeContacts: true, skipClosedPlaces: false,
      maxReviews: 0, maxImages: 0, maximumLeadsEnrichmentRecords: 0
    }, limite * precoLocal_(config_()));
    execucao_({ tipo: 'locais', id: r.id, dataset: r.defaultDatasetId, cidade: cidade, erros: 0 });
    gravar_(L, b._linha, { 'Situação': 'Buscando', 'Código da execução': r.id, 'Última execução': hoje_(), 'Custo (US$)': (Number(b['Custo (US$)']) || 0) });
    gatilho_(true);
    SpreadsheetApp.getActive().toast('Busca iniciada. O resultado chega sozinho em alguns minutos.');
  } catch (e) {
    // Não tenta de novo: a execução pode ter começado na Apify mesmo com erro aqui.
    if (!execucao_()) gravar_(L, b._linha, { 'Situação': 'Falhou', 'Detalhe': e.message });
    pararFila_();
    avisarFalha_(e);
  }
}

function avisarFalha_(e) { SpreadsheetApp.getActive().toast('Não foi possível iniciar: ' + e.message + ' Antes de tentar de novo, confira as execuções na Apify.'); }

function pararFila_() {
  var L = lerAba_('Buscas');
  L.itens.forEach(function (b) { if (b['Situação'] === 'Na fila') gravar_(L, b._linha, { 'Situação': 'Não iniciada' }); });
  gatilho_(!!execucao_());
}

function buscarAvaliacoes() {
  comTrava_(function () {
    if (!podeIniciar_()) return;
    var cfg = config_(), fora = lerAba_('Não contatar').itens, por = Math.max(1, Math.round(cfg['Avaliações por clube']));
    var ids = lerAba_('Clubes').itens.filter(function (c) {
      return c['Válido'] === 'Sim' && !c['Avaliações lidas em'] && /^(ChIJ|GhIJ)/.test(c['Código do local']) && !bloqueado(c, fora);
    }).map(function (c) { return c['Código do local']; }).slice(0, MAX_AVALIACOES_CLUBES);
    if (!ids.length) { SpreadsheetApp.getUi().alert('Nenhum clube com Válido = Sim aguardando leitura de avaliações.'); return; }
    var custo = ids.length * por * cfg['Preço: avaliação (US$)'];
    if (!confirmar_('Buscar avaliações', ids.length + ' clube(s), até ' + por + ' avaliações de cada.\nCusto estimado: ' + dolar_(custo) + '.\n\nIniciar?')) return;
    var r;
    try {
      r = iniciar_(COLETOR_AVALIACOES, { placeIds: ids, maxReviews: por, reviewsSort: 'newest', language: 'pt-BR', reviewsOrigin: 'google', personalData: false }, custo);
    } catch (e) { avisarFalha_(e); return; }
    execucao_({ tipo: 'avaliacoes', id: r.id, dataset: r.defaultDatasetId, ids: ids, erros: 0 });
    anexar_('Buscas', [{ 'Ativa': 'Não', 'Detalhe': 'Avaliações de ' + ids.length + ' clube(s)', 'Situação': 'Buscando', 'Última execução': hoje_(), 'Código da execução': r.id }]);
    gatilho_(true);
    SpreadsheetApp.getActive().toast('Leitura de avaliações iniciada.');
  });
}

/** Chamada a cada minuto enquanto houver busca em andamento. */
function verificarBusca() {
  comTrava_(function () {
    var x = execucao_(), ok = false;
    if (!x) { gatilho_(false); return; }
    try {
      var r = apify_('get', '/actor-runs/' + x.id).data;
      if (['READY', 'RUNNING', 'TIMING-OUT', 'ABORTING'].indexOf(r.status) >= 0) return;
      ok = r.status === 'SUCCEEDED';
      var itens = baixar_(r.defaultDatasetId || x.dataset), cfg = config_();
      var novos = x.tipo === 'locais' ? importarLocais_(itens, x) : importarAvaliacoes_(itens, x, ok);
      // Sem valor informado pela Apify, registra a estimativa.
      var custo = Number(r.usageTotalUsd) || itens.length * (x.tipo === 'locais' ? precoLocal_(cfg) : cfg['Preço: avaliação (US$)']);
      encerrar_(x, ok ? 'Concluída' : itens.length ? 'Parcial' : 'Falhou', itens.length, novos, custo, ok ? '' : 'Apify: ' + r.status);
    } catch (e) {
      ok = false;
      x.erros = (x.erros || 0) + 1;
      if (x.erros < MAX_ERROS) { execucao_(x); return; }
      encerrar_(x, 'Falhou', '', '', 0, e.message + ' Os dados podem estar na sua conta Apify.');
    }
    if (ok) iniciarProxima_(); else pararFila_();
  });
}

function encerrar_(x, situacao, encontrados, novos, custo, detalhe) {
  var L = lerAba_('Buscas'), b = L.itens.filter(function (i) { return i['Código da execução'] === x.id; })[0];
  if (b) {
    var campos = { 'Situação': situacao, 'Encontrados': encontrados, 'Novos': novos, 'Custo (US$)': (Number(b['Custo (US$)']) || 0) + custo };
    if (detalhe) campos['Detalhe'] = detalhe;
    gravar_(L, b._linha, campos);
  }
  execucao_(null);
}

function baixar_(dataset) {
  var todos = [], pagina;
  do {
    pagina = apify_('get', '/datasets/' + dataset + '/items?clean=true&format=json&limit=1000&offset=' + todos.length);
    todos = todos.concat(pagina);
  } while (pagina.length === 1000);
  return todos;
}

function importarLocais_(itens, x) {
  var cfg = config_(), hoje = hoje_(), fora = lerAba_('Não contatar').itens, L = lerAba_('Clubes'), porId = {}, novos = [];
  L.itens.forEach(function (c) { porId[c['Código do local']] = c; });
  itens.forEach(function (i) {
    if (!i.placeId || !i.title) return;
    var c = localParaClube(i, x.cidade, cfg, hoje), fechado = i.permanentlyClosed || i.temporarilyClosed, atual = porId[i.placeId];
    if (atual) {
      if (fechado) c['Alerta'] = (c['Alerta'] ? c['Alerta'] + '; ' : '') + 'Fechado no Google';
      // Um campo que veio vazio não apaga o valor já conhecido.
      COLUNAS_LOCAL.forEach(function (k) { if (c[k] !== '' || k === 'Alerta') atual[k] = c[k]; });
    } else if (!fechado && !bloqueado(c, fora)) {
      c['Status'] = 'Novo'; c['Próxima ação'] = 'Confirmar dados';
      porId[i.placeId] = c; novos.push(c);
    }
  });
  avisarRepetidos(L.itens.concat(novos));
  gravarColunas_(L, COLUNAS_LOCAL);
  anexar_('Clubes', novos);
  notas_(cfg, hoje);
  anexar_('Dados brutos', itens.map(function (i) {
    var c = localParaClube(i, x.cidade, cfg, hoje);
    c['Termo'] = textoSeguro(i.searchString); c['Código da execução'] = x.id;
    c['Fechado'] = i.permanentlyClosed ? 'Definitivo' : i.temporarilyClosed ? 'Temporário' : 'Não';
    return c;
  }));
  return novos.length;
}

function importarAvaliacoes_(itens, x, completa) {
  var L = lerAba_('Clubes'), hoje = hoje_(), por = {}, achadas = 0;
  itens.forEach(function (a) { var k = a.inputPlaceId || a.placeId; (por[k] = por[k] || []).push(a); });
  L.itens.forEach(function (c) {
    var id = c['Código do local'];
    // Em execução parcial, quem não voltou continua pendente.
    if (x.ids.indexOf(id) < 0 || (!completa && !por[id])) return;
    var r = acharReclamacao(por[id] || []);
    c['Avaliações lidas em'] = hoje;
    if (r) { c['Trecho da reclamação'] = r.trecho; c['Data da reclamação'] = r.data; achadas++; }
  });
  gravarColunas_(L, ['Avaliações lidas em', 'Trecho da reclamação', 'Data da reclamação']);
  notas_(config_(), hoje);
  return achadas;
}

// ---------- Notas, Hoje e edição ----------

function aplicarNota_(c, cfg, hoje) {
  var r = pontuar(c, cfg, hoje);
  c['Prioridade'] = r.prioridade; c['Nota'] = r.nota; c['A confirmar'] = r.confirmar; c['Abordagem'] = r.abordagem;
  c['Reclamação'] = situacaoReclamacao(c, hoje);
}

function notas_(cfg, hoje) {
  var L = lerAba_('Clubes');
  L.itens.forEach(function (c) { aplicarNota_(c, cfg, hoje); });
  gravarColunas_(L, COLUNAS_NOTA);
  return L;
}

function recalcularNotas() {
  comTrava_(function () {
    var L = notas_(config_(), hoje_()), n = L.aba.getLastRow() - 2;
    if (n > 0) L.aba.getRange(3, 1, n, L.aba.getLastColumn()).sort({ column: L.col['Nota'] + 1, ascending: false });
    SpreadsheetApp.flush();
    atualizarPainel();
    SpreadsheetApp.getActive().toast('Notas e painel atualizados.');
  });
}

function montarHoje() {
  comTrava_(function () {
    var cfg = config_(), hoje = hoje_(), H = lerAba_('Hoje'), textos = {};
    if (!cfg['Seu nome'] || !cfg['Nome do produto']) { SpreadsheetApp.getUi().alert('Preencha Seu nome e Nome do produto na aba Config.'); return; }
    lerAba_('Mensagens').itens.forEach(function (m) { textos[m['Modelo']] = m['Texto']; });
    var lista = listaDeHoje(notas_(cfg, hoje).itens, lerAba_('Não contatar').itens, hoje, cfg['Contatos por dia']);
    var usadas = H.aba.getLastRow() - 2;
    if (usadas > 0) H.aba.getRange(3, 1, usadas, H.aba.getLastColumn()).clearContent();
    var links = [], atrasados = 0;
    anexar_('Hoje', lista.map(function (c, i) {
      var modelo = escolherModelo(c), texto = modelo ? montarTexto(textos[modelo], c, cfg) : '', cel = celularDe(c), d = c['Data da próxima ação'];
      if (d && d < hoje) atrasados++;
      var wa = linkWhatsApp(cel, texto), abrir = wa ? 'Abrir WhatsApp' : c['Telefone'] ? 'Ligar ' + c['Telefone'] : c['Instagram'] ? 'Abrir Instagram' : 'Sem contato';
      links.push([abrir, wa || (c['Telefone'] ? '' : c['Instagram'])]);
      return {
        '#': i + 1, 'Quando': d && d < hoje ? 'Atrasado ' + d.slice(8) + '/' + d.slice(5, 7) : 'Hoje', 'Prioridade': c['Prioridade'], 'Nota': c['Nota'], 'Clube': c['Clube'],
        'Falar com': decisorConfirmado(c) ? c['Decisor'] + (c['Cargo'] ? ' (' + c['Cargo'] + ')' : '') : 'Perguntar o responsável',
        'O que fazer': c['Status'] === 'Qualificado' ? 'Primeira mensagem' : c['Próxima ação'], 'Mensagem': modelo || 'Conversa em andamento',
        'Abrir': abrir, 'Texto da mensagem': texto, 'Código do local': c['Código do local']
      };
    }));
    links.forEach(function (l, i) {
      if (l[1]) H.aba.getRange(3 + i, H.col['Abrir'] + 1).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(l[0]).setLinkUrl(l[1]).build());
    });
    H.aba.getRange(1, 1).setValue('Hoje, ' + hoje.slice(8) + '/' + hoje.slice(5, 7) + ': ' + lista.length + ' contato(s), ' + atrasados + ' atrasado(s)').setFontWeight('bold');
    atualizarPainel();
    SpreadsheetApp.getActive().setActiveSheet(H.aba);
  });
}

/** Acionada pelo Google a cada edição, inclusive no celular. */
function onEdit(e) {
  if (!e || !e.range || e.value === undefined || e.range.getNumRows() > 1 || e.range.getNumColumns() > 1) return;
  var nome = e.range.getSheet().getName(), linha = e.range.getRow();
  if ((nome !== 'Hoje' && nome !== 'Clubes') || linha < 3) return;
  var A = lerAba_(nome), item = A.itens.filter(function (x) { return x._linha === linha; })[0];
  var coluna = Object.keys(A.col).filter(function (c) { return A.col[c] === e.range.getColumn() - 1; })[0];
  if (!item) return;

  if (nome === 'Hoje') {
    if (coluna !== 'Resultado') return;
    if (e.oldValue) {
      e.range.setValue(e.oldValue);
      SpreadsheetApp.getActive().toast('Resultado já registrado. Para corrigir, ajuste o clube na aba Clubes.');
      return;
    }
    var L = lerAba_('Clubes'), c = L.itens.filter(function (x) { return x['Código do local'] === item['Código do local']; })[0];
    if (c) registrar_(L, c, e.value, item['Mensagem']);
    return;
  }

  if (coluna === 'Status') {
    // O status já foi trocado na célula; as regras precisam do anterior.
    var resultado = { 'Contatado': 'Mensagem enviada', 'Respondeu': 'Respondeu', 'Demonstração': 'Demonstração marcada' }[e.value];
    item['Status'] = e.oldValue || '';
    if (resultado === 'Mensagem enviada' && EM_CONVERSA.indexOf(item['Status']) >= 0) resultado = '';
    if (resultado) { registrar_(A, item, resultado, escolherModelo(item)); return; }
    if (e.value === 'Cliente' || e.value === 'Perdido') gravar_(A, linha, { 'Próxima ação': '', 'Data da próxima ação': '' });
    if (e.value === 'Qualificado') gravar_(A, linha, { 'Próxima ação': 'Primeira mensagem' });
    return;
  }
  if (COLUNAS_NOTA.indexOf(coluna) >= 0) return;
  aplicarNota_(item, config_(), hoje_());
  var notas = {};
  COLUNAS_NOTA.forEach(function (k) { notas[k] = item[k]; });
  gravar_(A, linha, notas);
}

function registrar_(L, c, resultado, modelo) {
  gravar_(L, c._linha, aplicarResultado(c, resultado, hoje_(), modelo));
  if (resultado === 'Pediu para não contatar') {
    anexar_('Não contatar', [{ 'Data': hoje_(), 'Clube': c['Clube'], 'Telefone': celularDe(c) || c['Telefone'], 'Site': c['Site'], 'Código do local': c['Código do local'], 'Motivo': 'Pediu para sair' }]);
  }
}

function limparDecisores() {
  comTrava_(function () {
    var L = lerAba_('Clubes'), limite = somarDias(hoje_(), -180);
    var antigos = L.itens.filter(function (c) { return c['Decisor'] && !c['Respondeu em'] && c['Último contato'] && c['Último contato'] <= limite; });
    if (!antigos.length) { SpreadsheetApp.getUi().alert('Nenhum decisor sem resposta há mais de 6 meses.'); return; }
    if (!confirmar_('Apagar decisores', 'Apagar nome, cargo, fonte e WhatsApp confirmado de ' + antigos.length + ' clube(s)? O clube continua na lista.')) return;
    antigos.forEach(function (c) { gravar_(L, c._linha, { 'Decisor': '', 'Cargo': '', 'Fonte do decisor': '', 'Confiança': '', 'WhatsApp confirmado': '' }); });
  });
}

// ---------- Painel ----------

function atualizarPainel() {
  var custo = lerAba_('Buscas').itens.reduce(function (t, b) { return t + (Number(b['Custo (US$)']) || 0); }, 0);
  var r = resumo(lerAba_('Clubes').itens, custo), aba = aba_('Painel');
  function pct(a, b) { return b ? Math.round(a / b * 100) + '%' : 'sem dados'; }
  function meta(a, b, m) { return !b ? '' : a / b >= m ? 'Meta atingida' : 'Abaixo da meta'; }
  function barra(n) { var t = r.validos ? Math.round(n / r.validos * 30) : 0; return new Array((n ? Math.max(1, t) : 0) + 1).join('█'); }
  var l = [
    ['Painel do teste', '', '', '', ''], ['', '', '', '', ''],
    ['Medida', 'Resultado', 'Conta', 'Meta', 'Situação'],
    ['Contato válido', pct(r.contatoValido, r.validos), r.contatoValido + ' de ' + r.validos + ' clubes', '70%', meta(r.contatoValido, r.validos, 0.7)],
    ['Decisor identificado', pct(r.decisores, r.melhores), r.decisores + ' dos ' + r.melhores + ' melhores', '40%', meta(r.decisores, r.melhores, 0.4)],
    ['Resposta', pct(r.responderam, r.contatados), r.responderam + ' de ' + r.contatados + ' contatados', '10%', meta(r.responderam, r.contatados, 0.1)],
    ['Demonstrações', String(r.demonstracoes), '', '2', r.demonstracoes >= 2 ? 'Meta atingida' : 'Abaixo da meta'],
    ['', '', '', '', ''], ['Funil', 'Clubes', '', '', '']
  ];
  [['Clubes válidos', r.validos], ['Contatados', r.contatados], ['Responderam', r.responderam], ['Demonstração', r.demonstracoes], ['Clientes', r.clientes]]
    .forEach(function (f) { l.push([f[0], String(f[1]), barra(f[1]), '', '']); });
  [['Por mensagem', r.porMensagem], ['Por cidade', r.porCidade]].forEach(function (g) {
    l.push(['', '', '', '', ''], [g[0], 'Clubes', 'Contatados', 'Responderam', 'Taxa de resposta']);
    g[1].forEach(function (x) { l.push([x.nome, String(x.clubes), String(x.contatados), String(x.responderam), pct(x.responderam, x.contatados)]); });
  });
  l.push(['', '', '', '', ''], ['Custo na Apify', '', '', '', ''], ['Total', dolar_(r.custo), '', '', ''],
    ['Por contato válido', r.custoPorContato === null ? 'sem dados' : dolar_(r.custoPorContato), '', '', '']);
  if (aba.getLastRow() > 0) aba.getRange(1, 1, aba.getLastRow(), 5).clearContent().setFontWeight('normal').setBackground(null);
  aba.getRange(1, 1, l.length, 5).setNumberFormat('@').setValues(l);
  l.forEach(function (x, i) {
    if (/^(Painel do teste|Medida|Funil|Por mensagem|Por cidade|Custo na Apify)$/.test(x[0])) aba.getRange(i + 1, 1, 1, 5).setFontWeight('bold').setBackground('#e8eaed');
  });
  aba.setColumnWidth(1, 190); aba.setColumnWidth(3, 260);
}
