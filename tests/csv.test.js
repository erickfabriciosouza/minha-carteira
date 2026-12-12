const { gerarCsv, lerCsv, dividirLinha, protegerCelula } = require('../src/services/csvService');

describe('csvService', () => {
  test('divide linhas respeitando aspas', () => {
    expect(dividirLinha('a;"b;c";d')).toEqual(['a', 'b;c', 'd']);
    expect(dividirLinha('"diz ""oi""";2')).toEqual(['diz "oi"', '2']);
  });

  test('protege contra CSV injection', () => {
    expect(protegerCelula('=SOMA(A1:A2)')).toBe("'=SOMA(A1:A2)");
    expect(protegerCelula('@cmd')).toBe("'@cmd");
    expect(protegerCelula('Mercado')).toBe('Mercado');
  });

  test('gera CSV com BOM e lê de volta', () => {
    const csv = gerarCsv(
      [{ titulo: 'data', campo: 'data' }, { titulo: 'descricao', campo: 'descricao' }],
      [{ data: '01/12/2026', descricao: 'Feira; frutas' }]
    );
    expect(csv.startsWith('﻿')).toBe(true);

    const { cabecalho, registros } = lerCsv(csv);
    expect(cabecalho).toEqual(['data', 'descricao']);
    expect(registros[0]).toEqual({ linha: 2, data: '01/12/2026', descricao: 'Feira; frutas' });
  });

  test('ignora linhas em branco', () => {
    const { registros } = lerCsv('data;valor\n\n01/01/2026;10\n\n');
    expect(registros).toHaveLength(1);
  });
});
