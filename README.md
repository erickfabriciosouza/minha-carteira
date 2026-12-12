# 💰 Minha Carteira

**Aplicação web de controle de finanças pessoais com MySQL, dashboard interativo e SQL analítico.**

Registre receitas e despesas, organize-as em contas e categorias, defina orçamentos mensais e acompanhe para onde vai o seu dinheiro em um dashboard com indicadores e gráficos. As regras de negócio e os cálculos ficam no próprio banco de dados, com views, stored procedures e triggers.

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-4-FF6384?logo=chartdotjs&logoColor=white)
![Jest](https://img.shields.io/badge/testes-Jest-C21325?logo=jest&logoColor=white)
![Licença](https://img.shields.io/badge/licença-MIT-blue)

![Dashboard do Minha Carteira](docs/img/dashboard.png)

**Tópicos:** `SQL` `MySQL` `modelagem relacional` `normalização 3FN` `índices` `views` `stored procedures` `triggers` `CTE` `window functions` `KPIs` `dashboard` `ETL` `transações ACID` `auditoria` `LGPD` `Node.js` `Express` `MVC`

---

## Sumário

- [Destaques](#destaques)
- [Funcionalidades](#funcionalidades)
- [Telas](#telas)
- [Tecnologias](#tecnologias)
- [Banco de dados](#banco-de-dados)
- [Indicadores do dashboard](#indicadores-do-dashboard)
- [Segurança](#segurança)
- [Como executar](#como-executar)
- [Importação e exportação de CSV](#importação-e-exportação-de-csv)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Testes](#testes)
- [Próximas melhorias](#próximas-melhorias)
- [Autor](#autor)

---

## Destaques

- 🗄️ **Banco modelado em SQL puro:** 6 tabelas na 3ª Forma Normal, 4 views, 3 stored procedures e 5 triggers, com scripts versionados na pasta [`database/`](database).
- 📊 **SQL analítico de verdade no dashboard:** CTE recursiva, `SUM() OVER`, `LAG()`, `RANK()` e participação percentual com `SUM() OVER ()`.
- 🔁 **ETL de CSV:** importação validada linha a linha e gravada numa transação (tudo ou nada), além de exportação pronta para Excel e Power BI.
- 🧾 **Auditoria automática:** cada inclusão, edição ou exclusão de lançamento fica registrada por triggers.
- 🔒 **Segurança aplicada:** bcrypt, helmet com CSP, token CSRF, rate limit, sessão no banco e proteção contra SQL injection, XSS e IDOR.
- 📱 **Interface responsiva** em EJS + CSS + JavaScript puro, sem framework de front-end.

## Funcionalidades

| Módulo | O que faz |
|---|---|
| **Conta de usuário** | Cadastro, login, troca de senha e exclusão definitiva de todos os dados (direito previsto na LGPD) |
| **Lançamentos** | Receitas e despesas com filtros por período, tipo, categoria, conta e descrição, paginação e totais do filtro |
| **Contas** | Conta corrente, poupança, carteira e investimento, com saldo calculado pelo banco (saldo inicial + receitas − despesas) |
| **Categorias** | Categorias padrão criadas no cadastro e categorias personalizadas com cor |
| **Orçamentos** | Limite mensal por categoria, alerta a partir de 80%, aviso de limite estourado e cópia dos limites do mês anterior |
| **Dashboard** | KPIs do mês, evolução de 12 meses, ranking de despesas por categoria, orçado x realizado, maiores despesas e saldo por conta. A troca de mês acontece sem recarregar a página |
| **Relatórios** | Exportação e importação de CSV e histórico de alterações (auditoria) |

## Telas

| Orçamentos | Relatórios e auditoria | Celular |
|---|---|---|
| ![Orçamentos](docs/img/orcamentos.png) | ![Relatórios](docs/img/relatorios.png) | ![Dashboard no celular](docs/img/dashboard-celular.png) |

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Banco de dados | MySQL 8 (InnoDB, utf8mb4) |
| Back-end | Node.js, Express 5, Sequelize + mysql2 |
| Front-end | EJS, CSS (mobile first), JavaScript puro, Chart.js |
| Segurança | bcryptjs, helmet, express-session + connect-session-sequelize, CSRF, express-rate-limit, multer |
| Testes | Jest |

**Arquitetura MVC:** `routes.js` → middlewares (login e CSRF) → **controllers** → **models** (Sequelize) ou **services** (SQL puro) → **views** EJS, ou JSON no endpoint `/api/dashboard`.

O ORM é usado no CRUD. Os relatórios e o dashboard usam SQL escrito à mão, com parâmetros nomeados, porque CTEs e window functions ficam mais claras e podem ser executadas sem alteração no MySQL Workbench.

## Banco de dados

### Modelo entidade-relacionamento

```mermaid
erDiagram
    usuarios ||--o{ contas : possui
    usuarios ||--o{ categorias : possui
    usuarios ||--o{ transacoes : registra
    usuarios ||--o{ orcamentos : define
    contas ||--o{ transacoes : movimenta
    categorias ||--o{ transacoes : classifica
    categorias ||--o{ orcamentos : limita

    usuarios {
        INT id PK
        VARCHAR nome
        VARCHAR email UK
        CHAR senha_hash "bcrypt"
    }
    contas {
        INT id PK
        INT usuario_id FK
        VARCHAR nome
        ENUM tipo
        DECIMAL saldo_inicial
        TINYINT ativa
    }
    categorias {
        INT id PK
        INT usuario_id FK
        VARCHAR nome
        ENUM tipo "receita | despesa"
        CHAR cor
    }
    transacoes {
        INT id PK
        INT usuario_id FK
        INT conta_id FK
        INT categoria_id FK
        ENUM tipo
        VARCHAR descricao
        DECIMAL valor "CHECK > 0"
        DATE data_transacao
    }
    orcamentos {
        INT id PK
        INT usuario_id FK
        INT categoria_id FK
        SMALLINT ano
        TINYINT mes "CHECK 1-12"
        DECIMAL valor_limite
    }
    auditoria_transacoes {
        BIGINT id PK
        INT transacao_id
        ENUM operacao
        DECIMAL valor_anterior
        DECIMAL valor_novo
        DATETIME registrado_em
    }
```

### Decisões de modelagem

- **Normalização (3FN):** a transação guarda apenas os ids da conta e da categoria. Nomes e cores são obtidos por JOIN.
- **`DECIMAL(12,2)`** para valores monetários, evitando os erros de arredondamento do `FLOAT`.
- **Saldo calculado, não armazenado:** a view `vw_saldo_contas` garante que o saldo nunca fique desatualizado.
- **Integridade referencial:** `ON DELETE RESTRICT` impede excluir contas e categorias que ainda tenham lançamentos.
- **Restrições no banco:** `CHECK` (valor positivo, mês de 1 a 12, cor em hexadecimal) e `UNIQUE` compostas (um orçamento por categoria/mês).
- **Índices compostos** `(usuario_id, data_transacao)` e `(usuario_id, categoria_id)`, alinhados aos filtros mais frequentes e verificados com `EXPLAIN`.

### Scripts SQL

| Arquivo | Conteúdo |
|---|---|
| [`01_schema.sql`](database/01_schema.sql) | Tabelas, chaves primárias e estrangeiras, `CHECK`, `UNIQUE` e índices |
| [`02_views.sql`](database/02_views.sql) | Resumo mensal, despesas por categoria, saldo das contas, orçado x realizado |
| [`03_procedures.sql`](database/03_procedures.sql) | KPIs do período, categorias padrão, exclusão de usuário com transação e `ROLLBACK` |
| [`04_triggers.sql`](database/04_triggers.sql) | Validação de regras com `SIGNAL` e auditoria com `OLD`/`NEW` |
| [`05_consultas_analiticas.sql`](database/05_consultas_analiticas.sql) | 12 consultas analíticas comentadas, prontas para o Workbench |

### Técnicas SQL utilizadas

| Técnica | Aplicação no projeto |
|---|---|
| Agregação condicional (`SUM(CASE ...)`) | Receitas e despesas em colunas numa única leitura da tabela |
| `LEFT JOIN` + `COALESCE` | Contas e orçamentos aparecem mesmo sem lançamentos |
| CTE recursiva (`WITH RECURSIVE`) | Série dos últimos 12 meses, incluindo meses sem movimentação |
| `SUM() OVER (ORDER BY)` | Saldo acumulado (running total) |
| `LAG()` | Variação percentual das despesas em relação ao mês anterior |
| `RANK()` e `SUM() OVER ()` | Ranking de categorias e participação no total |
| `ROW_NUMBER() OVER (PARTITION BY)` | Maior despesa de cada mês (top 1 por grupo) |
| Média móvel (`ROWS BETWEEN 2 PRECEDING`) | Tendência de gastos suavizada |
| `GROUP BY` + `HAVING` | Médias por categoria e detecção de lançamentos duplicados |
| `INSERT ... SELECT` / `INSERT IGNORE` | Cópia de orçamentos e categorias padrão sem duplicidade |
| Stored procedures | KPIs, onboarding do usuário e exclusão conforme a LGPD |
| Triggers `BEFORE` / `AFTER` | Validação de regras de negócio e trilha de auditoria |
| Transações | Cadastro, importação de CSV e exclusão de conta no esquema tudo ou nada |

## Indicadores do dashboard

| Indicador | Cálculo |
|---|---|
| Receitas / Despesas | Soma dos lançamentos do mês por tipo |
| Resultado do mês | Receitas − despesas |
| Taxa de poupança | Resultado ÷ receitas × 100 |
| Variação das despesas | Comparação com o mês anterior via `LAG()` |
| Saldo acumulado | Soma corrida dos resultados mensais |
| Participação por categoria | Total da categoria ÷ total de despesas |
| Uso do orçamento | Realizado ÷ limite (alerta a partir de 80%) |

## Segurança

| Ameaça | Proteção |
|---|---|
| Vazamento de senhas | Hash bcrypt (custo 12). A senha em texto nunca é salva |
| Força bruta | Rate limit no login, cadastro e exclusão de conta. Mesma mensagem para e-mail e senha incorretos |
| CSRF | Token aleatório por sessão em todos os formulários, comparado em tempo constante |
| XSS | Escape automático do EJS, `textContent` no front-end e CSP sem scripts inline nem CDNs (helmet) |
| SQL Injection | Consultas parametrizadas (*replacements*). Valores nunca são concatenados ao SQL |
| IDOR | Toda consulta filtra pelo usuário da sessão. Ids de outros usuários retornam 404 |
| Sequestro de sessão | Cookie `httpOnly`, `sameSite` e `secure` em produção, com sessão regenerada no login |
| CSV injection | Células exportadas que começam com `= + - @` são neutralizadas |
| Upload malicioso | Apenas `.csv` de até 200 KB, processado em memória |

## Como executar

### Pré-requisitos

- [Node.js](https://nodejs.org/) 20 ou superior
- [MySQL](https://dev.mysql.com/downloads/) 8.0.16 ou superior

### 1. Clonar e instalar

```bash
git clone https://github.com/erickfabriciosouza/minha-carteira.git
```

```bash
cd minha-carteira
```

```bash
npm install
```

### 2. Criar o banco e o usuário da aplicação

Conecte-se ao MySQL como administrador e execute:

```sql
CREATE DATABASE minha_carteira CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'minha_carteira_app'@'localhost' IDENTIFIED BY 'sua-senha-aqui';
GRANT ALL PRIVILEGES ON minha_carteira.* TO 'minha_carteira_app'@'localhost';

-- Permite que um usuário comum crie triggers com o binary log ativo (padrão no MySQL 8).
-- Recomendado apenas em ambiente local.
SET GLOBAL log_bin_trust_function_creators = 1;
```

> Também é possível executar `database/04_triggers.sql` como administrador em vez de alterar essa variável.

### 3. Configurar o ambiente

```bash
cp .env.example .env
```

No Windows (PowerShell), use `Copy-Item .env.example .env`. Depois preencha `DB_USUARIO`, `DB_SENHA` e `SESSION_SECRET`. Para gerar um segredo:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 4. Criar a estrutura e os dados de demonstração

```bash
npm run db:criar
```

```bash
npm run seed
```

> ⚠️ `db:criar` apaga e recria as tabelas.

### 5. Iniciar

```bash
npm run dev
```

Acesse **http://localhost:3000** e entre com a conta de demonstração:

| E-mail | Senha |
|---|---|
| `demo@minhacarteira.dev` | `demonstracao123` |

A conta já vem com cerca de 300 lançamentos distribuídos nos últimos 12 meses, além de orçamentos e registros de auditoria.

### Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia com recarregamento automático (nodemon) |
| `npm start` | Inicia em modo normal |
| `npm run db:criar` | Executa os scripts SQL 01 a 04 |
| `npm run seed` | Cria a conta de demonstração |
| `npm test` | Executa os testes |

### Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `PORT` | Porta HTTP (padrão `3000`) |
| `NODE_ENV` | `development` ou `production` |
| `DB_HOST`, `DB_PORT`, `DB_NOME` | Localização do banco MySQL |
| `DB_USUARIO`, `DB_SENHA` | Credenciais do usuário da aplicação |
| `DB_SSL` | `true` para conexão TLS (bancos em nuvem) |
| `SESSION_SECRET` | Segredo da sessão (mínimo de 32 caracteres) |
| `TRUST_PROXY` | Número de proxies à frente da aplicação |
| `DEMO_EMAIL`, `DEMO_SENHA` | Credenciais da conta criada pelo seed |

## Importação e exportação de CSV

Os arquivos usam separador `;` e codificação UTF-8. O formato de exportação é o mesmo aceito na importação:

```csv
data;descricao;valor;tipo;categoria;conta
05/12/2026;Salário de dezembro;3.500,00;receita;Salário;Carteira
06/12/2026;Supermercado;287,45;despesa;Mercado;Carteira
```

A importação segue um fluxo **ETL**:

1. **Extração:** leitura do arquivo (até 1000 linhas).
2. **Transformação:** validação de datas e valores no formato brasileiro e associação de categoria e conta pelo nome, ignorando acentos e maiúsculas.
3. **Carga:** gravação em lote dentro de uma transação. Se houver qualquer erro, nada é gravado e cada problema é informado com o número da linha.

Um arquivo de exemplo está disponível em [`public/modelo-importacao.csv`](public/modelo-importacao.csv).

## Estrutura do projeto

```
minha-carteira/
├── server.js              Configuração do Express, helmet e sessão
├── routes.js              Rotas e middlewares
├── database/              Scripts SQL (schema, views, procedures, triggers, consultas)
├── scripts/criarBanco.js  Executor dos scripts SQL
├── src/
│   ├── config/            Ambiente, conexão MySQL, sessão e upload
│   ├── models/            Models Sequelize
│   ├── controllers/       Controladores de cada módulo
│   ├── services/          Dashboard (SQL), CSV, importação e formatação
│   ├── middlewares/       Autenticação, CSRF, mensagens e erros
│   ├── seeds/             Dados de demonstração
│   └── views/             Páginas EJS
├── public/                CSS, JavaScript, imagens e CSV de exemplo
├── tests/                 Testes com Jest
└── docs/                  Capturas de tela
```

## Testes

```bash
npm test
```

Os testes cobrem a conversão de valores e datas no formato brasileiro, a leitura e geração de CSV (inclusive a proteção contra CSV injection), a validação da importação e o pré-processamento dos scripts SQL.

## Próximas melhorias

- [ ] Transferências entre contas
- [ ] Lançamentos recorrentes (assinaturas e contas fixas)
- [ ] Metas de economia com projeção de saldo
- [ ] Modo escuro
- [ ] Testes de integração com banco de teste
- [ ] Deploy com MySQL gerenciado

## Autor

**Erick Fabrício Souza dos Santos**

[![GitHub](https://img.shields.io/badge/GitHub-erickfabriciosouza-181717?logo=github)](https://github.com/erickfabriciosouza)

Projeto desenvolvido para portfólio. Sugestões e feedbacks são bem-vindos: abra uma *issue*.

---

Distribuído sob a licença MIT.
