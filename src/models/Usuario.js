const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const sequelize = require('../config/banco');

const Usuario = sequelize.define(
  'Usuario',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    nome: {
      type: DataTypes.STRING(80),
      allowNull: false,
      validate: { len: { args: [2, 80], msg: 'O nome precisa ter entre 2 e 80 caracteres.' } },
    },
    email: {
      type: DataTypes.STRING(120),
      allowNull: false,
      unique: { msg: 'Já existe uma conta com este e-mail.' },
      validate: { isEmail: { msg: 'Informe um e-mail válido.' } },
      set(valor) {
        this.setDataValue('email', String(valor || '').trim().toLowerCase());
      },
    },
    senhaHash: { type: DataTypes.CHAR(60), allowNull: false },
  },
  { tableName: 'usuarios' }
);

const TAMANHO_MINIMO_SENHA = 8;
const CUSTO_BCRYPT = 12; // quanto maior, mais lento para um atacante testar senhas

Usuario.validarSenha = function validarSenha(senha) {
  if (typeof senha !== 'string' || senha.length < TAMANHO_MINIMO_SENHA) {
    return `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`;
  }
  // O bcrypt só considera os primeiros 72 bytes da senha.
  if (Buffer.byteLength(senha, 'utf8') > 72) return 'A senha é longa demais (máximo de 72 bytes).';
  if (!/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) return 'Use letras e números na senha.';
  return null;
};

// A senha nunca é salva: guardamos só o hash gerado pelo bcrypt.
Usuario.gerarHash = (senha) => bcrypt.hash(senha, CUSTO_BCRYPT);

Usuario.prototype.conferirSenha = function conferirSenha(senha) {
  return bcrypt.compare(String(senha || ''), this.senhaHash);
};

module.exports = Usuario;
