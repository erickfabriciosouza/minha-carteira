const { sequelize, Usuario } = require('../models');
const { NOME_COOKIE } = require('../config/sessao');
const { salvarERedirecionar } = require('./ajudantes');

exports.pagina = (req, res) => {
  res.render('perfil', { titulo: 'Meu perfil', erros: [] });
};

exports.alterarSenha = async (req, res) => {
  const usuario = await Usuario.findByPk(req.session.usuario.id);
  const { senhaAtual, novaSenha, confirmacaoSenha } = req.body;
  const erros = [];

  if (!(await usuario.conferirSenha(senhaAtual))) erros.push('A senha atual está incorreta.');
  const erroSenha = Usuario.validarSenha(novaSenha);
  if (erroSenha) erros.push(erroSenha);
  if (novaSenha !== confirmacaoSenha) erros.push('As senhas novas não conferem.');
  if (erros.length) return res.status(422).render('perfil', { titulo: 'Meu perfil', erros });

  await usuario.update({ senhaHash: await Usuario.gerarHash(novaSenha) });
  req.flash('sucesso', 'Senha alterada.');
  return salvarERedirecionar(req, res, '/perfil');
};

// Exclusão definitiva da conta e de todos os dados (LGPD).
// Quem apaga tudo, na ordem certa e dentro de uma transação, é a
// stored procedure sp_excluir_usuario (database/03_procedures.sql).
exports.excluirConta = async (req, res) => {
  const usuario = await Usuario.findByPk(req.session.usuario.id);
  if (!(await usuario.conferirSenha(req.body.senha))) {
    return res.status(422).render('perfil', { titulo: 'Meu perfil', erros: ['Senha incorreta. A conta não foi excluída.'] });
  }

  await sequelize.query('CALL sp_excluir_usuario(:id)', { replacements: { id: usuario.id } });
  return req.session.destroy(() => {
    res.clearCookie(NOME_COOKIE);
    res.redirect('/');
  });
};
