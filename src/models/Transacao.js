const { DataTypes } = require('sequelize');
const sequelize = require('../config/banco');
const { tiposLancamento } = require('./Categoria');

const Transacao = sequelize.define(
  'Transacao',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    tipo: {
      type: DataTypes.ENUM(...Object.keys(tiposLancamento)),
      allowNull: false,
      validate: { isIn: { args: [Object.keys(tiposLancamento)], msg: 'Escolha receita ou despesa.' } },
    },
    descricao: {
      type: DataTypes.STRING(120),
      allowNull: false,
      validate: { len: { args: [2, 120], msg: 'A descrição precisa ter entre 2 e 120 caracteres.' } },
    },
    valor: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      validate: {
        min: { args: [0.01], msg: 'O valor precisa ser maior que zero.' },
        max: { args: [9999999999.99], msg: 'Valor muito alto.' },
      },
    },
    dataTransacao: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      validate: { isDate: { msg: 'Informe uma data válida.' } },
    },
    observacao: {
      type: DataTypes.STRING(255),
      allowNull: true,
      validate: { len: { args: [0, 255], msg: 'A observação pode ter até 255 caracteres.' } },
    },
  },
  { tableName: 'transacoes' }
);

module.exports = Transacao;
