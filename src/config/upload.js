// Upload do CSV de importação com o multer.
// memoryStorage: o arquivo fica só na memória (não é salvo em disco),
// já que só precisamos ler o texto uma vez.
const multer = require('multer');
const { ErroHttp } = require('../middlewares/erros');

const uploadCsv = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024, files: 1, fields: 5 },
  fileFilter(req, arquivo, callback) {
    const ehCsv = /\.csv$/i.test(arquivo.originalname);
    if (!ehCsv) return callback(new ErroHttp(400, 'Envie um arquivo com extensão .csv.'));
    return callback(null, true);
  },
});

module.exports = { uploadCsv };
