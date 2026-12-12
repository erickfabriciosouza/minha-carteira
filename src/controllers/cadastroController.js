const { sequelize, Usuario, Conta } = require('../models');
const { salvarERedirecionar, mensagensDeValidacao } = require('./ajudantes');

exports.formulario = (req, res) => {
  res.render('cadastro', { titulo: 'Criar conta', dados: {}, erros: [] });
};

exports.criar = async (req, res, next) => {
  const { nome, email, senha, confirmacaoSenha } = req.body;
  const dados = { nome: String(nome || '').trim(), email: String(email || '').trim() };
  const erros = [];

  const erroSenha = Usuario.validarSenha(senha);
  if (erroSenha) erros.push(erroSenha);
  if (senha !== confirmacaoSenha) erros.push('As senhas não conferem.');
  if (erros.length) return res.status(422).render('cadastro', { titulo: 'Criar conta', dados, erros });

  try {
    const senhaHash = await Usuario.gerarHash(senha);

    // Tudo numa transação: se a criação das categorias falhar,
    // o usuário também não é criado (ROLLBACK automático).
    const usuario = await sequelize.transaction(async (transacao) => {
      const novo = await Usuario.create({ ...dados, senhaHash }, { transaction: transacao });
      await sequelize.query('CALL sp_criar_categorias_padrao(:id)', {
        replacements: { id: novo.id },
        transaction: transacao,
      });
      await Conta.create({ usuarioId: novo.id, nome: 'Carteira', tipo: 'carteira', saldoInicial: 0 }, { transaction: transacao });
      return novo;
    });

    // Sessão nova a cada login: evita "fixação de sessão".
    return req.session.regenerate((erro) => {
      if (erro) return next(erro);
      req.session.usuario = { id: usuario.id, nome: usuario.nome, email: usuario.email };
      req.flash('sucesso', 'Conta criada! Já deixamos algumas categorias prontas para você.');
      return salvarERedirecionar(req, res, '/dashboard');
    });
  } catch (erro) {
    const mensagens = mensagensDeValidacao(erro);
    if (!mensagens) throw erro;
    return res.status(422).render('cadastro', { titulo: 'Criar conta', dados, erros: mensagens });
  }
};
