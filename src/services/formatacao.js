// Funções pequenas de conversão e formatação, usadas em vários lugares.
// Ficam separadas para poderem ser testadas com o Jest (tests/).

// Converte o valor digitado no formato brasileiro para número.
// "1.234,56" -> 1234.56 | "45,9" -> 45.9 | "30" -> 30 | "abc" -> null
function converterValor(texto) {
  if (typeof texto === 'number') return Number.isFinite(texto) ? texto : null;
  let limpo = String(texto ?? '').replace(/[R$\s]/g, '');
  if (!limpo) return null;

  if (limpo.includes(',')) {
    // Formato BR: ponto é separador de milhar e vírgula é decimal.
    limpo = limpo.replace(/\./g, '').replace(',', '.');
  }
  if (!/^-?\d+(\.\d{1,2})?$/.test(limpo)) return null;
  return Number(limpo);
}

// Confere se o texto é uma data real no formato AAAA-MM-DD
// (rejeita, por exemplo, 2026-02-30).
function dataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(texto))) return false;
  const [ano, mes, dia] = texto.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

// Converte "31/12/2026" (formato BR, comum em extratos) para "2026-12-31".
function converterDataBr(texto) {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(texto || '').trim());
  if (!partes) return dataValida(texto) ? texto : null;
  const iso = `${partes[3]}-${partes[2]}-${partes[1]}`;
  return dataValida(iso) ? iso : null;
}

// Primeiro e último dia de um mês, no formato que o MySQL entende.
function periodoDoMes(ano, mes) {
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const mm = String(mes).padStart(2, '0');
  return { inicio: `${ano}-${mm}-01`, fim: `${ano}-${mm}-${String(ultimoDia).padStart(2, '0')}` };
}

// Lê ano e mês vindos da URL (?ano=2026&mes=12). Se vierem inválidos,
// usa o mês atual.
function lerAnoMes(consulta, hoje = new Date()) {
  const ano = Number(consulta.ano);
  const mes = Number(consulta.mes);
  if (Number.isInteger(ano) && ano >= 2000 && ano <= 2100 && Number.isInteger(mes) && mes >= 1 && mes <= 12) {
    return { ano, mes };
  }
  return { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1 };
}

// Data de hoje no formato AAAA-MM-DD, no fuso local.
function hojeIso(hoje = new Date()) {
  const mm = String(hoje.getMonth() + 1).padStart(2, '0');
  const dd = String(hoje.getDate()).padStart(2, '0');
  return `${hoje.getFullYear()}-${mm}-${dd}`;
}

const formatoMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const nomesMeses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho',
  'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// Funções disponíveis nas views EJS como "formatar.moeda(...)" etc.
const formatar = {
  moeda: (valor) => formatoMoeda.format(Number(valor) || 0),
  // "2026-12-31" -> "31/12/2026" (sem passar por Date, para não sofrer com fuso)
  data: (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : ''),
  dataHora: (data) => new Date(data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
  // 1234.5 -> "1234,50" (para preencher o campo do formulário)
  valorCampo: (valor) => (valor === null || valor === undefined || valor === '' ? '' : Number(valor).toFixed(2).replace('.', ',')),
  nomeMes: (mes) => nomesMeses[mes - 1],
};

module.exports = { converterValor, dataValida, converterDataBr, periodoDoMes, lerAnoMes, hojeIso, formatar, nomesMeses };
