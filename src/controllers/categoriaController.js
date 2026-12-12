const { QueryTypes } = require('sequelize');
const { sequelize, Categoria } = require('../models');
const { ErroHttp } = require('../middlewares/erros');
const { salvarERedirecionar, mensagensDeValidacao, lerId } = require('./ajudantes');

async function buscarDoUsuario(req) {
  const id = lerId(req.params.id);
  const categoria = id ? await Categoria.findOne({ where: { id, usuarioId: req.session.usuario.id } }) : null;
  if (!categoria) throw new ErroHttp(404, 'Categoria não encontrada.');
  return categoria;
}

// Lista as categorias com a quantidade de lançamentos de cada uma
// (LEFT JOIN + COUNT: categoria sem uso aparece com 0).
function listarComUso(usuarioId) {
  return sequelize.query(
    `SELECT c.id, c.nome, c.tipo, c.cor, COUNT(t.id) AS lancamentos, COALESCE(SUM(t.valor), 0) AS total
     FROM categorias c
     LEFT JOIN transacoes t ON t.categoria_id = c.id
     WHERE c.usuario_id = :usuarioId
     GROUP BY c.id, c.nome, c.tipo, c.cor
     ORDER BY c.tipo DESC, c.nome`,
    { replacements: { usuarioId }, type: QueryTypes.SELECT }
  );
}

async function renderizar(req, res, { status = 200, erros = [], dados = {}, edicao = null } = {}) {
  const categorias = await listarComUso(req.session.usuario.id);
  res.status(status).render('categorias', { titulo: 'Categorias', categorias, erros, dados, edicao });
}

function lerFormulario(corpo) {
  return { nome: String(corpo.nome || '').trim(), tipo: corpo.tipo, cor: String(corpo.cor || '#64748b').toLowerCase() };
}

exports.listar = (req, res) => renderizar(req, res);

exports.editar = async (req, res) => {
  const categoria = await buscarDoUsuario(req);
  await renderizar(req, res, { dados: categoria.get({ plain: true }), edicao: categoria.id });
};

exports.criar = async (req, res) => {
  const dados = lerFormulario(req.body);
  try {
    await Categoria.create({ ...dados, usuarioId: req.session.usuario.id });
    req.flash('sucesso', 'Categoria criada.');
    return salvarERedirecionar(req, res, '/categorias');
  } catch (erro) {
    const mensagens = mensagensDeValidacao(erro);
    if (!mensagens) throw erro;
    return renderizar(req, res, { status: 422, erros: mensagens, dados });
  }
};

exports.atualizar = async (req, res) => {
  const categoria = await buscarDoUsuario(req);
  const dados = lerFormulario(req.body);
  // O tipo não muda depois de criada: os lançamentos antigos ficariam
  // incoerentes (o trigger do banco também barraria).
  delete dados.tipo;
  try {
    await categoria.update(dados);
    req.flash('sucesso', 'Categoria atualizada.');
    return salvarERedirecionar(req, res, '/categorias');
  } catch (erro) {
    const mensagens = mensagensDeValidacao(erro);
    if (!mensagens) throw erro;
    return renderizar(req, res, { status: 422, erros: mensagens, dados: { ...dados, tipo: categoria.tipo }, edicao: categoria.id });
  }
};

exports.excluir = async (req, res) => {
  const categoria = await buscarDoUsuario(req);
  try {
    await categoria.destroy();
    req.flash('sucesso', 'Categoria excluída.');
  } catch (erro) {
    if (erro.original?.errno !== 1451) throw erro;
    req.flash('erro', 'Esta categoria tem lançamentos e não pode ser excluída.');
  }
  salvarERedirecionar(req, res, '/categorias');
};
