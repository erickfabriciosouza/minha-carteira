// Leitura e geração de arquivos CSV, sem biblioteca externa.
// Padrão usado: separador ";" (o Excel em português abre direto) e UTF-8.

const SEPARADOR = ';';

// Proteção contra "CSV injection": se uma célula começar com = + - @,
// o Excel pode interpretar como fórmula. Colocamos um apóstrofo na frente.
function protegerCelula(valor) {
  let texto = valor === null || valor === undefined ? '' : String(valor);
  if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  // Aspas, separador ou quebra de linha: a célula vai entre aspas,
  // e as aspas internas são duplicadas ("" ), como manda a RFC 4180.
  if (/[";\n\r]/.test(texto)) texto = `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

// colunas: [{ titulo: 'Data', campo: 'data' }, ...]
function gerarCsv(colunas, linhas) {
  const cabecalho = colunas.map((coluna) => protegerCelula(coluna.titulo)).join(SEPARADOR);
  const corpo = linhas.map((linha) => colunas.map((coluna) => protegerCelula(linha[coluna.campo])).join(SEPARADOR));
  // O "﻿" (BOM) avisa o Excel que o arquivo é UTF-8 (senão os acentos quebram).
  return `﻿${[cabecalho, ...corpo].join('\r\n')}\r\n`;
}

// Divide uma linha em células, respeitando campos entre aspas.
// Ex.: 'a;"b;c";d' -> ['a', 'b;c', 'd']
function dividirLinha(linha) {
  const celulas = [];
  let atual = '';
  let dentroDeAspas = false;

  for (let i = 0; i < linha.length; i += 1) {
    const caractere = linha[i];
    if (dentroDeAspas) {
      if (caractere === '"' && linha[i + 1] === '"') {
        atual += '"';
        i += 1;
      } else if (caractere === '"') {
        dentroDeAspas = false;
      } else {
        atual += caractere;
      }
    } else if (caractere === '"') {
      dentroDeAspas = true;
    } else if (caractere === SEPARADOR) {
      celulas.push(atual.trim());
      atual = '';
    } else {
      atual += caractere;
    }
  }
  celulas.push(atual.trim());
  return celulas;
}

// Transforma o texto do CSV em uma lista de objetos usando o cabeçalho.
// Retorna também o número da linha no arquivo, para mensagens de erro.
function lerCsv(texto) {
  const linhas = String(texto)
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .map((conteudo, indice) => ({ conteudo, numero: indice + 1 }))
    .filter((linha) => linha.conteudo.trim() !== '');

  if (!linhas.length) return { cabecalho: [], registros: [] };

  const cabecalho = dividirLinha(linhas[0].conteudo).map((titulo) => titulo.toLowerCase());
  const registros = linhas.slice(1).map((linha) => {
    const celulas = dividirLinha(linha.conteudo);
    const registro = { linha: linha.numero };
    cabecalho.forEach((titulo, indice) => {
      registro[titulo] = celulas[indice] ?? '';
    });
    return registro;
  });

  return { cabecalho, registros };
}

module.exports = { gerarCsv, lerCsv, dividirLinha, protegerCelula };
