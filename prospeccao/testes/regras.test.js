const test = require('node:test'), assert = require('node:assert/strict');
const { criar, json } = require('./simulador');
const { s } = criar();
const cfg = s.configPadrao(); cfg['Seu nome'] = 'Ana'; cfg['Nome do produto'] = 'QuadraFácil';
const H = '2027-01-14';
const base = { Clube: 'Arena Sol', 'Válido': 'Sim', Status: 'Qualificado', 'Avaliações': 236, Quadras: 8, 'Como reserva': 'WhatsApp', 'Sistema atual': 'Nenhum', 'Fontes de receita': 3, 'Celular provável': '(11) 90000-0011', 'E-mail': 'a@b.com', Instagram: 'x', Decisor: 'Marina', 'Confiança': 'Alta', 'Data da reclamação': '2027-01-02' };

test('telefone: celular, fixo, DDI e estrangeiro', () => {
  assert.deepEqual(json(s.telefone('+55 11 90000-0011')), { digitos: '11900000011', celular: true, texto: '(11) 90000-0011' });
  assert.equal(s.telefone('(11) 3000-0014').celular, false);
  assert.equal(s.telefone('011 90000-0011').digitos, '11900000011');
  assert.equal(s.telefone('(55) 99999-1234').digitos, '55999991234', 'DDD 55 não é DDI');
  assert.equal(s.telefone('+1 407 896 9355'), null);
  assert.equal(s.telefone(null), null);
});
test('texto coletado não vira fórmula', () => {
  assert.equal(s.textoSeguro('=IMPORTXML("x")'), 'IMPORTXML("x")');
  assert.equal(s.textoSeguro(' +-@=1'), '1');
  assert.equal(s.textoSeguro(null), '');
});
test('nota: exemplos calculados à mão', () => {
  assert.deepEqual([s.pontuar(base, cfg, H).nota, s.pontuar(base, cfg, H).prioridade], [88, 'A']);
  const concorrente = { ...base, 'Avaliações': 205, Quadras: 7, 'Como reserva': 'Sistema', 'Sistema atual': 'Sistema X', 'Data da reclamação': '' };
  const r = s.pontuar(concorrente, cfg, H); assert.deepEqual([r.nota, r.prioridade, r.abordagem], [50, 'B', 'Troca de sistema']);
  assert.equal(s.pontuar({ ...base, 'Nova ou em expansão': 'Sim' }, cfg, H).nota, 100);
});
test('nota: vazio vale zero e fica a confirmar; confiança baixa não pontua', () => {
  const r = s.pontuar({}, cfg, H); assert.equal(r.nota, 0); assert.equal(r.prioridade, 'C');
  assert.match(r.confirmar, /reserva.*sistema.*quadras.*decisor/);
  assert.equal(s.pontuar({ ...base, 'Confiança': 'Baixa' }, cfg, H).nota, 83);
});
test('reclamação: antiga vale menos e negada não vale', () => {
  assert.equal(s.pontuar({ ...base, 'Data da reclamação': '2026-08-01' }, cfg, H).nota, 80);
  assert.equal(s.pontuar({ ...base, 'Reclamação confirmada': 'Não' }, cfg, H).nota, 75);
});
test('avaliações: só nota baixa com assunto certo, a mais recente', () => {
  const r = s.acharReclamacao([
    { stars: 5, text: 'Reserva fácil', publishedAtDate: '2027-01-10T00:00:00Z' },
    { stars: 1, text: 'Areia suja', publishedAtDate: '2027-01-09T00:00:00Z' },
    { stars: 2, text: 'Difícil marcar horário', publishedAtDate: '2026-12-01T00:00:00Z' },
    { stars: 1, text: 'COBRANÇA errada', publishedAtDate: '2027-01-02T00:00:00Z' }, { stars: 1, text: null }]);
  assert.deepEqual(json(r), { trecho: 'COBRANÇA errada', data: '2027-01-02' });
  assert.equal(s.acharReclamacao([]), null);
});
test('sequência de contato: dias 1, 4, 10 e pausa de 90', () => {
  let c = { ...base };
  const passo = (dia) => Object.assign(c, s.aplicarResultado(c, 'Mensagem enviada', dia, 'Reserva', cfg));
  passo('2027-01-14'); assert.deepEqual([c.Status, c['Próxima ação'], c['Data da próxima ação'], c['Modelo usado']], ['Contatado', 'Retorno do dia 4', '2027-01-17', 'Reserva']);
  passo('2027-01-17'); assert.deepEqual([c['Próxima ação'], c['Data da próxima ação']], ['Última mensagem', '2027-01-23']);
  passo('2027-01-23'); assert.deepEqual([c['Próxima ação'], c['Data da próxima ação'], c['Primeiro contato']], ['Reavaliar', '2027-04-23', '2027-01-14']);
  Object.assign(c, s.aplicarResultado(c, 'Respondeu', '2027-01-24', '', cfg));
  assert.deepEqual([c.Status, c['Próxima ação'], c['Respondeu em']], ['Respondeu', 'Marcar demonstração', '2027-01-24']);
});
test('mensagem enviada durante conversa não volta o funil', () => {
  assert.equal(s.aplicarResultado({ ...base, Status: 'Demonstração' }, 'Mensagem enviada', H, '', cfg).Status, undefined);
});
test('mensagem: escolhe o modelo e só cita reclamação confirmada', () => {
  assert.equal(s.escolherModelo(base), 'Reserva manual');
  assert.equal(s.escolherModelo({ ...base, 'Reclamação confirmada': 'Sim' }), 'Reclamação');
  assert.equal(s.escolherModelo({ ...base, 'Sistema atual': 'Sistema X' }), 'Já usa sistema');
  assert.equal(s.escolherModelo({ Status: 'Qualificado' }), 'Primeiro contato');
  assert.equal(s.escolherModelo({ ...base, Status: 'Contatado', 'Contatos feitos': 2 }), 'Dia 10');
  assert.equal(s.escolherModelo({ ...base, Status: 'Respondeu' }), '');
});
test('mensagem: todos os modelos preenchidos, sem marcador sobrando', () => {
  for (const [, , t] of s.MODELOS) assert.doesNotMatch(s.montarTexto(t, { ...base, 'Sistema atual': 'Sistema X' }, cfg), /[{}]/);
  assert.match(s.montarTexto(s.MODELOS[0][2], { ...base, 'Como reserva': 'Telefone' }, cfg), /feitas por telefone/);
  assert.match(s.linkWhatsApp('(11) 90000-0011', 'Olá & "oi"'), /^https:\/\/wa\.me\/5511900000011\?text=Ol%C3%A1%20%26%20%22oi%22$/);
});
test('lista de hoje: atrasados primeiro, depois nota, respeitando limite e exclusões', () => {
  const l = [
    { ...base, 'Código do local': 'a', Nota: 60 }, { ...base, 'Código do local': 'b', Nota: 90 },
    { ...base, 'Código do local': 'c', Nota: 10, Status: 'Contatado', 'Data da próxima ação': '2027-01-12' },
    { ...base, 'Código do local': 'd', Nota: 99, Status: 'Contatado', 'Data da próxima ação': '2027-01-20' },
    { ...base, 'Código do local': 'e', Nota: 99 }, { ...base, 'Código do local': 'f', Nota: 99, 'Válido': '' },
    { ...base, 'Código do local': 'g', Nota: 99, 'Contato funciona': 'Não' }, { ...base, 'Código do local': 'h', Nota: 99, Status: 'Perdido' }];
  const ids = (n) => json(s.listaDeHoje(l, [{ 'Código do local': 'e' }], H, n).map((c) => c['Código do local']));
  assert.deepEqual(ids(10), ['c', 'b', 'a']); assert.deepEqual(ids(2), ['c', 'b']);
  assert.equal(s.listaDeHoje([...l, { ...base, 'Código do local': 'z', Status: 'Contatado', 'Último contato': H, 'Data da próxima ação': '2027-01-17' }], [], H, 1).length, 0, 'conta os já feitos hoje');
});
test('bloqueio por telefone e site, mas não por rede social compartilhada', () => {
  const n = [{ Telefone: '(11) 90000-0011', Site: 'https://www.clube.com.br/a' }, { Site: 'https://instagram.com/outro' }];
  assert.equal(s.bloqueado({ Telefone: '11 90000-0011' }, n), true);
  assert.equal(s.bloqueado({ Site: 'http://clube.com.br' }, n), true);
  assert.equal(s.bloqueado({ Site: 'https://instagram.com/arena' }, n), false);
});
test('painel: contas e divisão por zero', () => {
  const p = s.resumo([{ ...base, 'Primeiro contato': H, 'Modelo usado': 'Reclamação', 'Respondeu em': H, 'Contato funciona': 'Sim', Status: 'Perdido' }, { ...base, 'Confiança': '' }, { Clube: 'x' }], 1.5);
  assert.deepEqual([p.validos, p.contatoValido, p.decisores, p.contatados, p.responderam, p.custoPorContato], [2, 1, 1, 1, 1, 1.5]);
  assert.equal(s.resumo([], 0).custoPorContato, null);
});
