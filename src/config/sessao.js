// Sessão guardada no próprio MySQL (tabela "sessoes"), para o login
// continuar valendo mesmo se o servidor reiniciar.

const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const sequelize = require('./banco');
const { producao, segredoSessao } = require('./ambiente');

const NOME_COOKIE = 'carteira.sid';
const DURACAO = 8 * 60 * 60 * 1000; // 8 horas

const store = new SequelizeStore({
  db: sequelize,
  tableName: 'sessoes',
  checkExpirationInterval: 15 * 60 * 1000,
  expiration: DURACAO,
});

function criarSessao() {
  if (segredoSessao.length < 32) {
    throw new Error('Configure SESSION_SECRET com pelo menos 32 caracteres no arquivo .env.');
  }

  return session({
    name: NOME_COOKIE,
    secret: segredoSessao,
    store,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true, // o JavaScript da página não consegue ler o cookie
      sameSite: 'lax', // ajuda contra CSRF
      secure: producao, // em produção, só trafega por HTTPS
      maxAge: DURACAO,
    },
  });
}

module.exports = { criarSessao, store, NOME_COOKIE };
