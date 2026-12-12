const { DataTypes } = require('sequelize');
const sequelize = require('../config/banco');

const tiposConta = {
  corrente: 'Conta corrente',
  poupanca: 'Poupança',
  carteira: 'Carteira (dinheiro)',
  investimento: 'Investimento',
};

const Conta = sequelize.define(
  'Conta',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    nome: {
      type: DataTypes.STRING(60),
      allowNull: false,
      validate: { len: { args: [2, 60], msg: 'O nome da conta precisa ter entre 2 e 60 caracteres.' } },
    },
    tipo: {
      type: DataTypes.ENUM(...Object.keys(tiposConta)),
      allowNull: false,
      validate: { isIn: { args: [Object.keys(tiposConta)], msg: 'Escolha um tipo de conta válido.' } },
    },
    saldoInicial: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      validate: { isDecimal: { msg: 'Informe um saldo inicial válido.' } },
    },
    ativa: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { tableName: 'contas' }
);

module.exports = { Conta, tiposConta };
