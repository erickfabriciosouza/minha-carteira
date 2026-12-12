-- =====================================================================
-- Minha Carteira | 02_views.sql
-- VIEWS: consultas salvas no banco. A aplicação consulta a view como se
-- fosse uma tabela, e a regra de cálculo fica num lugar só.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Resumo de cada mês: total de receitas, despesas e saldo.
-- Técnica: agregação condicional (SUM com CASE) para "pivotar" receitas e
-- despesas em colunas separadas numa única passada pela tabela.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_resumo_mensal AS
SELECT
  t.usuario_id,
  DATE_FORMAT(t.data_transacao, '%Y-%m')                            AS ano_mes,
  SUM(CASE WHEN t.tipo = 'receita' THEN t.valor ELSE 0 END)         AS receitas,
  SUM(CASE WHEN t.tipo = 'despesa' THEN t.valor ELSE 0 END)         AS despesas,
  SUM(CASE WHEN t.tipo = 'receita' THEN t.valor ELSE -t.valor END)  AS saldo,
  COUNT(*)                                                          AS quantidade
FROM transacoes t
GROUP BY t.usuario_id, DATE_FORMAT(t.data_transacao, '%Y-%m');

-- ---------------------------------------------------------------------
-- Despesas de cada mês agrupadas por categoria (JOIN + GROUP BY).
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_despesas_categoria_mes AS
SELECT
  t.usuario_id,
  DATE_FORMAT(t.data_transacao, '%Y-%m') AS ano_mes,
  c.id                                   AS categoria_id,
  c.nome                                 AS categoria,
  c.cor,
  SUM(t.valor)                           AS total,
  COUNT(*)                               AS quantidade
FROM transacoes t
INNER JOIN categorias c ON c.id = t.categoria_id
WHERE t.tipo = 'despesa'
GROUP BY t.usuario_id, DATE_FORMAT(t.data_transacao, '%Y-%m'), c.id, c.nome, c.cor;

-- ---------------------------------------------------------------------
-- Saldo atual de cada conta.
-- LEFT JOIN para que contas SEM lançamentos também apareçam
-- (com INNER JOIN elas sumiriam). COALESCE troca o NULL por 0.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_saldo_contas AS
SELECT
  ct.id AS conta_id,
  ct.usuario_id,
  ct.nome,
  ct.tipo,
  ct.ativa,
  ct.saldo_inicial,
  COALESCE(SUM(CASE WHEN t.tipo = 'receita' THEN t.valor ELSE 0 END), 0) AS total_receitas,
  COALESCE(SUM(CASE WHEN t.tipo = 'despesa' THEN t.valor ELSE 0 END), 0) AS total_despesas,
  ct.saldo_inicial
    + COALESCE(SUM(CASE WHEN t.tipo = 'receita' THEN t.valor ELSE -t.valor END), 0) AS saldo_atual
FROM contas ct
LEFT JOIN transacoes t ON t.conta_id = ct.id
GROUP BY ct.id, ct.usuario_id, ct.nome, ct.tipo, ct.ativa, ct.saldo_inicial;

-- ---------------------------------------------------------------------
-- Orçado x realizado: compara o limite de cada orçamento com o que foi
-- gasto na categoria naquele mês. Usa uma subconsulta agregada no JOIN.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_orcamento_realizado AS
SELECT
  o.id AS orcamento_id,
  o.usuario_id,
  o.ano,
  o.mes,
  c.id   AS categoria_id,
  c.nome AS categoria,
  c.cor,
  o.valor_limite,
  COALESCE(g.total, 0) AS realizado,
  ROUND(COALESCE(g.total, 0) / o.valor_limite * 100, 1) AS percentual,
  CASE
    WHEN COALESCE(g.total, 0) > o.valor_limite        THEN 'estourado'
    WHEN COALESCE(g.total, 0) >= o.valor_limite * 0.8 THEN 'atencao'
    ELSE 'ok'
  END AS situacao
FROM orcamentos o
INNER JOIN categorias c ON c.id = o.categoria_id
LEFT JOIN (
  SELECT usuario_id, categoria_id,
         YEAR(data_transacao) AS ano, MONTH(data_transacao) AS mes,
         SUM(valor) AS total
  FROM transacoes
  WHERE tipo = 'despesa'
  GROUP BY usuario_id, categoria_id, YEAR(data_transacao), MONTH(data_transacao)
) g ON g.usuario_id = o.usuario_id
   AND g.categoria_id = o.categoria_id
   AND g.ano = o.ano
   AND g.mes = o.mes;
