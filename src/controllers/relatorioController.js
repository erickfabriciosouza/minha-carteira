const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');
const { gerarCsv } = require('../services/csvService');
const { importarCsv, COLUNAS_OBRIGATORIAS } = require('../services/importacaoService');
const { dataValida, formatar } = require('../services/formatacao');
const { salvarERedirecionar } = require('./ajudantes');

function ultimasAlteracoes(usuarioId) {
  return sequelize.query(
    `SELECT operacao, transacao_id, descricao_anterior, descricao_nova, valor_anterior, valor_novo, registrado_em
     FROM auditoria_transacoes
     WHERE usuario_id = :usuarioId
     ORDER BY registrado_em DESC, id DESC
     LIMIT 15`,
    { replacements: { usuarioId }, type: QueryTypes.SELECT }
  );
}

async function renderizar(req, res, { status = 200, errosImportacao = [] } = {}) {
  const auditoria = await ultimasAlteracoes(req.session.usuario.id);
  res.status(status).render('relatorios', { titulo: 'Relatórios', auditoria, errosImportacao, colunas: COLUNAS_OBRIGATORIAS });
}

exports.pagina = (req, res) => renderizar(req, res);

// Exporta os lançamentos do período em CSV (abre no Excel / Power BI).
exports.exportar = async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const inicio = dataValida(req.query.inicio) ? req.query.inicio : '2000-01-01';
  const fim = dataValida(req.query.fim) ? req.query.fim : '2100-12-31';

  const linhas = await sequelize.query(
    `SELECT t.data_transacao, t.descricao, t.valor, t.tipo, c.nome AS categoria, ct.nome AS conta, t.observacao
     FROM transacoes t
     INNER JOIN categorias c ON c.id = t.categoria_id
     INNER JOIN contas ct    ON ct.id = t.conta_id
     WHERE t.usuario_id = :usuarioId AND t.data_transacao BETWEEN :inicio AND :fim
     ORDER BY t.data_transacao, t.id`,
    { replacements: { usuarioId, inicio, fim }, type: QueryTypes.SELECT }
  );

  // Mesmo formato aceito pela importação: dá para exportar e importar de volta.
  const csv = gerarCsv(
    [
      { titulo: 'data', campo: 'data' },
      { titulo: 'descricao', campo: 'descricao' },
      { titulo: 'valor', campo: 'valor' },
      { titulo: 'tipo', campo: 'tipo' },
      { titulo: 'categoria', campo: 'categoria' },
      { titulo: 'conta', campo: 'conta' },
      { titulo: 'observacao', campo: 'observacao' },
    ],
    linhas.map((linha) => ({
      ...linha,
      data: formatar.data(linha.data_transacao),
      valor: formatar.valorCampo(linha.valor),
    }))
  );

  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.attachment(`lancamentos_${inicio}_a_${fim}.csv`);
  res.send(csv);
};

exports.importar = async (req, res) => {
  if (!req.file) {
    req.flash('erro', 'Escolha um arquivo .csv para importar.');
    return salvarERedirecionar(req, res, '/relatorios');
  }

  const texto = req.file.buffer.toString('utf8');
  const { erros, importados } = await importarCsv(req.session.usuario.id, texto);

  if (erros.length) return renderizar(req, res, { status: 422, errosImportacao: erros.slice(0, 30) });

  req.flash('sucesso', `${importados} lançamento(s) importado(s) com sucesso.`);
  return salvarERedirecionar(req, res, '/transacoes');
};
