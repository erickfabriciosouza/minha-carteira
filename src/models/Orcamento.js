const { DataTypes } = require('sequelize');
const sequelize = require('../config/banco');

const Orcamento = sequelize.define(
  'Orcamento',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    ano: {
      type: DataTypes.SMALLINT.UNSIGNED,
      allowNull: false,
      validate: { min: 2000, max: 2100 },
    },
    mes: {
      type: DataTypes.TINYINT.UNSIGNED,
      allowNull: false,
      validate: { min: { args: [1], msg: 'Mês inválido.' }, max: { args: [12], msg: 'Mês inválido.' } },
    },
    valorLimite: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      validate: { min: { args: [0.01], msg: 'O limite precisa ser maior que zero.' } },
    },
  },
  { tableName: 'orcamentos' }
);

module.exports = Orcamento;
