// Executa os arquivos SQL da pasta database/ na ordem (01 a 04).
// Uso: npm run db:criar
//
// ATENÇÃO: o 01_schema.sql apaga e recria as tabelas. Todos os dados somem.
//
// Por que não usar o sequelize.sync()? Porque aqui o banco é a "fonte da
// verdade": as tabelas, views, procedures e triggers ficam em SQL puro,
// que dá para estudar e rodar direto no MySQL Workbench.

const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { banco } = require('../src/config/ambiente');

const ARQUIVOS = ['01_schema.sql', '02_views.sql', '03_procedures.sql', '04_triggers.sql'];

// O "DELIMITER" é um comando do cliente mysql/Workbench, não do servidor.
// Pela biblioteca mysql2 enviamos o arquivo inteiro de uma vez
// (multipleStatements), então basta remover as linhas DELIMITER e trocar
// o "$$" por ";". O servidor entende o BEGIN ... END sozinho.
function prepararSql(conteudo) {
  return conteudo
    .split('\n')
    .filter((linha) => !/^\s*DELIMITER\s+/i.test(linha))
    .join('\n')
    .replace(/\$\$/g, ';');
}

async function criarBanco() {
  const conexao = await mysql.createConnection({
    host: banco.host,
    port: banco.porta,
    user: banco.usuario,
    password: banco.senha,
    database: banco.nome,
    ssl: banco.ssl ? { rejectUnauthorized: true } : undefined,
    allowPublicKeyRetrieval: banco.permitirChavePublica,
    multipleStatements: true, // liberado só neste script, nunca na aplicação
  });

  try {
    for (const arquivo of ARQUIVOS) {
      const sql = fs.readFileSync(path.join(__dirname, '..', 'database', arquivo), 'utf8');
      await conexao.query(prepararSql(sql));
      console.log(`✔ ${arquivo}`);
    }
    console.log('Banco criado. Agora rode "npm run seed" para ter dados de demonstração.');
  } finally {
    await conexao.end();
  }
}

if (require.main === module) {
  criarBanco().catch((erro) => {
    console.error('Não foi possível criar o banco:', erro.message);
    process.exit(1);
  });
}

module.exports = { prepararSql };
