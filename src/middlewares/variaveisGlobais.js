// Variáveis disponíveis em todas as views.
const { formatar } = require('../services/formatacao');
const { tiposConta, tiposLancamento } = require('../models');

function variaveisGlobais(req, res, next) {
  res.locals.formatar = formatar;
  res.locals.usuario = req.session.usuario || null;
  res.locals.caminhoAtual = req.path;
  res.locals.tiposConta = tiposConta;
  res.locals.tiposLancamento = tiposLancamento;
  res.locals.mensagens = {
    sucesso: req.flash('sucesso'),
    erro: req.flash('erro'),
  };
  next();
}

module.exports = variaveisGlobais;
