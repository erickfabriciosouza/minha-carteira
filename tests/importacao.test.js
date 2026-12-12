// O importacaoService carrega os models, que exigem a configuração do banco.
// Como aqui testamos só a validação (sem banco), simulamos o módulo de models.
jest.mock('../src/models', () => ({}));

const { validarRegistros, normalizar } = require('../src/services/importacaoService');

const categorias = [
  { id: 1, nome: 'Salário', tipo: 'receita' },
  { id: 2, nome: 'Mercado', tipo: 'despesa' },
];
const contas = [{ id: 10, nome: 'Carteira' }];

describe('validarRegistros', () => {
  test('aceita linhas corretas, ignorando acentos e maiúsculas', () => {
    const { erros, lancamentos } = validarRegistros(
      [{ linha: 2, data: '05/12/2026', descricao: 'Feira', valor: '1.050,30', tipo: 'Despesa', categoria: 'mercado', conta: 'CARTEIRA' }],
      categorias,
      contas
    );
    expect(erros).toEqual([]);
    expect(lancamentos[0]).toEqual({ tipo: 'despesa', descricao: 'Feira', valor: 1050.3, dataTransacao: '2026-12-05', categoriaId: 2, contaId: 10 });
  });

  test('aponta o número da linha e todos os problemas', () => {
    const { erros, lancamentos } = validarRegistros(
      [{ linha: 3, data: '31/02/2026', descricao: 'X', valor: '-5', tipo: 'despesa', categoria: 'Salário', conta: 'Banco' }],
      categorias,
      contas
    );
    expect(lancamentos).toHaveLength(0);
    expect(erros[0]).toMatch(/^Linha 3:/);
    expect(erros[0]).toMatch(/data inválida/);
    expect(erros[0]).toMatch(/valor inválido/);
    expect(erros[0]).toMatch(/categoria "Salário" não encontrada/); // Salário é receita
    expect(erros[0]).toMatch(/conta "Banco" não encontrada/);
  });

  test('normalizar remove acentos e espaços', () => {
    expect(normalizar('  Saúde ')).toBe('saude');
  });
});
