// Proteção CSRF (Cross-Site Request Forgery) pelo padrão "synchronizer token":
// um código aleatório fica na sessão e precisa voltar em todo formulário POST
// (campo oculto _csrf). Um site malicioso não consegue ler esse código, então
// não consegue enviar formulários em nome do usuário.

const { randomBytes, timingSafeEqual } = require('node:crypto');
const { ErroHttp } = require('./erros');

function fornecerToken(req, res, next) {
  req.session.csrf ||= randomBytes(32).toString('hex');
  res.locals.csrf = req.session.csrf;
  next();
}

function validarToken(req, res, next) {
  const recebido = req.body?._csrf;
  const esperado = req.session.csrf;

  // timingSafeEqual compara em tempo constante (evita ataque de tempo).
  if (typeof recebido === 'string' && /^[a-f0-9]{64}$/.test(recebido) && esperado &&
    timingSafeEqual(Buffer.from(recebido, 'hex'), Buffer.from(esperado, 'hex'))) {
    return next();
  }

  return next(new ErroHttp(403, 'O formulário expirou. Volte, recarregue a página e tente de novo.'));
}

module.exports = { fornecerToken, validarToken };
