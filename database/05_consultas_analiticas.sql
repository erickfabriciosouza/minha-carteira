-- =====================================================================
-- Minha Carteira | 05_consultas_analiticas.sql
-- Consultas de ESTUDO. Este arquivo não é executado pelo db:criar:
-- abra no MySQL Workbench (ou no cliente mysql) depois de rodar o seed
-- e execute uma por vez. Troque o @usuario pelo id que quiser analisar.
--
-- Várias destas consultas são as mesmas que o dashboard usa
-- (src/services/dashboardService.js).
-- =====================================================================

SET NAMES utf8mb4; -- acentos corretos no terminal

SET @usuario = (SELECT id FROM usuarios ORDER BY id LIMIT 1);
SET @inicio  = DATE_FORMAT(CURDATE(), '%Y-%m-01');
SET @fim     = LAST_DAY(CURDATE());

-- ---------------------------------------------------------------------
-- 1) KPIs do mês atual (stored procedure)
-- ---------------------------------------------------------------------
CALL sp_resumo_periodo(@usuario, @inicio, @fim);

-- ---------------------------------------------------------------------
-- 2) CTE RECURSIVA: gera os últimos 12 meses, mesmo os que não têm
-- lançamento, e cruza com o resumo mensal. Sem isso, um mês sem
-- movimentação simplesmente sumiria do gráfico.
-- ---------------------------------------------------------------------
WITH RECURSIVE meses AS (
  SELECT DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 11 MONTH) AS inicio_mes
  UNION ALL
  SELECT DATE_ADD(inicio_mes, INTERVAL 1 MONTH) FROM meses
  WHERE inicio_mes < DATE_FORMAT(CURDATE(), '%Y-%m-01')
)
SELECT
  DATE_FORMAT(m.inicio_mes, '%Y-%m') AS ano_mes,
  COALESCE(r.receitas, 0) AS receitas,
  COALESCE(r.despesas, 0) AS despesas,
  COALESCE(r.saldo, 0)    AS saldo
FROM meses m
LEFT JOIN vw_resumo_mensal r
  ON r.ano_mes = DATE_FORMAT(m.inicio_mes, '%Y-%m') AND r.usuario_id = @usuario
ORDER BY m.inicio_mes;

-- ---------------------------------------------------------------------
-- 3) WINDOW FUNCTIONS: saldo acumulado e variação mês a mês.
--   SUM() OVER (ORDER BY ...) -> soma corrida (running total)
--   LAG()                     -> valor da linha anterior (mês anterior)
-- ---------------------------------------------------------------------
SELECT
  ano_mes,
  receitas,
  despesas,
  saldo,
  SUM(saldo) OVER (ORDER BY ano_mes) AS saldo_acumulado,
  LAG(despesas) OVER (ORDER BY ano_mes) AS despesas_mes_anterior,
  ROUND(
    (despesas - LAG(despesas) OVER (ORDER BY ano_mes))
      / NULLIF(LAG(despesas) OVER (ORDER BY ano_mes), 0) * 100, 1
  ) AS variacao_despesas_pct
FROM vw_resumo_mensal
WHERE usuario_id = @usuario
ORDER BY ano_mes;

-- ---------------------------------------------------------------------
-- 4) RANKING de categorias e participação no total (%).
--   RANK() OVER (ORDER BY ...)  -> posição de cada categoria
--   SUM() OVER ()               -> total geral repetido em cada linha,
--                                  sem precisar de subconsulta
-- ---------------------------------------------------------------------
SELECT
  categoria,
  total,
  RANK() OVER (ORDER BY total DESC) AS posicao,
  ROUND(total / SUM(total) OVER () * 100, 1) AS participacao_pct
FROM vw_despesas_categoria_mes
WHERE usuario_id = @usuario
  AND ano_mes = DATE_FORMAT(CURDATE(), '%Y-%m')
ORDER BY posicao;

