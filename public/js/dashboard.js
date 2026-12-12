// Dashboard: busca os dados em /api/dashboard e desenha KPIs, gráficos e tabelas.
// Os gráficos usam o Chart.js (servido localmente pelo servidor).

const formulario = document.querySelector('#filtro-periodo');
const campoMes = document.querySelector('#mes');
const campoAno = document.querySelector('#ano');
const estado = document.querySelector('#estado-dashboard');
const area = document.querySelector('#area-dashboard');
const estilos = getComputedStyle(document.documentElement);
const graficos = {};
let consultaAtual;

// As cores vêm das variáveis do CSS, para ficar tudo num lugar só.
const cor = (nome) => estilos.getPropertyValue(nome).trim();
const cores = {
  receita: cor('--cor-receita'),
  despesa: cor('--cor-despesa'),
  acumulado: cor('--cor-acumulado'),
  texto: cor('--cor-texto-secundario'),
  grade: cor('--cor-borda'),
};

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const moedaCurta = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });
const nomesMeses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nomesMesesCompletos = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// "2026-03" -> "mar/26"
function rotuloMes(anoMes) {
  const [ano, mes] = anoMes.split('-');
  return `${nomesMeses[Number(mes) - 1]}/${ano.slice(2)}`;
}

function dataBr(iso) {
  return String(iso).slice(0, 10).split('-').reverse().join('/');
}

function texto(seletor, conteudo) {
  document.querySelector(seletor).textContent = conteudo;
}

// Cria uma linha de tabela com textContent (nunca innerHTML com dados:
// assim uma descrição como "<script>" aparece como texto, sem executar).
function linhaTabela(celulas) {
  const linha = document.createElement('tr');
  for (const { valor, classe } of celulas) {
    const celula = document.createElement('td');
    celula.textContent = valor;
    if (classe) celula.className = classe;
    linha.append(celula);
  }
  return linha;
}

function preencherKpis({ indicadores }) {
  texto('#kpi-receitas', moeda.format(indicadores.receitas));
  texto('#kpi-despesas', moeda.format(indicadores.despesas));
  texto('#kpi-saldo', moeda.format(indicadores.saldo));
  texto('#kpi-contas', moeda.format(indicadores.saldoContas));

  const elementoSaldo = document.querySelector('#kpi-saldo');
  elementoSaldo.classList.toggle('texto-despesa', indicadores.saldo < 0);

  const variacao = indicadores.variacaoDespesas;
  let textoVariacao = 'Sem mês anterior para comparar';
  if (variacao !== null) {
    const seta = variacao > 0 ? '▲' : variacao < 0 ? '▼' : '=';
    textoVariacao = `${seta} ${Math.abs(variacao).toLocaleString('pt-BR')}% em relação ao mês anterior`;
  }
  texto('#kpi-variacao', textoVariacao);

  texto('#kpi-poupanca', indicadores.taxaPoupanca === null
    ? 'Sem receitas no mês'
    : `Taxa de poupança: ${indicadores.taxaPoupanca.toLocaleString('pt-BR')}%`);
  texto('#kpi-lancamentos', `${indicadores.quantidade} lançamento(s) no mês`);
}

function opcoesBase() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false }, // a legenda está no HTML
      tooltip: { callbacks: { label: (item) => `${item.dataset.label}: ${moeda.format(item.parsed.y ?? item.parsed.x)}` } },
    },
  };
}

