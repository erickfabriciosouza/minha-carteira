const { converterValor, dataValida, converterDataBr, periodoDoMes, lerAnoMes, formatar } = require('../src/services/formatacao');

describe('converterValor', () => {
  test('entende o formato brasileiro', () => {
    expect(converterValor('1.234,56')).toBe(1234.56);
    expect(converterValor('45,9')).toBe(45.9);
    expect(converterValor('R$ 30')).toBe(30);
  });

  test('aceita ponto como decimal quando não há vírgula', () => {
    expect(converterValor('99.90')).toBe(99.9);
  });

  test('recusa textos que não são valores', () => {
    expect(converterValor('abc')).toBeNull();
    expect(converterValor('')).toBeNull();
    expect(converterValor('10,999')).toBeNull();
  });
});

describe('datas', () => {
  test('dataValida recusa dias que não existem', () => {
    expect(dataValida('2026-02-28')).toBe(true);
    expect(dataValida('2026-02-30')).toBe(false);
    expect(dataValida('31/12/2026')).toBe(false);
  });

  test('converterDataBr transforma DD/MM/AAAA em AAAA-MM-DD', () => {
    expect(converterDataBr('31/12/2026')).toBe('2026-12-31');
    expect(converterDataBr('2026-12-31')).toBe('2026-12-31');
    expect(converterDataBr('32/01/2026')).toBeNull();
  });

  test('periodoDoMes considera ano bissexto', () => {
    expect(periodoDoMes(2028, 2)).toEqual({ inicio: '2028-02-01', fim: '2028-02-29' });
    expect(periodoDoMes(2026, 12)).toEqual({ inicio: '2026-12-01', fim: '2026-12-31' });
  });

  test('lerAnoMes usa o mês atual quando a URL vem inválida', () => {
    const hoje = new Date(2026, 4, 10); // maio
    expect(lerAnoMes({ ano: '2025', mes: '3' }, hoje)).toEqual({ ano: 2025, mes: 3 });
    expect(lerAnoMes({ ano: 'x', mes: '13' }, hoje)).toEqual({ ano: 2026, mes: 5 });
  });
});

describe('formatar', () => {
  test('formata datas e valores para as views', () => {
    expect(formatar.data('2026-12-05')).toBe('05/12/2026');
    expect(formatar.valorCampo(1234.5)).toBe('1234,50');
    expect(formatar.nomeMes(3)).toBe('Março');
  });
});
