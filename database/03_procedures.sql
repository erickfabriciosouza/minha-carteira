-- =====================================================================
-- Minha Carteira | 03_procedures.sql
-- STORED PROCEDURES: rotinas guardadas no banco e chamadas com CALL.
--
-- Sobre o DELIMITER: o ";" encerra comandos, mas o corpo da procedure tem
-- vários ";" dentro. Por isso trocamos o delimitador para $$ enquanto
-- criamos a procedure (é assim no MySQL Workbench e no cliente mysql).
-- O script scripts/criarBanco.js trata essas linhas automaticamente.
-- =====================================================================

DROP PROCEDURE IF EXISTS sp_criar_categorias_padrao;
DROP PROCEDURE IF EXISTS sp_resumo_periodo;
DROP PROCEDURE IF EXISTS sp_excluir_usuario;

DELIMITER $$

-- ---------------------------------------------------------------------
-- Cria as categorias iniciais de um usuário recém-cadastrado.
-- INSERT IGNORE: se a categoria já existir (UNIQUE), ela é pulada sem erro.
-- Uso: CALL sp_criar_categorias_padrao(1);
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_criar_categorias_padrao(IN p_usuario_id INT UNSIGNED)
BEGIN
  INSERT IGNORE INTO categorias (usuario_id, nome, tipo, cor) VALUES
    (p_usuario_id, 'Salário',      'receita', '#16a34a'),
    (p_usuario_id, 'Freelance',    'receita', '#0d9488'),
    (p_usuario_id, 'Rendimentos',  'receita', '#2563eb'),
    (p_usuario_id, 'Moradia',      'despesa', '#7c3aed'),
    (p_usuario_id, 'Mercado',      'despesa', '#ea580c'),
    (p_usuario_id, 'Transporte',   'despesa', '#0891b2'),
    (p_usuario_id, 'Saúde',        'despesa', '#dc2626'),
    (p_usuario_id, 'Lazer',        'despesa', '#db2777'),
    (p_usuario_id, 'Educação',     'despesa', '#4f46e5'),
    (p_usuario_id, 'Contas fixas', 'despesa', '#ca8a04'),
    (p_usuario_id, 'Outros',       'despesa', '#64748b');
END $$

-- ---------------------------------------------------------------------
-- KPIs (indicadores) de um período: receitas, despesas, saldo, taxa de
-- poupança e ticket médio das despesas.
-- NULLIF evita divisão por zero quando não há receitas no período.
-- Uso: CALL sp_resumo_periodo(1, '2026-12-01', '2026-12-31');
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_resumo_periodo(
  IN p_usuario_id INT UNSIGNED,
  IN p_inicio DATE,
  IN p_fim DATE
)
BEGIN
  SELECT
    COALESCE(SUM(CASE WHEN tipo = 'receita' THEN valor END), 0) AS receitas,
    COALESCE(SUM(CASE WHEN tipo = 'despesa' THEN valor END), 0) AS despesas,
    COALESCE(SUM(CASE WHEN tipo = 'receita' THEN valor ELSE -valor END), 0) AS saldo,
    ROUND(
      (SUM(CASE WHEN tipo = 'receita' THEN valor ELSE -valor END)
        / NULLIF(SUM(CASE WHEN tipo = 'receita' THEN valor END), 0)) * 100, 1
    ) AS taxa_poupanca,
    ROUND(AVG(CASE WHEN tipo = 'despesa' THEN valor END), 2) AS ticket_medio_despesa,
    COUNT(*) AS quantidade
  FROM transacoes
  WHERE usuario_id = p_usuario_id
    AND data_transacao BETWEEN p_inicio AND p_fim;
END $$

-- ---------------------------------------------------------------------
-- Exclui um usuário e TODOS os seus dados (direito de exclusão da LGPD).
-- Roda dentro de uma TRANSAÇÃO: ou apaga tudo, ou não apaga nada.
-- Apaga na ordem certa por causa do ON DELETE RESTRICT de transacoes.
-- Se algo der errado, o HANDLER desfaz tudo (ROLLBACK) e repassa o erro.
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_excluir_usuario(IN p_usuario_id INT UNSIGNED)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;
    DELETE FROM transacoes           WHERE usuario_id = p_usuario_id;
    DELETE FROM orcamentos           WHERE usuario_id = p_usuario_id;
    DELETE FROM categorias           WHERE usuario_id = p_usuario_id;
    DELETE FROM contas               WHERE usuario_id = p_usuario_id;
    DELETE FROM auditoria_transacoes WHERE usuario_id = p_usuario_id;
    DELETE FROM usuarios             WHERE id = p_usuario_id;
  COMMIT;
END $$

DELIMITER ;