function desenharEvolucao(evolucao) {
  graficos.evolucao?.destroy();
  // Um único eixo Y (tudo está em R$), sem gráfico de dois eixos.
  graficos.evolucao = new Chart(document.querySelector('#grafico-evolucao'), {
    data: {
      labels: evolucao.map((item) => rotuloMes(item.ano_mes)),
      datasets: [
        { type: 'bar', label: 'Receitas', data: evolucao.map((i) => i.receitas), backgroundColor: cores.receita, borderRadius: 4, maxBarThickness: 18, order: 2 },
        { type: 'bar', label: 'Despesas', data: evolucao.map((i) => i.despesas), backgroundColor: cores.despesa, borderRadius: 4, maxBarThickness: 18, order: 2 },
        { type: 'line', label: 'Saldo acumulado', data: evolucao.map((i) => i.saldo_acumulado), borderColor: cores.acumulado, backgroundColor: cores.acumulado, borderWidth: 2, pointRadius: 3, tension: 0.25, order: 1 },
      ],
    },
    options: {
      ...opcoesBase(),
      scales: {
        x: { grid: { display: false }, ticks: { color: cores.texto } },
        y: { grid: { color: cores.grade }, border: { display: false }, ticks: { color: cores.texto, callback: (valor) => moedaCurta.format(valor) } },
      },
    },
  });

  document.querySelector('#tabela-evolucao').replaceChildren(...evolucao.map((i) => linhaTabela([
    { valor: rotuloMes(i.ano_mes) },
    { valor: moeda.format(i.receitas), classe: 'numero' },
    { valor: moeda.format(i.despesas), classe: 'numero' },
    { valor: moeda.format(i.saldo), classe: 'numero' },
    { valor: moeda.format(i.saldo_acumulado), classe: 'numero' },
    { valor: i.variacao_despesas === null ? '—' : `${i.variacao_despesas.toLocaleString('pt-BR')}%`, classe: 'numero' },
  ])));
}

function desenharCategorias(categorias) {
  graficos.categorias?.destroy();
  const vazio = !categorias.length;
  document.querySelector('#vazio-categorias').hidden = !vazio;
  document.querySelector('#grafico-categorias').parentElement.hidden = vazio;

  // Ranking de uma única medida: barras horizontais em uma só cor
  // (mais fácil de comparar do que fatias de pizza).
  const top = categorias.slice(0, 8);
  if (!vazio) {
    graficos.categorias = new Chart(document.querySelector('#grafico-categorias'), {
      type: 'bar',
      data: {
        labels: top.map((c) => c.categoria),
        datasets: [{ label: 'Despesas', data: top.map((c) => c.total), backgroundColor: cores.despesa, borderRadius: 4, maxBarThickness: 16 }],
      },
      options: {
        ...opcoesBase(),
        indexAxis: 'y',
        interaction: { mode: 'nearest', axis: 'y', intersect: false },
        scales: {
          x: { grid: { color: cores.grade }, border: { display: false }, ticks: { color: cores.texto, callback: (valor) => moedaCurta.format(valor) } },
          y: { grid: { display: false }, ticks: { color: cores.texto } },
        },
      },
    });
  }

  const itens = categorias.map((c) => {
    const item = document.createElement('li');
    const bolinha = document.createElement('span');
    bolinha.className = 'bolinha';
    bolinha.style.backgroundColor = c.cor;
    const nome = document.createElement('span');
    nome.textContent = `${c.posicao}º ${c.categoria}`;
    const valor = document.createElement('span');
    valor.className = 'numero';
    valor.textContent = `${moeda.format(c.total)} · ${c.participacao.toLocaleString('pt-BR')}%`;
    item.append(bolinha, nome, valor);
    return item;
  });
  document.querySelector('#lista-categorias').replaceChildren(...itens);
}

function preencherOrcamentos(orcamentos) {
  const rotulos = { ok: 'Dentro do limite', atencao: 'Atenção', estourado: 'Estourado' };
  document.querySelector('#vazio-orcamentos').hidden = orcamentos.length > 0;

  const itens = orcamentos.map((o) => {
    const item = document.createElement('li');
    const topo = document.createElement('div');
    topo.className = 'orcamento-topo';
    const nome = document.createElement('strong');
    nome.textContent = o.categoria;
    const valores = document.createElement('span');
    valores.textContent = `${moeda.format(o.realizado)} de ${moeda.format(o.valor_limite)}`;
    topo.append(nome, valores);

    // <meter> mostra a barra de progresso com cores nativas e é acessível.
    const barra = document.createElement('meter');
    barra.min = 0;
    barra.max = o.valor_limite;
    barra.low = o.valor_limite * 0.8;
    barra.high = o.valor_limite * 0.99;
    barra.optimum = 0;
    barra.value = Math.min(o.realizado, o.valor_limite);
    barra.textContent = `${o.percentual}%`;

    const selo = document.createElement('span');
    selo.className = `selo selo-${o.situacao}`;
    selo.textContent = `${rotulos[o.situacao]} · ${o.percentual.toLocaleString('pt-BR')}%`;

    item.append(topo, barra, selo);
    return item;
  });
  document.querySelector('#lista-orcamentos').replaceChildren(...itens);
}

