const { montarDashboard } = require('../services/dashboardService');
const { lerAnoMes } = require('../services/formatacao');

// A página só monta a "casca". Os números chegam pelo /api/dashboard,
// chamado pelo public/js/dashboard.js quando o usuário troca o mês.
exports.pagina = (req, res) => {
  const { ano, mes } = lerAnoMes(req.query);
  res.render('dashboard', { titulo: 'Dashboard', ano, mes });
};

exports.dados = async (req, res) => {
  const { ano, mes } = lerAnoMes(req.query);
  const dados = await montarDashboard(req.session.usuario.id, ano, mes);
  res.json(dados);
};
