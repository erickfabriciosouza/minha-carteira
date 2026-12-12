// Reúne os models e define os relacionamentos (iguais às FOREIGN KEYs do
// database/01_schema.sql). O Sequelize usa isso para fazer os JOINs no include.

const sequelize = require('../config/banco');
const Usuario = require('./Usuario');
const { Conta, tiposConta } = require('./Conta');
const { Categoria, tiposLancamento } = require('./Categoria');
const Transacao = require('./Transacao');
const Orcamento = require('./Orcamento');

const fkUsuario = { name: 'usuarioId', allowNull: false };

Usuario.hasMany(Conta, { foreignKey: fkUsuario });
Conta.belongsTo(Usuario, { foreignKey: fkUsuario });

Usuario.hasMany(Categoria, { foreignKey: fkUsuario });
Categoria.belongsTo(Usuario, { foreignKey: fkUsuario });

Usuario.hasMany(Transacao, { foreignKey: fkUsuario });
Transacao.belongsTo(Usuario, { foreignKey: fkUsuario });

Conta.hasMany(Transacao, { foreignKey: { name: 'contaId', allowNull: false } });
Transacao.belongsTo(Conta, { as: 'conta', foreignKey: { name: 'contaId', allowNull: false } });

Categoria.hasMany(Transacao, { foreignKey: { name: 'categoriaId', allowNull: false } });
Transacao.belongsTo(Categoria, { as: 'categoria', foreignKey: { name: 'categoriaId', allowNull: false } });

Usuario.hasMany(Orcamento, { foreignKey: fkUsuario });
Orcamento.belongsTo(Usuario, { foreignKey: fkUsuario });

Categoria.hasMany(Orcamento, { foreignKey: { name: 'categoriaId', allowNull: false } });
Orcamento.belongsTo(Categoria, { as: 'categoria', foreignKey: { name: 'categoriaId', allowNull: false } });

module.exports = {
  sequelize,
  Usuario,
  Conta,
  Categoria,
  Transacao,
  Orcamento,
  tiposConta,
  tiposLancamento,
};
