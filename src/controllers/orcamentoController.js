const { QueryTypes } = require('sequelize');
const { sequelize, Categoria, Orcamento } = require('../models');
const { converterValor, lerAnoMes } = require('../services/formatacao');
const { salvarERedirecionar, mensagensDeValidacao, lerId } = require('./ajudantes');

exports.listar = async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const { ano, mes } = lerAnoMes(req.query);

  const [orcamentos, categorias] = await Promise.all([
    sequelize.query(
      `SELECT orcamento_id AS id, categoria, cor, valor_limite, realizado, percentual, situacao
       FROM vw_orcamento_realizado
       WHERE usuario_id = :usuarioId AND ano = :ano AND mes = :mes
       ORDER BY percentual DESC`,
      { replacements: { usuarioId, ano, mes }, type: QueryTypes.SELECT }
    ),
    Categoria.findAll({ where: { usuarioId, tipo: 'despesa' }, order: [['nome', 'ASC']] }),
  ]);

  const totais = orcamentos.reduce(
    (soma, item) => ({ limite: soma.limite + Number(item.valor_limite), realizado: soma.realizado + Number(item.realizado) }),
    { limite: 0, realizado: 0 }
  );

  res.render('orcamentos', { titulo: 'Orçamentos', ano, mes, orcamentos, categorias, totais });
};

// Cria ou atualiza o limite da categoria no mês (um "upsert"):
// se já existir (UNIQUE usuario+categoria+ano+mês), só troca o valor.
exports.salvar = async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const { ano, mes } = lerAnoMes(req.body);
  const categoriaId = lerId(req.body.categoriaId);
  const valorLimite = converterValor(req.body.valorLimite);
  const voltar = `/orcamentos?ano=${ano}&mes=${mes}`;

  const categoria = categoriaId ? await Categoria.findOne({ where: { id: categoriaId, usuarioId, tipo: 'despesa' } }) : null;
  if (!categoria || valorLimite === null || valorLimite <= 0) {
    req.flash('erro', 'Escolha uma categoria de despesa e informe um limite maior que zero.');
    return salvarERedirecionar(req, res, voltar);
  }

  try {
    const [orcamento, criado] = await Orcamento.findOrCreate({
      where: { usuarioId, categoriaId, ano, mes },
      defaults: { valorLimite },
    });
    if (!criado) await orcamento.update({ valorLimite });
    req.flash('sucesso', criado ? 'Orçamento criado.' : 'Limite do orçamento atualizado.');
  } catch (erro) {
    const mensagens = mensagensDeValidacao(erro);
    if (!mensagens) throw erro;
    req.flash('erro', mensagens.join(' '));
  }
  return salvarERedirecionar(req, res, voltar);
};

// Copia os orçamentos do mês anterior para o mês escolhido.
// INSERT ... SELECT: tudo feito pelo banco em um único comando.
// INSERT IGNORE pula as categorias que já têm orçamento no mês (UNIQUE).
exports.copiarMesAnterior = async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const { ano, mes } = lerAnoMes(req.body);
  const anterior = mes === 1 ? { ano: ano - 1, mes: 12 } : { ano, mes: mes - 1 };

  // Com QueryTypes.INSERT o Sequelize devolve [id inserido, linhas afetadas].
  const [, copiados] = await sequelize.query(
    `INSERT IGNORE INTO orcamentos (usuario_id, categoria_id, ano, mes, valor_limite)
     SELECT usuario_id, categoria_id, :ano, :mes, valor_limite
     FROM orcamentos
     WHERE usuario_id = :usuarioId AND ano = :anoAnterior AND mes = :mesAnterior`,
    { replacements: { usuarioId, ano, mes, anoAnterior: anterior.ano, mesAnterior: anterior.mes }, type: QueryTypes.INSERT }
  );

  req.flash('sucesso', `${copiados || 0} orçamento(s) copiado(s) do mês anterior.`);
  salvarERedirecionar(req, res, `/orcamentos?ano=${ano}&mes=${mes}`);
};

exports.excluir = async (req, res) => {
  const id = lerId(req.params.id);
  const orcamento = id ? await Orcamento.findOne({ where: { id, usuarioId: req.session.usuario.id } }) : null;
  const voltar = orcamento ? `/orcamentos?ano=${orcamento.ano}&mes=${orcamento.mes}` : '/orcamentos';
  if (orcamento) {
    await orcamento.destroy();
    req.flash('sucesso', 'Orçamento excluído.');
  }
  salvarERedirecionar(req, res, voltar);
};
