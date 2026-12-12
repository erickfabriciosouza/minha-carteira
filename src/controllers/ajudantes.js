// Pequenas funções usadas por vários controllers.

// Com a sessão salva no banco, é preciso esperar o salvamento antes de
// redirecionar; senão a mensagem flash pode se perder.
function salvarERedirecionar(req, res, destino) {
  req.session.save(() => res.redirect(destino));
}

// Transforma erros do Sequelize/MySQL em mensagens para o usuário.
// Retorna null quando o erro não é de validação (aí é um erro "de verdade").
function mensagensDeValidacao(erro) {
  if (erro.name === 'SequelizeValidationError' || erro.name === 'SequelizeUniqueConstraintError') {
    if (erro.name === 'SequelizeUniqueConstraintError' && !erro.errors?.[0]?.message?.includes(' ')) {
      return ['Já existe um registro com esses dados.'];
    }
    return [...new Set(erro.errors.map((item) => item.message))];
  }
  // Erros lançados pelos triggers (SIGNAL SQLSTATE '45000').
  if (erro.original?.sqlState === '45000') return [erro.original.sqlMessage];
  // Violação de CHECK constraint (MySQL 8: erro 3819).
  if (erro.original?.errno === 3819) return ['Algum valor informado não é permitido.'];
  return null;
}

// Converte o id da URL em número inteiro positivo (ou null).
function lerId(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}

module.exports = { salvarERedirecionar, mensagensDeValidacao, lerId };
