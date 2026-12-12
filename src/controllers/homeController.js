exports.index = (req, res) => {
  if (req.session.usuario) return res.redirect('/dashboard');
  return res.render('index', { titulo: 'Controle suas finanças' });
};
