const path = require('node:path');
const express = require('express');
const helmet = require('helmet');

const { porta, producao, proxiesConfiaveis } = require('./src/config/ambiente');
const { sequelize } = require('./src/models');
const { criarSessao, store } = require('./src/config/sessao');
const flash = require('./src/middlewares/flash');
const { fornecerToken } = require('./src/middlewares/csrf');
const variaveisGlobais = require('./src/middlewares/variaveisGlobais');
const { paginaNaoEncontrada, tratarErros } = require('./src/middlewares/erros');
const rotas = require('./routes');

const app = express();

// Em hospedagens (Render, Railway) o app fica atrás de um proxy HTTPS.
app.set('trust proxy', proxiesConfiaveis);
app.set('views', path.join(__dirname, 'src', 'views'));
app.set('view engine', 'ejs');
app.disable('x-powered-by'); // não anuncia que o servidor é Express

// Helmet: cabeçalhos de segurança. A Content-Security-Policy só permite
// scripts, estilos e fontes do próprio site (nada de CDN, nada inline).
app.use(
  helmet({
    strictTransportSecurity: producao ? undefined : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        styleSrcAttr: ["'none'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: producao ? [] : null,
      },
    },
  })
);

app.use(express.static(path.join(__dirname, 'public')));
// Bibliotecas do front-end servidas do node_modules (sem depender de CDN).
app.get('/bibliotecas/chart.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules/chart.js/dist/chart.umd.min.js'));
});
app.use('/bibliotecas/inter', express.static(path.join(__dirname, 'node_modules/@fontsource/inter/files')));

app.use(express.urlencoded({ extended: false, limit: '20kb', parameterLimit: 30 }));
app.use(criarSessao());
app.use(flash);
app.use(fornecerToken);
app.use(variaveisGlobais);
app.use(rotas);

app.use(paginaNaoEncontrada);
app.use(tratarErros);

async function iniciar() {
  await sequelize.authenticate(); // testa a conexão com o MySQL
  await store.sync(); // cria a tabela "sessoes", se ainda não existir
  const servidor = app.listen(porta, () => console.log(`Minha Carteira rodando em http://localhost:${porta}`));

  // Encerramento limpo (Ctrl+C ou parada da hospedagem).
  function encerrar() {
    store.stopExpiringSessions();
    servidor.close(() => sequelize.close());
  }
  process.once('SIGTERM', encerrar);
  process.once('SIGINT', encerrar);
}

if (require.main === module) {
  iniciar().catch((erro) => {
    console.error('Não foi possível iniciar o servidor:', erro.message);
    process.exit(1);
  });
}

module.exports = app;
