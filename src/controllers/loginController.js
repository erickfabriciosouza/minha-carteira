const { Usuario } = require('../models');
const { NOME_COOKIE } = require('../config/sessao');
const { salvarERedirecionar } = require('./ajudantes');

exports.formulario = (req, res) => {
  res.render('login', { titulo: 'Entrar', email: '' });
};

exports.entrar = async (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const usuario = email ? await Usuario.findOne({ where: { email } }) : null;
  const senhaCorreta = usuario ? await usuario.conferirSenha(req.body.senha) : false;

  // A mesma mensagem para e-mail inexistente e senha errada:
  // assim não revelamos quais e-mails têm conta.
  if (!senhaCorreta) {
    res.locals.mensagens.erro.push('E-mail ou senha incorretos.');
    return res.status(401).render('login', { titulo: 'Entrar', email });
  }

  return req.session.regenerate((erro) => {
    if (erro) return next(erro);
    req.session.usuario = { id: usuario.id, nome: usuario.nome, email: usuario.email };
    return salvarERedirecionar(req, res, '/dashboard');
  });
};

exports.sair = (req, res) => {
  req.session.destroy(() => {
    res.clearCookie(NOME_COOKIE);
    res.redirect('/login');
  });
};
