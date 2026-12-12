// Bloqueia rotas que exigem login.
function exigirLogin(req, res, next) {
  // Páginas com dados financeiros não devem ficar guardadas no cache do navegador.
  res.set('Cache-Control', 'no-store');
  if (req.session.usuario) return next();
  if (req.originalUrl.startsWith('/api/')) return res.status(401).json({ erro: 'Sessão expirada. Entre novamente.' });

  req.flash('erro', 'Entre na sua conta para continuar.');
  return req.session.save(() => res.redirect('/login'));
}

// Quem já está logado não precisa ver as telas de login e cadastro.
function apenasVisitante(req, res, next) {
  if (req.session.usuario) return res.redirect('/dashboard');
  return next();
}

module.exports = { exigirLogin, apenasVisitante };
