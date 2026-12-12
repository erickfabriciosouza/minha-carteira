// Conexão com o MySQL via Sequelize (driver mysql2).
// As tabelas NÃO são criadas pelo Sequelize: elas vêm dos scripts SQL da
// pasta database/ (npm run db:criar). Aqui só nos conectamos a elas.

const { Sequelize } = require('sequelize');
const { banco } = require('./ambiente');

if (!banco.usuario) {
  throw new Error('Defina DB_USUARIO, DB_SENHA e DB_NOME no arquivo .env.');
}

const sequelize = new Sequelize(banco.nome, banco.usuario, banco.senha, {
  host: banco.host,
  port: banco.porta,
  dialect: 'mysql',
  logging: false,
  timezone: '-03:00', // horário de Brasília para os campos DATETIME
  dialectOptions: {
    // DECIMAL volta como número (e não como texto "123.45").
    decimalNumbers: true,
    ssl: banco.ssl ? { rejectUnauthorized: true } : undefined,
    allowPublicKeyRetrieval: banco.permitirChavePublica,
  },
  // Pool: reaproveita conexões abertas em vez de abrir uma por requisição.
  pool: { max: 5, min: 0, idle: 10000 },
  define: {
    underscored: true, // usuarioId no JS vira usuario_id no banco
    createdAt: 'criado_em',
    updatedAt: 'atualizado_em',
  },
});

module.exports = sequelize;
