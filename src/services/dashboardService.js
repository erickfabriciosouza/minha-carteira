// Consultas do dashboard em SQL puro (sequelize.query).
//
// Por que SQL puro aqui e Sequelize no resto? O CRUD (criar, listar,
// editar, excluir) fica mais simples com o ORM. Já os relatórios usam
// CTE, window functions, views e procedure, que ficam mais claros (e mais
// fáceis de testar no Workbench) escritos direto em SQL.
//
// SEGURANÇA: os valores NUNCA são colados na string do SQL. Usamos
// "replacements" (:usuario, :inicio...): o driver escapa cada valor e
// isso impede SQL Injection.

const { QueryTypes } = require('sequelize');
const sequelize = require('../config/banco');
const { periodoDoMes } = require('./formatacao');

function selecionar(sql, replacements) {
  return sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
}

// KPIs do mês, calculados pela stored procedure sp_resumo_periodo.
async function buscarIndicadores(usuario, inicio, fim) {
  const resultado = await sequelize.query('CALL sp_resumo_periodo(:usuario, :inicio, :fim)', {
    replacements: { usuario, inicio, fim },
  });
  // O CALL devolve as linhas do SELECT da procedure.
  const linha = resultado[0] || {};
  return {
    receitas: Number(linha.receitas) || 0,
    despesas: Number(linha.despesas) || 0,
    saldo: Number(linha.saldo) || 0,
    taxaPoupanca: linha.taxa_poupanca === null ? null : Number(linha.taxa_poupanca),
    ticketMedio: linha.ticket_medio_despesa === null ? null : Number(linha.ticket_medio_despesa),
    quantidade: Number(linha.quantidade) || 0,
  };
}

// Últimos 12 meses até o mês escolhido.
// CTE recursiva gera a lista de meses (para não "sumir" mês sem lançamento),
// e as window functions calculam acumulado e variação.
function buscarEvolucao(usuario, inicioMes) {
  return selecionar(
    `WITH RECURSIVE meses AS (
       SELECT DATE_SUB(:inicioMes, INTERVAL 11 MONTH) AS inicio_mes
       UNION ALL
       SELECT DATE_ADD(inicio_mes, INTERVAL 1 MONTH) FROM meses WHERE inicio_mes < :inicioMes
     ),
     resumo AS (
       SELECT DATE_FORMAT(m.inicio_mes, '%Y-%m') AS ano_mes,
              COALESCE(r.receitas, 0) AS receitas,
              COALESCE(r.despesas, 0) AS despesas,
              COALESCE(r.saldo, 0)    AS saldo
       FROM meses m
       LEFT JOIN vw_resumo_mensal r
         ON r.ano_mes = DATE_FORMAT(m.inicio_mes, '%Y-%m') AND r.usuario_id = :usuario
     )
     SELECT ano_mes, receitas, despesas, saldo,
            SUM(saldo) OVER (ORDER BY ano_mes) AS saldo_acumulado,
            ROUND((despesas - LAG(despesas) OVER (ORDER BY ano_mes))
                  / NULLIF(LAG(despesas) OVER (ORDER BY ano_mes), 0) * 100, 1) AS variacao_despesas
     FROM resumo
     ORDER BY ano_mes`,
    { usuario, inicioMes }
  );
}

// Despesas do mês por categoria, com ranking e participação (%).
function buscarDespesasPorCategoria(usuario, anoMes) {
  return selecionar(
    `SELECT categoria, cor, total, quantidade,
            RANK() OVER (ORDER BY total DESC) AS posicao,
            ROUND(total / SUM(total) OVER () * 100, 1) AS participacao
     FROM vw_despesas_categoria_mes
     WHERE usuario_id = :usuario AND ano_mes = :anoMes
     ORDER BY total DESC`,
    { usuario, anoMes }
  );
}

function buscarOrcamentos(usuario, ano, mes) {
  return selecionar(
    `SELECT categoria, cor, valor_limite, realizado, percentual, situacao
     FROM vw_orcamento_realizado
     WHERE usuario_id = :usuario AND ano = :ano AND mes = :mes
     ORDER BY percentual DESC`,
    { usuario, ano, mes }
  );
}

function buscarSaldoContas(usuario) {
  return selecionar(
    `SELECT nome, tipo, saldo_atual
     FROM vw_saldo_contas
     WHERE usuario_id = :usuario AND ativa = 1
     ORDER BY saldo_atual DESC`,
    { usuario }
  );
}

function buscarMaioresDespesas(usuario, inicio, fim) {
  return selecionar(
    `SELECT t.descricao, t.valor, t.data_transacao, c.nome AS categoria
     FROM transacoes t
     INNER JOIN categorias c ON c.id = t.categoria_id
     WHERE t.usuario_id = :usuario AND t.tipo = 'despesa'
       AND t.data_transacao BETWEEN :inicio AND :fim
     ORDER BY t.valor DESC
     LIMIT 5`,
    { usuario, inicio, fim }
  );
}

// Junta tudo o que o dashboard precisa. As consultas são independentes,
// então rodam em paralelo com Promise.all.
async function montarDashboard(usuario, ano, mes) {
  const { inicio, fim } = periodoDoMes(ano, mes);
  const anoMes = inicio.slice(0, 7);

  const [indicadores, evolucao, categorias, orcamentos, contas, maioresDespesas] = await Promise.all([
    buscarIndicadores(usuario, inicio, fim),
    buscarEvolucao(usuario, inicio),
    buscarDespesasPorCategoria(usuario, anoMes),
    buscarOrcamentos(usuario, ano, mes),
    buscarSaldoContas(usuario),
    buscarMaioresDespesas(usuario, inicio, fim),
  ]);

  const mesAtual = evolucao[evolucao.length - 1];
  indicadores.variacaoDespesas = mesAtual ? mesAtual.variacao_despesas : null;
  // Soma em centavos (inteiros) para evitar erro de arredondamento do JavaScript.
  const centavos = contas.reduce((soma, conta) => soma + Math.round(Number(conta.saldo_atual) * 100), 0);
  indicadores.saldoContas = centavos / 100;

  return { periodo: { ano, mes, inicio, fim }, indicadores, evolucao, categorias, orcamentos, contas, maioresDespesas };
}

module.exports = { montarDashboard };
