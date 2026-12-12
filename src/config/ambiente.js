// Lê o .env uma única vez e valida o que é obrigatório.
// Os outros arquivos importam daqui, em vez de ler process.env espalhado.
require('dotenv').config({ quiet: true });

const producao = process.env.NODE_ENV === 'production';
const hostBanco = process.env.DB_HOST || 'localhost';

const banco = {
  host: hostBanco,
  porta: Number(process.env.DB_PORT) || 3306,
  nome: process.env.DB_NOME || 'minha_carteira',
  usuario: process.env.DB_USUARIO || '',
  senha: process.env.DB_SENHA || '',
  // Em produção o banco fica em outro servidor: a conexão precisa ser
  // criptografada (TLS). Bancos gerenciados (Aiven, Railway...) exigem isso.
  ssl: process.env.DB_SSL === 'true',
  // O MySQL 8 usa o plugin caching_sha2_password. Sem TLS, ele precisa
  // enviar a chave pública do servidor. Só aceitamos isso no computador
  // local (localhost), onde ninguém está "no meio do caminho".
  permitirChavePublica: !producao && ['localhost', '127.0.0.1'].includes(hostBanco),
};

module.exports = {
  producao,
  porta: Number(process.env.PORT) || 3000,
  banco,
  segredoSessao: process.env.SESSION_SECRET || '',
  proxiesConfiaveis: Number(process.env.TRUST_PROXY ?? (producao ? 1 : 0)),
  fusoHorario: process.env.FUSO_HORARIO || 'America/Bahia',
};
