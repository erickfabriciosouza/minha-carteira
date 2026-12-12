const { DataTypes } = require('sequelize');
const sequelize = require('../config/banco');

const tiposLancamento = { receita: 'Receita', despesa: 'Despesa' };

const Categoria = sequelize.define(
  'Categoria',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    nome: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: { len: { args: [2, 50], msg: 'O nome da categoria precisa ter entre 2 e 50 caracteres.' } },
    },
    tipo: {
      type: DataTypes.ENUM(...Object.keys(tiposLancamento)),
      allowNull: false,
      validate: { isIn: { args: [Object.keys(tiposLancamento)], msg: 'Escolha receita ou despesa.' } },
    },
    cor: {
      type: DataTypes.CHAR(7),
      allowNull: false,
      defaultValue: '#64748b',
      validate: { is: { args: /^#[0-9a-fA-F]{6}$/, msg: 'Escolha uma cor válida.' } },
    },
  },
  { tableName: 'categorias' }
);

module.exports = { Categoria, tiposLancamento };
