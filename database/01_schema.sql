-- =====================================================================
-- Minha Carteira | 01_schema.sql
-- Criação das tabelas (DDL). Modelo relacional na 3ª Forma Normal (3FN):
--   - cada tabela guarda um único assunto (usuário, conta, categoria...);
--   - nada é repetido: a transação guarda só o id da categoria, não o nome;
--   - todas as colunas dependem apenas da chave primária da própria tabela.
--
-- Rode este arquivo antes dos outros (02, 03, 04). O script
-- "npm run db:criar" executa todos na ordem certa.
-- Banco testado: MySQL 8.0 (CHECK constraints exigem 8.0.16 ou mais novo).
-- =====================================================================

-- Apaga na ordem inversa das chaves estrangeiras (filhas antes das mães).
DROP TABLE IF EXISTS auditoria_transacoes;
DROP TABLE IF EXISTS orcamentos;
DROP TABLE IF EXISTS transacoes;
DROP TABLE IF EXISTS categorias;
DROP TABLE IF EXISTS contas;
DROP TABLE IF EXISTS usuarios;

-- ---------------------------------------------------------------------
-- usuarios: quem usa o sistema. A senha NUNCA é salva, só o hash bcrypt
-- (sempre 60 caracteres, por isso CHAR(60)).
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome          VARCHAR(80)  NOT NULL,
  email         VARCHAR(120) NOT NULL,
  senha_hash    CHAR(60)     NOT NULL,
  criado_em     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_usuarios_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- contas: onde o dinheiro está (conta corrente, poupança, carteira...).
-- O saldo atual NÃO é guardado aqui: ele é calculado pela view
-- vw_saldo_contas (saldo inicial + receitas - despesas). Assim o saldo
-- nunca fica desatualizado.
-- ---------------------------------------------------------------------
CREATE TABLE contas (
  id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  usuario_id    INT UNSIGNED  NOT NULL,
  nome          VARCHAR(60)   NOT NULL,
  tipo          ENUM('corrente', 'poupanca', 'carteira', 'investimento') NOT NULL DEFAULT 'corrente',
  saldo_inicial DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  ativa         TINYINT(1)    NOT NULL DEFAULT 1,
  criado_em     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_contas_usuario_nome (usuario_id, nome),
  CONSTRAINT fk_contas_usuario FOREIGN KEY (usuario_id)
    REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- categorias: classificação dos lançamentos (Mercado, Salário...).
-- Cada usuário tem as suas. A cor é usada nos gráficos.
-- ---------------------------------------------------------------------
CREATE TABLE categorias (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario_id    INT UNSIGNED NOT NULL,
  nome          VARCHAR(50)  NOT NULL,
  tipo          ENUM('receita', 'despesa') NOT NULL,
  cor           CHAR(7)      NOT NULL DEFAULT '#64748b',
  criado_em     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_categorias_usuario_nome_tipo (usuario_id, nome, tipo),
  CONSTRAINT ck_categorias_cor CHECK (cor REGEXP '^#[0-9a-fA-F]{6}$'),
  CONSTRAINT fk_categorias_usuario FOREIGN KEY (usuario_id)
    REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- transacoes: tabela "fato" do sistema. Cada linha é um lançamento.
-- DECIMAL(12,2) e não FLOAT: FLOAT gera erro de arredondamento com dinheiro
-- (0.1 + 0.2 = 0.30000000000000004).
-- O valor é sempre positivo; o sinal vem da coluna tipo.
-- ON DELETE RESTRICT em conta e categoria: o banco não deixa apagar uma
-- conta/categoria que ainda tenha lançamentos (integridade referencial).
-- ---------------------------------------------------------------------
CREATE TABLE transacoes (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  usuario_id     INT UNSIGNED  NOT NULL,
  conta_id       INT UNSIGNED  NOT NULL,
  categoria_id   INT UNSIGNED  NOT NULL,
  tipo           ENUM('receita', 'despesa') NOT NULL,
  descricao      VARCHAR(120)  NOT NULL,
  valor          DECIMAL(12,2) NOT NULL,
  data_transacao DATE          NOT NULL,
  observacao     VARCHAR(255)  NULL,
  criado_em      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT ck_transacoes_valor CHECK (valor > 0),
  CONSTRAINT fk_transacoes_usuario FOREIGN KEY (usuario_id)
    REFERENCES usuarios (id) ON DELETE CASCADE,
  CONSTRAINT fk_transacoes_conta FOREIGN KEY (conta_id)
    REFERENCES contas (id) ON DELETE RESTRICT,
  CONSTRAINT fk_transacoes_categoria FOREIGN KEY (categoria_id)
    REFERENCES categorias (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Índices pensados nas consultas mais usadas (confira com EXPLAIN no 05):
-- quase toda consulta filtra por usuário e período.
CREATE INDEX idx_transacoes_usuario_data      ON transacoes (usuario_id, data_transacao);
CREATE INDEX idx_transacoes_usuario_categoria ON transacoes (usuario_id, categoria_id);

-- ---------------------------------------------------------------------
-- orcamentos: limite de gasto de uma categoria em um mês.
-- A UNIQUE impede dois orçamentos para a mesma categoria no mesmo mês.
-- ---------------------------------------------------------------------
CREATE TABLE orcamentos (
  id            INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  usuario_id    INT UNSIGNED      NOT NULL,
  categoria_id  INT UNSIGNED      NOT NULL,
  ano           SMALLINT UNSIGNED NOT NULL,
  mes           TINYINT UNSIGNED  NOT NULL,
  valor_limite  DECIMAL(12,2)     NOT NULL,
  criado_em     DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_orcamentos_categoria_mes (usuario_id, categoria_id, ano, mes),
  CONSTRAINT ck_orcamentos_mes   CHECK (mes BETWEEN 1 AND 12),
  CONSTRAINT ck_orcamentos_ano   CHECK (ano BETWEEN 2000 AND 2100),
  CONSTRAINT ck_orcamentos_valor CHECK (valor_limite > 0),
  CONSTRAINT fk_orcamentos_usuario FOREIGN KEY (usuario_id)
    REFERENCES usuarios (id) ON DELETE CASCADE,
  CONSTRAINT fk_orcamentos_categoria FOREIGN KEY (categoria_id)
    REFERENCES categorias (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- auditoria_transacoes: histórico preenchido AUTOMATICAMENTE pelos
-- triggers do arquivo 04. Sem chave estrangeira de propósito: o registro
-- precisa continuar existindo mesmo depois que a transação for apagada.
-- ---------------------------------------------------------------------
CREATE TABLE auditoria_transacoes (
  id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  transacao_id       INT UNSIGNED    NOT NULL,
  usuario_id         INT UNSIGNED    NOT NULL,
  operacao           ENUM('INSERT', 'UPDATE', 'DELETE') NOT NULL,
  descricao_anterior VARCHAR(120)    NULL,
  descricao_nova     VARCHAR(120)    NULL,
  valor_anterior     DECIMAL(12,2)   NULL,
  valor_novo         DECIMAL(12,2)   NULL,
  registrado_em      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_auditoria_usuario_data (usuario_id, registrado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
