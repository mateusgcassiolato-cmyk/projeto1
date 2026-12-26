const test = require('node:test'), assert = require('node:assert/strict');
const { criar, json } = require('./simulador');
const id = (n) => 'ChIJ' + String(n).padStart(23, '0');
const local = (n, x = {}) => ({ placeId: id(n), title: 'Arena ' + n, phoneUnformatted: '+551190000001' + n, reviewsCount: 100, city: 'Teste', url: 'https://maps/' + n, categoryName: 'Quadra', searchString: 'beach tennis', ...x });

function pronto(op) {
  const t = criar(op); t.s.prepararPlanilha();
  t.itens = [local(1), local(2)]; t.status = 'SUCCEEDED';
  t.amb.responder = ({ url, op }) => {
    if (op.method === 'post') return { codigo: 201, corpo: { data: { id: 'run' + t.pedidos.length, defaultDatasetId: 'ds' } } };
    if (url.includes('/actor-runs/')) return { codigo: 200, corpo: { data: { status: t.status, usageTotalUsd: 0.06, defaultDatasetId: 'ds' } } };
    if (url.includes('/datasets/')) return { codigo: 200, corpo: t.itens };
    return { codigo: 200, corpo: { data: {} } };
  };
  t.props.APIFY_TOKEN = 'segredo';
  t.set = (aba, linha, col, v) => t.s.gravar_(t.s.lerAba_(aba), linha, { [col]: v });
  t.ler = (aba) => t.s.lerAba_(aba).itens;
  t.set('Buscas', 2, 'Cidade', 'Campinas');
  t.posts = () => t.pedidos.filter((p) => p.op.method === 'post');
  t.editar = (aba, linha, col, v, antigo) => { t.set(aba, linha, col, v); const L = t.s.lerAba_(aba); t.s.onEdit({ range: t.aba(aba).getRange(linha, L.col[col] + 1), value: v, oldValue: antigo }); };
  return t;
}

