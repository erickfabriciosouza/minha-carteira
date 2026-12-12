// Importação de lançamentos a partir de um CSV (um pequeno ETL):
//   Extract   -> ler o arquivo (csvService.lerCsv)
//   Transform -> validar e converter cada linha (datas, valores, nomes)
//   Load      -> gravar tudo no MySQL dentro de UMA transação
//
// Se qualquer linha tiver erro, nada é gravado (tudo ou nada). Assim o
// usuário não fica com metade de um extrato importado.

const { sequelize, Conta, Categoria, Transacao } = require('../models');
const { lerCsv } = require('./csvService');
const { converterValor, converterDataBr } = require('./formatacao');

const COLUNAS_OBRIGATORIAS = ['data', 'descricao', 'valor', 'tipo', 'categoria', 'conta'];
const LIMITE_LINHAS = 1000;

// Compara nomes ignorando maiúsculas, acentos e espaços nas pontas.
function normalizar(texto) {
  return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}

// Valida as linhas e devolve os lançamentos prontos para gravar (ou os erros).
// Fica separado do banco para dar para testar com o Jest.
function validarRegistros(registros, categorias, contas) {
  const erros = [];
  const lancamentos = [];

  const mapaCategorias = new Map(categorias.map((c) => [`${c.tipo}|${normalizar(c.nome)}`, c]));
  const mapaContas = new Map(contas.map((c) => [normalizar(c.nome), c]));

  for (const registro of registros) {
    const errosDaLinha = [];
    const tipo = normalizar(registro.tipo);
    const data = converterDataBr(registro.data);
    const valor = converterValor(registro.valor);
    const descricao = String(registro.descricao || '').trim();

    if (!data) errosDaLinha.push('data inválida (use DD/MM/AAAA)');
    if (valor === null || valor <= 0) errosDaLinha.push('valor inválido');
    if (descricao.length < 2 || descricao.length > 120) errosDaLinha.push('descrição deve ter de 2 a 120 caracteres');
    if (!['receita', 'despesa'].includes(tipo)) errosDaLinha.push('tipo deve ser receita ou despesa');

    const categoria = mapaCategorias.get(`${tipo}|${normalizar(registro.categoria)}`);
    if (!categoria) errosDaLinha.push(`categoria "${registro.categoria}" não encontrada para ${tipo || 'este tipo'}`);

    const conta = mapaContas.get(normalizar(registro.conta));
    if (!conta) errosDaLinha.push(`conta "${registro.conta}" não encontrada`);

    if (errosDaLinha.length) {
      erros.push(`Linha ${registro.linha}: ${errosDaLinha.join('; ')}.`);
    } else {
      lancamentos.push({ tipo, descricao, valor, dataTransacao: data, categoriaId: categoria.id, contaId: conta.id });
    }
  }

  return { erros, lancamentos };
}

async function importarCsv(usuarioId, textoCsv) {
  const { cabecalho, registros } = lerCsv(textoCsv);

  const faltando = COLUNAS_OBRIGATORIAS.filter((coluna) => !cabecalho.includes(coluna));
  if (faltando.length) return { erros: [`Colunas ausentes no cabeçalho: ${faltando.join(', ')}.`], importados: 0 };
  if (!registros.length) return { erros: ['O arquivo não tem lançamentos.'], importados: 0 };
  if (registros.length > LIMITE_LINHAS) return { erros: [`Envie no máximo ${LIMITE_LINHAS} linhas por arquivo.`], importados: 0 };

  const [categorias, contas] = await Promise.all([
    Categoria.findAll({ where: { usuarioId }, raw: true }),
    Conta.findAll({ where: { usuarioId, ativa: true }, raw: true }),
  ]);

  const { erros, lancamentos } = validarRegistros(registros, categorias, contas);
  if (erros.length) return { erros, importados: 0 };

  // Transação gerenciada: se der erro no meio, o Sequelize faz ROLLBACK.
  await sequelize.transaction(async (transacao) => {
    await Transacao.bulkCreate(
      lancamentos.map((lancamento) => ({ ...lancamento, usuarioId })),
      { transaction: transacao, validate: true }
    );
  });

  return { erros: [], importados: lancamentos.length };
}

module.exports = { importarCsv, validarRegistros, normalizar, COLUNAS_OBRIGATORIAS };
