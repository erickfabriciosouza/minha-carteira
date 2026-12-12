// Erro com status HTTP (400, 403, 404...) e mensagem para o usuário.
class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

function paginaNaoEncontrada(req, res) {
  res.status(404).render('404', { titulo: 'Página não encontrada' });
}

// O Express reconhece um middleware de erro pelos quatro parâmetros.
// eslint-disable-next-line no-unused-vars
function tratarErros(erro, req, res, next) {
  if (res.headersSent) return next(erro);

  // Erro do multer (arquivo grande demais, por exemplo).
  if (erro.name === 'MulterError') {
    erro = new ErroHttp(400, erro.code === 'LIMIT_FILE_SIZE' ? 'O arquivo é grande demais (máximo de 200 KB).' : 'Não foi possível ler o arquivo enviado.');
  }

  const status = erro.status >= 400 && erro.status < 500 ? erro.status : 500;
  // Só registramos detalhes de erros inesperados, e sem dados do usuário.
  if (status === 500) console.error('Erro na aplicação:', erro.name, erro.message);

  const mensagem = erro instanceof ErroHttp ? erro.message : 'Tivemos um problema ao processar seu pedido. Tente de novo em instantes.';
  if (req.path.startsWith('/api/')) return res.status(status).json({ erro: mensagem });
  if (status === 404) return paginaNaoEncontrada(req, res);
  return res.status(status).render('erro', { titulo: 'Algo deu errado', mensagem });
}

module.exports = { ErroHttp, paginaNaoEncontrada, tratarErros };
