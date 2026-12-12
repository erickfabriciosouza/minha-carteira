const { QueryTypes } = require('sequelize');
const { sequelize, Conta } = require('../models');
const { converterValor } = require('../services/formatacao');
const { ErroHttp } = require('../middlewares/erros');
const { salvarERedirecionar, mensagensDeValidacao, lerId } = require('./ajudantes');

async function buscarDoUsuario(req) {
  const id = lerId(req.params.id);
  const conta = id ? await Conta.findOne({ where: { id, usuarioId: req.session.usuario.id } }) : null;
  if (!conta) throw new ErroHttp(404, 'Conta não encontrada.');
  return conta;
}

// O saldo vem da view vw_saldo_contas (calculado no banco).
function listarComSaldo(usuarioId) {
  return sequelize.query(
    `SELECT conta_id AS id, nome, tipo, ativa, saldo_inicial, total_receitas, total_despesas, saldo_atual
     FROM vw_saldo_contas WHERE usuario_id = :usuarioId ORDER BY ativa DESC, nome`,
    { replacements: { usuarioId }, type: QueryTypes.SELECT }
  );
}

async function renderizar(req, res, { status = 200, erros = [], dados = {}, edicao = null } = {}) {
  const contas = await listarComSaldo(req.session.usuario.id);
  res.status(status).render('contas', { titulo: 'Contas', contas, erros, dados, edicao });
}

function lerFormulario(corpo) {
  return {
    nome: String(corpo.nome || '').trim(),
    tipo: corpo.tipo,
    saldoInicial: converterValor(corpo.saldoInicial || '0'),
  };
}

exports.listar = (req, res) => renderizar(req, res);

exports.editar = async (req, res) => {
  const conta = await buscarDoUsuario(req);
  await renderizar(req, res, { dados: conta.get({ plain: true }), edicao: conta.id });
};

exports.criar = async (req, res) => {
  const dados = lerFormulario(req.body);
  if (dados.saldoInicial === null) return renderizar(req, res, { status: 422, erros: ['Saldo inicial inválido.'], dados });
  try {
    await Conta.create({ ...dados, usuarioId: req.session.usuario.id });
    req.flash('sucesso', 'Conta criada.');
    return salvarERedirecionar(req, res, '/contas');
  } catch (erro) {
    const mensagens = mensagensDeValidacao(erro);
    if (!mensagens) throw erro;
    return renderizar(req, res, { status: 422, erros: mensagens, dados });
  }
};

exports.atualizar = async (req, res) => {
  const conta = await buscarDoUsuario(req);
  const dados = lerFormulario(req.body);
  if (dados.saldoInicial === null) return renderizar(req, res, { status: 422, erros: ['Saldo inicial inválido.'], dados, edicao: conta.id });
  try {
    await conta.update(dados);
    req.flash('sucesso', 'Conta atualizada.');
    return salvarERedirecionar(req, res, '/contas');
  } catch (erro) {
    const mensagens = mensagensDeValidacao(erro);
    if (!mensagens) throw erro;
    return renderizar(req, res, { status: 422, erros: mensagens, dados, edicao: conta.id });
  }
};

// Ativar/desativar: a conta some dos formulários, mas o histórico continua.
exports.alternar = async (req, res) => {
  const conta = await buscarDoUsuario(req);
  await conta.update({ ativa: !conta.ativa });
  req.flash('sucesso', conta.ativa ? 'Conta reativada.' : 'Conta desativada.');
  salvarERedirecionar(req, res, '/contas');
};

exports.excluir = async (req, res) => {
  const conta = await buscarDoUsuario(req);
  try {
    await conta.destroy();
    req.flash('sucesso', 'Conta excluída.');
  } catch (erro) {
    // Erro 1451 = a FOREIGN KEY (ON DELETE RESTRICT) impediu a exclusão.
    if (erro.original?.errno !== 1451) throw erro;
    req.flash('erro', 'Esta conta tem lançamentos e não pode ser excluída. Você pode desativá-la.');
  }
  salvarERedirecionar(req, res, '/contas');
};
