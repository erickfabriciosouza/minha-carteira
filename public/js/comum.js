// Pequenos comportamentos usados em várias páginas.
// Fica num arquivo separado porque a Content-Security-Policy (helmet)
// bloqueia JavaScript escrito direto no HTML (inline).

// Menu do celular: abre e fecha a lista de links.
const botaoMenu = document.querySelector('.menu-botao');
const menu = document.querySelector('#menu');
if (botaoMenu && menu) {
  botaoMenu.addEventListener('click', () => {
    const aberto = botaoMenu.getAttribute('aria-expanded') === 'true';
    botaoMenu.setAttribute('aria-expanded', String(!aberto));
    menu.classList.toggle('aberto', !aberto);
  });
}

// Pede confirmação antes de enviar formulários de exclusão.
for (const formulario of document.querySelectorAll('form[data-confirmar]')) {
  formulario.addEventListener('submit', (evento) => {
    if (!window.confirm(formulario.dataset.confirmar)) evento.preventDefault();
  });
}

// Pinta as bolinhas de cor das categorias. A CSP proíbe style="" no HTML,
// mas permite alterar o estilo pelo JavaScript.
for (const elemento of document.querySelectorAll('[data-cor]')) {
  if (/^#[0-9a-fA-F]{6}$/.test(elemento.dataset.cor)) elemento.style.backgroundColor = elemento.dataset.cor;
}

// No formulário de lançamento, mostra só as categorias do tipo escolhido.
const seletorCategoria = document.querySelector('[data-filtrar-por-tipo]');
if (seletorCategoria) {
  const radiosTipo = document.querySelectorAll('input[name="tipo"]');
  const filtrarCategorias = () => {
    const tipo = document.querySelector('input[name="tipo"]:checked')?.value;
    for (const opcao of seletorCategoria.options) {
      if (!opcao.dataset.tipo) continue;
      opcao.hidden = opcao.dataset.tipo !== tipo;
      opcao.disabled = opcao.hidden;
    }
    if (seletorCategoria.selectedOptions[0]?.disabled) seletorCategoria.value = '';
  };
  radiosTipo.forEach((radio) => radio.addEventListener('change', filtrarCategorias));
  filtrarCategorias();
}
