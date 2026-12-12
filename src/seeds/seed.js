// Cria um usuário de demonstração com 12 meses de lançamentos.
// Uso: npm run seed   (rode antes o "npm run db:criar")
//
// Os valores são "aleatórios", mas com uma semente fixa: toda vez que rodar,
// os mesmos dados são gerados. Isso facilita conferir as consultas do
// database/05_consultas_analiticas.sql.

const { sequelize, Usuario, Conta, Categoria, Transacao, Orcamento } = require('../models');

const EMAIL = (process.env.DEMO_EMAIL || 'demo@minhacarteira.dev').toLowerCase();
const SENHA = process.env.DEMO_SENHA || 'demonstracao123';

// Gerador pseudoaleatório simples (mulberry32) com semente fixa.
function criarAleatorio(semente) {
  let estado = semente;
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const aleatorio = criarAleatorio(2026);
const entre = (minimo, maximo) => Math.round((minimo + aleatorio() * (maximo - minimo)) * 100) / 100;
const inteiroEntre = (minimo, maximo) => Math.floor(minimo + aleatorio() * (maximo - minimo + 1));
const escolher = (lista) => lista[Math.floor(aleatorio() * lista.length)];

function dataIso(ano, mes, dia) {
  const ultimoDia = new Date(ano, mes, 0).getDate();
  return `${ano}-${String(mes).padStart(2, '0')}-${String(Math.min(dia, ultimoDia)).padStart(2, '0')}`;
}

async function seed() {
  // Recomeça do zero: se o usuário demo já existir, apaga tudo dele.
  const existente = await Usuario.findOne({ where: { email: EMAIL } });
  if (existente) await sequelize.query('CALL sp_excluir_usuario(:id)', { replacements: { id: existente.id } });

  const usuario = await Usuario.create({ nome: 'Usuário Demonstração', email: EMAIL, senhaHash: await Usuario.gerarHash(SENHA) });
  await sequelize.query('CALL sp_criar_categorias_padrao(:id)', { replacements: { id: usuario.id } });

  const [banco, poupanca, carteira] = await Conta.bulkCreate([
    { usuarioId: usuario.id, nome: 'Banco Digital', tipo: 'corrente', saldoInicial: 1500 },
    { usuarioId: usuario.id, nome: 'Poupança', tipo: 'poupanca', saldoInicial: 5000 },
    { usuarioId: usuario.id, nome: 'Carteira', tipo: 'carteira', saldoInicial: 400 },
  ]);

  const categorias = await Categoria.findAll({ where: { usuarioId: usuario.id } });
  const cat = Object.fromEntries(categorias.map((c) => [c.nome, c.id]));

  const lancamentos = [];
  const adicionar = (tipo, categoria, conta, descricao, valor, data) => {
    lancamentos.push({ usuarioId: usuario.id, tipo, categoriaId: cat[categoria], contaId: conta.id, descricao, valor, dataTransacao: data });
  };

  const hoje = new Date();
  for (let i = 11; i >= 0; i -= 1) {
    const referencia = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const ano = referencia.getFullYear();
    const mes = referencia.getMonth() + 1;
    // No mês atual, só gera lançamentos até o dia de hoje.
    const ultimoDia = i === 0 ? hoje.getDate() : 31;
    const dia = (d) => (d <= ultimoDia ? dataIso(ano, mes, d) : null);
    const lancar = (d, ...dados) => { const data = dia(d); if (data) adicionar(...dados, data); };

    // Receitas
    lancar(5, 'receita', 'Salário', banco, 'Salário', mes === 12 ? 4200 * 1.5 : 4200); // 13º em dezembro
    if (aleatorio() < 0.45) lancar(inteiroEntre(12, 25), 'receita', 'Freelance', banco, escolher(['Site para cliente', 'Manutenção de planilha', 'Dashboard em Power BI']), entre(350, 1400));
    lancar(28, 'receita', 'Rendimentos', poupanca, 'Rendimento da poupança', entre(28, 40));

    // Despesas fixas
    lancar(10, 'despesa', 'Moradia', banco, 'Aluguel', 1300);
    lancar(12, 'despesa', 'Contas fixas', banco, 'Energia elétrica', entre(110, 210));
    lancar(12, 'despesa', 'Contas fixas', banco, 'Água', entre(55, 90));
    lancar(15, 'despesa', 'Contas fixas', banco, 'Internet', 99.9);
    lancar(8, 'despesa', 'Educação', banco, 'Curso de SQL e Power BI', 149.9);

    // Despesas variáveis
    for (let n = inteiroEntre(4, 6); n > 0; n -= 1) {
      lancar(inteiroEntre(1, 28), 'despesa', 'Mercado', banco, escolher(['Supermercado', 'Feira', 'Padaria', 'Atacadão']), entre(35, 320));
    }
    for (let n = inteiroEntre(6, 10); n > 0; n -= 1) {
      lancar(inteiroEntre(1, 28), 'despesa', 'Transporte', banco, escolher(['Ônibus', 'Uber', 'Combustível']), entre(8, 95));
    }
    for (let n = inteiroEntre(2, 5); n > 0; n -= 1) {
      lancar(inteiroEntre(1, 28), 'despesa', 'Lazer', banco, escolher(['Cinema', 'Restaurante', 'Streaming', 'Show', 'Bar com amigos']), entre(25, 260));
    }
    if (aleatorio() < 0.4) lancar(inteiroEntre(1, 28), 'despesa', 'Lazer', carteira, 'Lanche', entre(10, 40));
    if (aleatorio() < 0.5) lancar(inteiroEntre(1, 28), 'despesa', 'Saúde', banco, escolher(['Farmácia', 'Consulta', 'Exame']), entre(40, 380));
    if (aleatorio() < 0.3) lancar(inteiroEntre(1, 28), 'despesa', 'Outros', banco, escolher(['Presente', 'Conserto do celular', 'Doação']), entre(30, 300));
  }

  // bulkCreate: um INSERT com várias linhas (bem mais rápido que um por vez).
  await Transacao.bulkCreate(lancamentos, { validate: true });

  // Orçamentos do mês atual e do anterior.
  const limites = { Mercado: 900, Transporte: 350, Lazer: 400, 'Contas fixas': 400, Saúde: 200 };
  const orcamentos = [];
  for (const deslocamento of [1, 0]) {
    const referencia = new Date(hoje.getFullYear(), hoje.getMonth() - deslocamento, 1);
    for (const [nome, valorLimite] of Object.entries(limites)) {
      orcamentos.push({ usuarioId: usuario.id, categoriaId: cat[nome], ano: referencia.getFullYear(), mes: referencia.getMonth() + 1, valorLimite });
    }
  }
  await Orcamento.bulkCreate(orcamentos);

  // Uma edição e uma exclusão, para a auditoria ter exemplos dos três tipos.
  const [primeiro, segundo] = await Transacao.findAll({ where: { usuarioId: usuario.id, categoriaId: cat.Mercado }, order: [['id', 'ASC']], limit: 2 });
  if (primeiro) await primeiro.update({ valor: Number(primeiro.valor) + 10, descricao: `${primeiro.descricao} (corrigido)` });
  if (segundo) await segundo.destroy();

  console.log(`Seed concluído: ${lancamentos.length} lançamentos criados.`);
  console.log(`Entre com ${EMAIL} / ${SENHA}`);
}

seed()
  .catch((erro) => {
    console.error('Falha no seed:', erro.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
