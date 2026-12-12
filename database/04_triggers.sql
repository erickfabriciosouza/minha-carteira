-- =====================================================================
-- Minha Carteira | 04_triggers.sql
-- TRIGGERS: código que o próprio MySQL executa sozinho antes/depois de um
-- INSERT, UPDATE ou DELETE. Usamos para duas coisas:
--   1) Validar regras de negócio direto no banco (BEFORE).
--   2) Gravar auditoria automática (AFTER).
-- Mesmo que alguém altere os dados fora da aplicação (pelo Workbench, por
-- exemplo), as regras continuam valendo.
-- =====================================================================

DROP TRIGGER IF EXISTS trg_transacoes_valida_insert;
DROP TRIGGER IF EXISTS trg_transacoes_valida_update;
DROP TRIGGER IF EXISTS trg_transacoes_audita_insert;
DROP TRIGGER IF EXISTS trg_transacoes_audita_update;
DROP TRIGGER IF EXISTS trg_transacoes_audita_delete;

DELIMITER $$

-- ---------------------------------------------------------------------
-- Antes de inserir: a categoria e a conta precisam ser do mesmo usuário,
-- e o tipo do lançamento precisa ser igual ao tipo da categoria
-- (não dá para lançar uma despesa na categoria "Salário").
-- SIGNAL SQLSTATE '45000' gera um erro personalizado e cancela o INSERT.
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_transacoes_valida_insert
BEFORE INSERT ON transacoes
FOR EACH ROW
BEGIN
  DECLARE v_tipo_categoria VARCHAR(10);
  DECLARE v_conta_ok INT DEFAULT 0;

  SELECT tipo INTO v_tipo_categoria
  FROM categorias
  WHERE id = NEW.categoria_id AND usuario_id = NEW.usuario_id;

  SELECT COUNT(*) INTO v_conta_ok
  FROM contas
  WHERE id = NEW.conta_id AND usuario_id = NEW.usuario_id;

  IF v_tipo_categoria IS NULL OR v_conta_ok = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Conta ou categoria não pertence ao usuário.';
  END IF;

  IF v_tipo_categoria <> NEW.tipo THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O tipo do lançamento é diferente do tipo da categoria.';
  END IF;
END $$

-- Mesma validação para o UPDATE.
CREATE TRIGGER trg_transacoes_valida_update
BEFORE UPDATE ON transacoes
FOR EACH ROW
BEGIN
  DECLARE v_tipo_categoria VARCHAR(10);
  DECLARE v_conta_ok INT DEFAULT 0;

  SELECT tipo INTO v_tipo_categoria
  FROM categorias
  WHERE id = NEW.categoria_id AND usuario_id = NEW.usuario_id;

  SELECT COUNT(*) INTO v_conta_ok
  FROM contas
  WHERE id = NEW.conta_id AND usuario_id = NEW.usuario_id;

  IF v_tipo_categoria IS NULL OR v_conta_ok = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Conta ou categoria não pertence ao usuário.';
  END IF;

  IF v_tipo_categoria <> NEW.tipo THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O tipo do lançamento é diferente do tipo da categoria.';
  END IF;
END $$

-- ---------------------------------------------------------------------
-- Auditoria: depois de cada alteração, guarda o "antes" (OLD) e o
-- "depois" (NEW) na tabela auditoria_transacoes.
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_transacoes_audita_insert
AFTER INSERT ON transacoes
FOR EACH ROW
BEGIN
  INSERT INTO auditoria_transacoes (transacao_id, usuario_id, operacao, descricao_nova, valor_novo)
  VALUES (NEW.id, NEW.usuario_id, 'INSERT', NEW.descricao, NEW.valor);
END $$

CREATE TRIGGER trg_transacoes_audita_update
AFTER UPDATE ON transacoes
FOR EACH ROW
BEGIN
  INSERT INTO auditoria_transacoes
    (transacao_id, usuario_id, operacao, descricao_anterior, descricao_nova, valor_anterior, valor_novo)
  VALUES
    (NEW.id, NEW.usuario_id, 'UPDATE', OLD.descricao, NEW.descricao, OLD.valor, NEW.valor);
END $$

CREATE TRIGGER trg_transacoes_audita_delete
AFTER DELETE ON transacoes
FOR EACH ROW
BEGIN
  INSERT INTO auditoria_transacoes (transacao_id, usuario_id, operacao, descricao_anterior, valor_anterior)
  VALUES (OLD.id, OLD.usuario_id, 'DELETE', OLD.descricao, OLD.valor);
END $$

DELIMITER ;
