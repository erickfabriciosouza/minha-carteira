const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');

const home = require('./src/controllers/homeController');
const cadastro = require('./src/controllers/cadastroController');
const login = require('./src/controllers/loginController');
const dashboard = require('./src/controllers/dashboardController');
const transacao = require('./src/controllers/transacaoController');
const conta = require('./src/controllers/contaController');
const categoria = require('./src/controllers/categoriaController');
const orcamento = require('./src/controllers/orcamentoController');
const relatorio = require('./src/controllers/relatorioController');
const perfil = require('./src/controllers/perfilController');

const { exigirLogin, apenasVisitante } = require('./src/middlewares/autenticacao');
const { validarToken } = require('./src/middlewares/csrf');
const { ErroHttp } = require('./src/middlewares/erros');
const { uploadCsv } = require('./src/config/upload');

const rotas = Router();

// Rate limit: limita tentativas de login/cadastro por IP (contra força bruta).
const limitarAcesso = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => next(new ErroHttp(429, 'Muitas tentativas. Aguarde 15 minutos e tente de novo.')),
});

// Limite mais folgado para a API do dashboard.
const limitarApi = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false });

// ---- Páginas públicas ----
rotas.get('/', home.index);
rotas.get('/cadastro', apenasVisitante, cadastro.formulario);
rotas.post('/cadastro', limitarAcesso, apenasVisitante, validarToken, cadastro.criar);
rotas.get('/login', apenasVisitante, login.formulario);
rotas.post('/login', limitarAcesso, apenasVisitante, validarToken, login.entrar);

// ---- Daqui para baixo, só com login ----
rotas.post('/sair', exigirLogin, validarToken, login.sair);

rotas.get('/dashboard', exigirLogin, dashboard.pagina);
rotas.get('/api/dashboard', limitarApi, exigirLogin, dashboard.dados);

rotas.get('/transacoes', exigirLogin, transacao.listar);
rotas.get('/transacoes/nova', exigirLogin, transacao.novo);
rotas.post('/transacoes', exigirLogin, validarToken, transacao.criar);
rotas.get('/transacoes/:id/editar', exigirLogin, transacao.editar);
rotas.post('/transacoes/:id', exigirLogin, validarToken, transacao.atualizar);
rotas.post('/transacoes/:id/excluir', exigirLogin, validarToken, transacao.excluir);

rotas.get('/contas', exigirLogin, conta.listar);
rotas.post('/contas', exigirLogin, validarToken, conta.criar);
rotas.get('/contas/:id/editar', exigirLogin, conta.editar);
rotas.post('/contas/:id', exigirLogin, validarToken, conta.atualizar);
rotas.post('/contas/:id/alternar', exigirLogin, validarToken, conta.alternar);
rotas.post('/contas/:id/excluir', exigirLogin, validarToken, conta.excluir);

rotas.get('/categorias', exigirLogin, categoria.listar);
rotas.post('/categorias', exigirLogin, validarToken, categoria.criar);
rotas.get('/categorias/:id/editar', exigirLogin, categoria.editar);
rotas.post('/categorias/:id', exigirLogin, validarToken, categoria.atualizar);
rotas.post('/categorias/:id/excluir', exigirLogin, validarToken, categoria.excluir);

rotas.get('/orcamentos', exigirLogin, orcamento.listar);
rotas.post('/orcamentos', exigirLogin, validarToken, orcamento.salvar);
rotas.post('/orcamentos/copiar', exigirLogin, validarToken, orcamento.copiarMesAnterior);
rotas.post('/orcamentos/:id/excluir', exigirLogin, validarToken, orcamento.excluir);

rotas.get('/relatorios', exigirLogin, relatorio.pagina);
rotas.get('/relatorios/exportar', exigirLogin, relatorio.exportar);
// No envio de arquivo (multipart), o corpo só existe depois do multer:
// por isso o validarToken vem DEPOIS do uploadCsv.
rotas.post('/relatorios/importar', exigirLogin, uploadCsv.single('arquivo'), validarToken, relatorio.importar);

rotas.get('/perfil', exigirLogin, perfil.pagina);
rotas.post('/perfil/senha', exigirLogin, validarToken, perfil.alterarSenha);
rotas.post('/perfil/excluir', limitarAcesso, exigirLogin, validarToken, perfil.excluirConta);

module.exports = rotas;