-- ---------------------------------------------------------------------
-- 5) Maior despesa de CADA mês (ROW_NUMBER + PARTITION BY).
-- Problema clássico de entrevista: "o top 1 de cada grupo".
-- ---------------------------------------------------------------------
WITH despesas_numeradas AS (
  SELECT
    DATE_FORMAT(data_transacao, '%Y-%m') AS ano_mes,
    descricao,
    valor,
    ROW_NUMBER() OVER (
      PARTITION BY DATE_FORMAT(data_transacao, '%Y-%m')
      ORDER BY valor DESC
    ) AS ordem
  FROM transacoes
  WHERE usuario_id = @usuario AND tipo = 'despesa'
)
SELECT ano_mes, descricao, valor
FROM despesas_numeradas
WHERE ordem = 1
ORDER BY ano_mes;

-- ---------------------------------------------------------------------
-- 6) Média móvel de 3 meses das despesas (suaviza picos).
-- ROWS BETWEEN 2 PRECEDING AND CURRENT ROW = o mês atual + os 2 anteriores.
-- ---------------------------------------------------------------------
SELECT
  ano_mes,
  despesas,
  ROUND(AVG(despesas) OVER (ORDER BY ano_mes ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS media_movel_3m
FROM vw_resumo_mensal
WHERE usuario_id = @usuario
ORDER BY ano_mes;

-- ---------------------------------------------------------------------
-- 7) HAVING: categorias cuja média mensal passa de R$ 300.
-- WHERE filtra linhas ANTES de agrupar; HAVING filtra DEPOIS.
-- ---------------------------------------------------------------------
SELECT categoria, ROUND(AVG(total), 2) AS media_mensal, COUNT(*) AS meses_com_gasto
FROM vw_despesas_categoria_mes
WHERE usuario_id = @usuario
GROUP BY categoria
HAVING AVG(total) > 300
ORDER BY media_mensal DESC;

-- ---------------------------------------------------------------------
-- 8) Gastos por dia da semana (DAYOFWEEK: 1 = domingo ... 7 = sábado).
-- ---------------------------------------------------------------------
SELECT
  ELT(DAYOFWEEK(data_transacao), 'Domingo', 'Segunda', 'Terça', 'Quarta',
      'Quinta', 'Sexta', 'Sábado') AS dia_semana,
  COUNT(*) AS quantidade,
  SUM(valor) AS total
FROM transacoes
WHERE usuario_id = @usuario AND tipo = 'despesa'
GROUP BY DAYOFWEEK(data_transacao)
ORDER BY DAYOFWEEK(data_transacao);

-- ---------------------------------------------------------------------
-- 9) Orçado x realizado do mês (view com subconsulta).
-- ---------------------------------------------------------------------
SELECT categoria, valor_limite, realizado, percentual, situacao
FROM vw_orcamento_realizado
WHERE usuario_id = @usuario
  AND ano = YEAR(CURDATE()) AND mes = MONTH(CURDATE())
ORDER BY percentual DESC;

-- ---------------------------------------------------------------------
-- 10) Qualidade de dados: possíveis lançamentos DUPLICADOS
-- (mesma data, descrição e valor). Útil depois de importar um CSV.
-- ---------------------------------------------------------------------
SELECT data_transacao, descricao, valor, COUNT(*) AS repeticoes
FROM transacoes
WHERE usuario_id = @usuario
GROUP BY data_transacao, descricao, valor
HAVING COUNT(*) > 1;

-- ---------------------------------------------------------------------
-- 11) Auditoria: últimas alterações registradas pelos triggers.
-- ---------------------------------------------------------------------
SELECT operacao, transacao_id, descricao_anterior, descricao_nova,
       valor_anterior, valor_novo, registrado_em
FROM auditoria_transacoes
WHERE usuario_id = @usuario
ORDER BY registrado_em DESC, id DESC
LIMIT 20;

-- ---------------------------------------------------------------------
-- 12) EXPLAIN: mostra o plano de execução. Confira na coluna "key" que o
-- MySQL usa o índice idx_transacoes_usuario_data em vez de ler a tabela
-- inteira (type = ALL seria o "full table scan").
-- ---------------------------------------------------------------------
EXPLAIN
SELECT * FROM transacoes
WHERE usuario_id = @usuario
  AND data_transacao BETWEEN @inicio AND @fim;
