// Mensagens "flash": ficam guardadas na sessão até a próxima página exibi-las.
// Uso: req.flash('sucesso', 'Lançamento salvo.') para guardar;
//      req.flash('sucesso') para ler (e apagar).
// Implementação própria no lugar do pacote connect-flash, que não recebe atualizações.

function flash(req, res, next) {
  req.flash = (tipo, mensagem) => {
    const caixa = req.session.flash || {};

    if (mensagem === undefined) {
      const mensagens = caixa[tipo] || [];
      delete caixa[tipo];
      req.session.flash = caixa;
      return mensagens;
    }

    caixa[tipo] = [...(caixa[tipo] || []), mensagem];
    req.session.flash = caixa;
    return caixa[tipo].length;
  };
  next();
}

module.exports = flash;