test('preparar duas vezes não apaga nada', () => {
  const t = pronto(); const n = t.abas.length; t.s.prepararPlanilha();
  assert.equal(n, 8); assert.equal(t.abas.length, 8); assert.equal(t.ler('Buscas')[0].Cidade, 'Campinas');
});
test('busca: confirma, limita custo e protege a chave', () => {
  const t = pronto(); t.s.buscarClubes(); const [p] = t.posts();
  assert.match(t.avisos.at(-2) + t.avisos.at(-1), /US\$ 0,06/);
  assert.match(p.url, /maxTotalChargeUsd=0\.50/, 'mínimo aceito pela Apify'); assert.doesNotMatch(p.url, /segredo/);
  assert.equal(p.op.headers.Authorization, 'Bearer segredo');
  assert.equal(p.corpo.maxCrawledPlacesPerSearch, 10); assert.equal(p.corpo.locationQuery, 'Campinas, Brasil');
  assert.equal(p.corpo.scrapeContacts, true); assert.equal(p.corpo.maximumLeadsEnrichmentRecords, 0);
});
test('acima do mínimo, o teto acompanha o custo', () => {
  const t = pronto(); t.set('Buscas', 2, 'Limite', 200); t.s.buscarClubes(); assert.match(t.posts()[0].url, /maxTotalChargeUsd=1\.21/);
});
test('recusar a confirmação não gasta', () => { const t = pronto({ ok: false }); t.s.buscarClubes(); assert.equal(t.posts().length, 0); });
test('segundo clique não inicia outra busca', () => { const t = pronto(); t.s.buscarClubes(); t.s.buscarClubes(); assert.equal(t.posts().length, 1); });
test('importa, repete sem duplicar e preserva anotações mesmo com coluna movida', () => {
  const t = pronto(); t.s.buscarClubes(); t.s.verificarBusca();
  assert.equal(t.ler('Clubes').length, 2); assert.equal(t.ler('Buscas')[0]['Situação'], 'Concluída'); assert.equal(t.gatilhos.length, 0);
  const L = t.s.lerAba_('Clubes'), a = L.col['Observações'], b = L.col['Quadras'];
  for (const r of t.aba('Clubes').d) if (r) [r[a], r[b]] = [r[b], r[a]];
  t.set('Clubes', 3, 'Observações', 'ligar à tarde'); t.set('Clubes', 3, 'Status', 'Respondeu');
  t.itens = [local(1, { reviewsCount: 150 }), local(2), local(3)];
  t.s.buscarClubes(); t.s.verificarBusca();
  const c = t.ler('Clubes'); assert.equal(c.length, 3);
  assert.deepEqual([c[0]['Observações'], c[0].Status, c[0]['Avaliações']], ['ligar à tarde', 'Respondeu', 150]);
});
test('importação: fechado, bloqueado e fórmula', () => {
  const t = pronto(); t.s.anexar_('Não contatar', [{ 'Código do local': id(2) }]);
  t.itens = [local(1, { title: '=HYPERLINK("x")' }), local(2), local(4, { permanentlyClosed: true })];
  t.s.buscarClubes(); t.s.verificarBusca(); const c = t.ler('Clubes');
  assert.equal(c.length, 1); assert.equal(c[0].Clube, 'HYPERLINK("x")');
});
test('aviso quando o telefone se repete', () => {
  const t = pronto(); t.itens = [local(1), local(2, { phoneUnformatted: '+5511900000011' })];
  t.s.buscarClubes(); t.s.verificarBusca(); assert.match(t.ler('Clubes')[1].Alerta, /Telefone igual/);
});
test('fila: uma por vez; falha importa o parcial e para', () => {
  const t = pronto(); t.set('Buscas', 3, 'Ativa', 'Sim'); t.set('Buscas', 3, 'Cidade', 'Campinas');
  t.s.buscarClubes(); assert.equal(t.posts().length, 1); t.s.verificarBusca(); assert.equal(t.posts().length, 2);
  const u = pronto(); u.set('Buscas', 3, 'Ativa', 'Sim'); u.set('Buscas', 3, 'Cidade', 'Campinas'); u.status = 'TIMED-OUT';
  u.s.buscarClubes(); u.s.verificarBusca();
  assert.deepEqual(json(u.ler('Buscas').slice(0, 2).map((b) => b['Situação'])), ['Parcial', 'Não iniciada']);
  assert.equal(u.posts().length, 1); assert.equal(u.ler('Clubes').length, 2); assert.equal(u.gatilhos.length, 0);
});
test('busca em andamento espera; erro ao iniciar não repete', () => {
  const t = pronto(); t.status = 'RUNNING'; t.s.buscarClubes(); t.s.verificarBusca(); assert.equal(t.gatilhos.length, 1); assert.equal(t.ler('Clubes').length, 0);
  const u = pronto(); u.amb.responder = () => ({ codigo: 402, corpo: { error: { message: 'Sem crédito' } } });
  u.s.buscarClubes(); assert.equal(u.posts().length, 1); assert.equal(u.gatilhos.length, 0);
  assert.equal(u.ler('Buscas')[0]['Situação'], 'Falhou'); assert.match(u.ler('Buscas')[0].Detalhe, /Sem crédito/);
});
test('avaliações: só válidos, sem dados pessoais', () => {
  const t = pronto(); t.s.buscarClubes(); t.s.verificarBusca(); t.set('Clubes', 3, 'Válido', 'Sim');
  t.itens = [{ placeId: id(1), stars: 1, text: 'Ninguém responde para reservar', publishedAtDate: '2027-01-05T10:00:00Z', name: 'Fulano' }];
  t.s.buscarAvaliacoes(); const p = t.posts().at(-1).corpo;
  assert.deepEqual([[...p.placeIds], p.maxReviews, p.personalData], [[id(1)], 10, false]);
  t.s.verificarBusca(); const c = t.ler('Clubes').find((x) => x['Código do local'] === id(1));
  assert.equal(c['Reclamação'], 'Recente'); assert.match(c['Trecho da reclamação'], /reservar/);
  assert.doesNotMatch(JSON.stringify(t.abas.map((a) => a.d)), /Fulano/);
});
test('Hoje: exige configuração, abre WhatsApp e registra uma vez', () => {
  const t = pronto(); t.s.buscarClubes(); t.s.verificarBusca(); t.set('Clubes', 3, 'Válido', 'Sim'); t.set('Clubes', 3, 'Status', 'Qualificado');
  t.s.montarHoje(); assert.match(t.avisos.at(-1), /Config/); assert.equal(t.ler('Hoje').length, 0);
  t.s.lerAba_('Config').itens.forEach((c) => { if (['Seu nome', 'Nome do produto'].includes(c.Item)) t.set('Config', c._linha, 'Valor', 'Ana'); });
  t.s.montarHoje(); assert.equal(t.ler('Hoje').length, 1); assert.match(Object.values(t.aba('Hoje').links)[0], /wa\.me\/55119/);
  t.editar('Hoje', 3, 'Resultado', 'Mensagem enviada'); t.editar('Hoje', 3, 'Resultado', 'Respondeu', 'Mensagem enviada');
  const c = t.ler('Clubes').find((x) => x['Código do local'] === id(1));
  assert.deepEqual([c.Status, c['Contatos feitos'], c['Data da próxima ação'], c['Último contato']], ['Contatado', 1, '2027-01-17', '2027-01-14']);
  assert.equal(t.ler('Hoje')[0].Resultado, 'Mensagem enviada');
});
test('pedido de saída tira o clube de Hoje e das próximas buscas', () => {
  const t = pronto(); t.s.buscarClubes(); t.s.verificarBusca(); t.set('Clubes', 3, 'Válido', 'Sim');
  t.s.lerAba_('Config').itens.forEach((c) => { if (['Seu nome', 'Nome do produto'].includes(c.Item)) t.set('Config', c._linha, 'Valor', 'Ana'); });
  t.editar('Clubes', 3, 'Status', 'Qualificado'); t.s.montarHoje(); t.editar('Hoje', 3, 'Resultado', 'Pediu para não contatar');
  assert.equal(t.ler('Não contatar').length, 1); t.set('Clubes', 3, 'Status', 'Qualificado'); t.s.montarHoje(); assert.equal(t.ler('Hoje').length, 0);
});
test('limpeza apaga decisor sem resposta há 6 meses', () => {
  const t = pronto(); t.s.buscarClubes(); t.s.verificarBusca();
  t.set('Clubes', 3, 'Decisor', 'Paulo'); t.set('Clubes', 3, 'Último contato', '2026-06-01'); t.set('Clubes', 4, 'Decisor', 'Lia'); t.set('Clubes', 4, 'Último contato', '2027-01-01');
  t.s.limparDecisores(); assert.deepEqual(json(t.ler('Clubes').map((c) => c.Decisor)), ['', 'Lia']);
});
test('erro de rede ao verificar: tenta de novo e importa uma vez só', () => {
  const t = pronto(); t.s.buscarClubes(); const bom = t.amb.responder;
  t.amb.responder = () => ({ codigo: 502, corpo: {} }); t.s.verificarBusca(); assert.equal(t.gatilhos.length, 1);
  t.amb.responder = bom; t.s.verificarBusca(); t.s.verificarBusca();
  assert.equal(t.ler('Dados brutos').length, 2); assert.equal(t.ler('Buscas')[0]['Custo (US$)'], 0.06); assert.equal(t.posts().length, 1);
});
test('mudar o status em Clubes agenda o retorno e recalcula a nota ao preencher', () => {
  const t = pronto(); t.s.buscarClubes(); t.s.verificarBusca();
  t.editar('Clubes', 3, 'Status', 'Contatado', 'Qualificado'); t.editar('Clubes', 3, 'Como reserva', 'WhatsApp');
  const c = t.ler('Clubes')[0]; assert.deepEqual([c['Contatos feitos'], c['Data da próxima ação'], c.Nota], [1, '2027-01-17', 33]);
});
