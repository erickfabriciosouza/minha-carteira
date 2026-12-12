jest.mock('../src/config/ambiente', () => ({ banco: {} }));
const { prepararSql } = require('../scripts/criarBanco');

test('remove as linhas DELIMITER e troca $$ por ;', () => {
  const sql = 'DELIMITER $$\nCREATE PROCEDURE p()\nBEGIN\n  SELECT 1;\nEND $$\nDELIMITER ;';
  expect(prepararSql(sql)).toBe('CREATE PROCEDURE p()\nBEGIN\n  SELECT 1;\nEND ;');
});
