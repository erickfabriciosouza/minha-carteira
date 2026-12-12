const { Op } = require('sequelize');
const { Transacao, Categoria, Conta } = require('../models');
const { converterValor, dataValida, hojeIso } = require('../services/formatacao');
const { ErroHttp } = require('../middlewares/erros');
const { salvarERedirecionar, mensagensDeValidacao, lerId } = require('./ajudantes');

const POR_PAGINA = 20;

// IMPORTANTE: toda consulta filtra por usuarioId. Sem isso, alguém poderia
// trocar o id na URL e ver o lançamento de outra pessoa (falha IDOR).
async function buscarDoUsuario(req) {
  const id = lerId(req.params.id);
  const transacao = id ? await Transacao.findOne({ where: { id, usuarioId: req.session.usuario.id } }) : null;
  if (!transacao) throw new ErroHttp(404, 'Lançamento não encontrado.');
  return transacao;
}

async function opcoesDoFormulario(usuarioId) {
  const [categorias, contas] = await Promise.all([
    Categoria.findAll({ where: { usuarioId }, order: [['tipo', 'ASC'], ['nome', 'ASC']] }),
    Conta.findAll({ where: { usuarioId, ativa: true }, order: [['nome', 'ASC']] }),
  ]);
  return { categorias, contas };
}

// Lê os filtros da URL e monta o WHERE do Sequelize.
function montarFiltros(consulta, usuarioId) {
  const filtros = {
    inicio: dataValida(consulta.inicio) ? consulta.inicio : '',
    fim: dataValida(consulta.fim) ? consulta.fim : '',
    tipo: ['receita', 'despesa'].includes(consulta.tipo) ? consulta.tipo : '',
    categoria: lerId(consulta.categoria) || '',
    conta: lerId(consulta.conta) || '',
    busca: String(consulta.busca || '').trim().slice(0, 60),
  };

  const where = { usuarioId };
  if (filtros.inicio && filtros.fim) where.dataTransacao = { [Op.between]: [filtros.inicio, filtros.fim] };
  else if (filtros.inicio) where.dataTransacao = { [Op.gte]: filtros.inicio };
  else if (filtros.fim) where.dataTransacao = { [Op.lte]: filtros.fim };
  if (filtros.tipo) where.tipo = filtros.tipo;
  if (filtros.categoria) where.categoriaId = filtros.categoria;
  if (filtros.conta) where.contaId = filtros.conta;
  // Op.substring gera LIKE '%texto%' com o valor escapado.
  if (filtros.busca) where.descricao = { [Op.substring]: filtros.busca };

  return { filtros, where };
}

function lerFormulario(corpo) {
  return {
    tipo: corpo.tipo,
    descricao: String(corpo.descricao || '').trim(),
    valor: converterValor(corpo.valor),
    dataTransacao: dataValida(corpo.dataTransacao) ? corpo.dataTransacao : null,
    categoriaId: lerId(corpo.categoriaId),
    contaId: lerId(corpo.contaId),
    observacao: String(corpo.observacao || '').trim() || null,
  };
}

function validarFormulario(dados) {
  const erros = [];
  if (dados.valor === null || dados.valor <= 0) erros.push('Informe um valor maior que zero (ex.: 1.250,90).');
  if (!dados.dataTransacao) erros.push('Informe uma data válida.');
  if (!dados.categoriaId) erros.push('Escolha uma categoria.');
  if (!dados.contaId) erros.push('Escolha uma conta.');
  return erros;
}

exports.listar = async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const { filtros, where } = montarFiltros(req.query, usuarioId);
  const pagina = Math.max(1, Number.parseInt(req.query.pagina, 10) || 1);

  const [{ rows: transacoes, count: total }, totaisPorTipo, opcoes] = await Promise.all([
    Transacao.findAndCountAll({
      where,
      include: [
        { model: Categoria, as: 'categoria', attributes: ['nome', 'cor'] },
        { model: Conta, as: 'conta', attributes: ['nome'] },
      ],
      order: [['dataTransacao', 'DESC'], ['id', 'DESC']],
      limit: POR_PAGINA,
      offset: (pagina - 1) * POR_PAGINA,
    }),
    // Soma por tipo respeitando os mesmos filtros (GROUP BY tipo).
    Transacao.findAll({
      where,
      attributes: ['tipo', [Transacao.sequelize.fn('SUM', Transacao.sequelize.col('valor')), 'total']],
      group: ['tipo'],
      raw: true,
    }),
    opcoesDoFormulario(usuarioId),
  ]);

  const totais = { receita: 0, despesa: 0 };
  for (const linha of totaisPorTipo) totais[linha.tipo] = Number(linha.total);

  // Monta a URL das páginas mantendo os filtros escolhidos.
  const parametros = new URLSearchParams(Object.entries(filtros).filter(([, valor]) => valor !== ''));

  res.render('transacoes/lista', {
    titulo: 'Lançamentos',
    transacoes,
    filtros,
    totais,
    ...opcoes,
    paginacao: { pagina, totalPaginas: Math.max(1, Math.ceil(total / POR_PAGINA)), total, parametros: parametros.toString() },
  });
};

exports.novo = async (req, res) => {
  const opcoes = await opcoesDoFormulario(req.session.usuario.id);
  const tipo = req.query.tipo === 'receita' ? 'receita' : 'despesa';
  res.render('transacoes/formulario', {
    titulo: 'Novo lançamento',
    transacao: { tipo, dataTransacao: hojeIso() },
    acao: '/transacoes',
    erros: [],
    ...opcoes,
  });
};

exports.criar = async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const dados = lerFormulario(req.body);
  const erros = validarFormulario(dados);

  if (!erros.length) {
    try {
      await Transacao.create({ ...dados, usuarioId });
      req.flash('sucesso', 'Lançamento registrado.');
      return salvarERedirecionar(req, res, '/transacoes');
    } catch (erro) {
      const mensagens = mensagensDeValidacao(erro);
      if (!mensagens) throw erro;
      erros.push(...mensagens);
    }
  }

  const opcoes = await opcoesDoFormulario(usuarioId);
  return res.status(422).render('transacoes/formulario', {
    titulo: 'Novo lançamento', transacao: dados, acao: '/transacoes', erros, ...opcoes,
  });
};

exports.editar = async (req, res) => {
  const transacao = await buscarDoUsuario(req);
  const opcoes = await opcoesDoFormulario(req.session.usuario.id);
  res.render('transacoes/formulario', {
    titulo: 'Editar lançamento', transacao, acao: `/transacoes/${transacao.id}`, erros: [], ...opcoes,
  });
};

exports.atualizar = async (req, res) => {
  const transacao = await buscarDoUsuario(req);
  const dados = lerFormulario(req.body);
  const erros = validarFormulario(dados);

  if (!erros.length) {
    try {
      await transacao.update(dados);
      req.flash('sucesso', 'Lançamento atualizado.');
      return salvarERedirecionar(req, res, '/transacoes');
    } catch (erro) {
      const mensagens = mensagensDeValidacao(erro);
      if (!mensagens) throw erro;
      erros.push(...mensagens);
    }
  }

  const opcoes = await opcoesDoFormulario(req.session.usuario.id);
  return res.status(422).render('transacoes/formulario', {
    titulo: 'Editar lançamento', transacao: { ...dados, id: transacao.id }, acao: `/transacoes/${transacao.id}`, erros, ...opcoes,
  });
};

exports.excluir = async (req, res) => {
  const transacao = await buscarDoUsuario(req);
  await transacao.destroy();
  req.flash('sucesso', 'Lançamento excluído.');
  salvarERedirecionar(req, res, '/transacoes');
};
