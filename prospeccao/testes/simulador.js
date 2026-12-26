// Simula o mínimo do Google Sheets e da Apify para testar o Codigo.gs no Node.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const encadeavel = () => { const p = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : () => p), apply: () => p }); return p; };

class Faixa {
  constructor(aba, l, c, nl = 1, nc = 1) {
    if (l < 1 || c < 1 || nl < 1 || nc < 1 || l + nl - 1 > aba.maxL || c + nc - 1 > aba.maxC) throw new Error(`Faixa fora da aba ${aba.nome}: ${l},${c},${nl},${nc}`);
    Object.assign(this, { aba, l, c, nl, nc });
    return new Proxy(this, { get: (t, k, r) => (k in t ? Reflect.get(t, k, r) : typeof k === 'string' ? () => r : undefined) });
  }
  getSheet() { return this.aba; }
  getRow() { return this.l; }
  getColumn() { return this.c; }
  getNumRows() { return this.nl; }
  getNumColumns() { return this.nc; }
  getValues() { return Array.from({ length: this.nl }, (_, i) => Array.from({ length: this.nc }, (_, j) => this.aba.d[this.l - 1 + i]?.[this.c - 1 + j] ?? '')); }
  getValue() { return this.getValues()[0][0]; }
  setValues(v) {
    if (v.length !== this.nl || v.some((x) => x.length !== this.nc)) throw new Error('Dimensões erradas em setValues');
    v.forEach((x, i) => x.forEach((y, j) => { (this.aba.d[this.l - 1 + i] ??= [])[this.c - 1 + j] = y; }));
    return this;
  }
  setValue(v) { return this.setValues(Array.from({ length: this.nl }, () => Array(this.nc).fill(v))); }
  setRichTextValue(v) { this.aba.links[`${this.l},${this.c}`] = v.url; return this.setValue(v.texto); }
  clearContent() { return this.setValue(''); }
  sort({ column, ascending }) {
    const v = this.getValues(), k = column - this.c;
    return this.setValues(v.sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (ascending ? 1 : -1)));
  }
}
class Aba {
  constructor(nome) {
    Object.assign(this, { nome, d: [], links: {}, maxL: 1000, maxC: 26 });
    return new Proxy(this, { get: (t, k, r) => (k in t ? Reflect.get(t, k, r) : typeof k === 'string' ? () => r : undefined) });
  }
  getName() { return this.nome; }
  getLastRow() { let n = this.d.length; while (n && !(this.d[n - 1] || []).some((x) => x !== '' && x != null)) n--; return n; }
  getLastColumn() { return Math.max(0, ...Array.from(this.d, (l) => { let n = (l || []).length; while (n && (l[n - 1] === '' || l[n - 1] == null)) n--; return n; })); }
  getMaxRows() { return this.maxL; }
  getMaxColumns() { return this.maxC; }
  insertRowsAfter(_, n) { this.maxL += n; return this; }
  insertColumnsAfter(_, n) { this.maxC += n; return this; }
  getRange(...a) { return new Faixa(this, ...a); }
}

function criar({ hoje = '2027-01-14', ok = true } = {}) {
  const abas = [], props = {}, gatilhos = [], avisos = [], pedidos = [];
  const amb = { hoje, responder: () => ({ codigo: 200, corpo: {} }), ok, prompt: 'chave-teste' };
  const ss = {
    getSheetByName: (n) => abas.find((a) => a.nome === n) || null,
    insertSheet: (n) => { const a = new Aba(n); abas.push(a); return a; },
    getSpreadsheetTimeZone: () => 'America/Sao_Paulo', toast: (m) => avisos.push(m), setActiveSheet() {},
  };
  const ui = {
    Button: { YES: 'YES', OK: 'OK' }, ButtonSet: { YES_NO: 'YN', OK_CANCEL: 'OC', OK: 'O' },
    alert: (...a) => { avisos.push(a.filter((x) => typeof x === 'string').join(' | ')); return amb.ok ? 'YES' : 'NO'; },
    prompt: () => ({ getSelectedButton: () => 'OK', getResponseText: () => amb.prompt }), createMenu: encadeavel,
  };
  const ctx = {
    console,
    SpreadsheetApp: {
      getActive: () => ss, getUi: () => ui, flush() {}, newDataValidation: encadeavel, newConditionalFormatRule: encadeavel, WrapStrategy: {},
      newRichTextValue: () => { const v = {}; const b = { setText: (t) => (v.texto = t, b), setLinkUrl: (u) => (v.url = u, b), build: () => v }; return b; },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ScriptApp: {
      getProjectTriggers: () => [...gatilhos], deleteTrigger: (g) => gatilhos.splice(gatilhos.indexOf(g), 1),
      newTrigger: (f) => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => gatilhos.push({ getHandlerFunction: () => f }) }) }) }),
    },
    Utilities: {
      formatDate: (d) => new Date(d.getTime() - 3 * 36e5).toISOString().slice(0, 10),
      parseDate: (s) => new Date(s + 'T03:00:00Z'),
    },
    UrlFetchApp: {
      fetch: (url, op = {}) => {
        const p = { url, op, corpo: op.payload && JSON.parse(op.payload) }; pedidos.push(p);
        const r = amb.responder(p); return { getResponseCode: () => r.codigo, getContentText: () => JSON.stringify(r.corpo) };
      },
    },
  };
  vm.createContext(ctx);
  // Datas criadas no teste precisam ser reconhecidas pelo script.
  ctx.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [amb.hoje + 'T15:00:00Z'])); } };
  ctx.Utilities.parseDate = (s) => new ctx.Date(s + 'T03:00:00Z');
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Codigo.gs'), 'utf8'), ctx);
  return { s: ctx, amb, abas, props, gatilhos, avisos, pedidos, aba: (n) => ss.getSheetByName(n) };
}
module.exports = { criar, json: (x) => JSON.parse(JSON.stringify(x)) };