function preencherTabelas({ maioresDespesas, contas }) {
  const linhasMaiores = maioresDespesas.length
    ? maioresDespesas.map((d) => linhaTabela([
      { valor: `${d.descricao} (${d.categoria})` },
      { valor: dataBr(d.data_transacao) },
      { valor: moeda.format(d.valor), classe: 'numero' },
    ]))
    : [linhaTabela([{ valor: 'Nenhuma despesa neste mês.' }, { valor: '' }, { valor: '' }])];
  document.querySelector('#tabela-maiores').replaceChildren(...linhasMaiores);

  document.querySelector('#tabela-contas').replaceChildren(...contas.map((c) => linhaTabela([
    { valor: c.nome },
    { valor: moeda.format(c.saldo_atual), classe: c.saldo_atual < 0 ? 'numero texto-despesa' : 'numero' },
  ])));
}

function mostrarEstado(mensagem, erro = false) {
  estado.textContent = mensagem;
  estado.hidden = !mensagem;
  estado.classList.toggle('aviso-erro', erro);
}

async function carregar(ano, mes) {
  // Cancela a consulta anterior se o usuário trocar de mês rápido.
  consultaAtual?.abort();
  const consulta = new AbortController();
  consultaAtual = consulta;
  mostrarEstado('Carregando…');
  area.setAttribute('aria-busy', 'true');

  try {
    const resposta = await fetch(`/api/dashboard?ano=${ano}&mes=${mes}`, { signal: consulta.signal, headers: { Accept: 'application/json' } });
    if (resposta.status === 401) {
      window.location.href = '/login';
      return;
    }
    const dados = await resposta.json();
    if (!resposta.ok) throw new Error(dados.erro);

    preencherKpis(dados);
    desenharEvolucao(dados.evolucao);
    desenharCategorias(dados.categorias);
    preencherOrcamentos(dados.orcamentos);
    preencherTabelas(dados);
    texto('#periodo-texto', `${nomesMesesCompletos[mes - 1]} de ${ano}`);
    // Atualiza a URL sem recarregar (dá para compartilhar o link do mês).
    window.history.replaceState(null, '', `/dashboard?ano=${ano}&mes=${mes}`);
    mostrarEstado('');
  } catch (erro) {
    if (consulta.signal.aborted) return;
    mostrarEstado(erro.message || 'Não foi possível carregar o dashboard. Tente de novo.', true);
  } finally {
    area.removeAttribute('aria-busy');
  }
}

function periodoDoFormulario() {
  return { ano: Number(campoAno.value), mes: Number(campoMes.value) };
}

formulario.classList.add('com-js');
formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const { ano, mes } = periodoDoFormulario();
  carregar(ano, mes);
});
campoMes.addEventListener('change', () => formulario.requestSubmit());
campoAno.addEventListener('change', () => formulario.requestSubmit());

// Botões ‹ e ›: andam um mês para trás ou para frente.
for (const botao of document.querySelectorAll('[data-navegar]')) {
  botao.addEventListener('click', () => {
    const { ano, mes } = periodoDoFormulario();
    const data = new Date(ano, mes - 1 + Number(botao.dataset.navegar), 1);
    campoAno.value = data.getFullYear();
    campoMes.value = data.getMonth() + 1;
    formulario.requestSubmit();
  });
}

if (typeof Chart === 'undefined') {
  mostrarEstado('A biblioteca de gráficos não carregou. Recarregue a página.', true);
} else {
  Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
  const { ano, mes } = periodoDoFormulario();
  carregar(ano, mes);
}
