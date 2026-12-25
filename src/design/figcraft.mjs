import { existsSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

/** Entrada ilegível ou fora do formato: o `design-diff` sai com código 2. */
export class DesignInputError extends Error {}

/** Digest dos arquivos anexos do zip (`images/*`): fica fora das chaves enumeráveis do documento. */
export const DESIGN_ASSETS = Symbol('designAssets');

const SIG_EOCD = 0x06054b50;
const SIG_EOCD64 = 0x06064b50;
const SIG_EOCD64_LOCATOR = 0x07064b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_LOCAL = 0x04034b50;
const MAX32 = 0xffffffff;
const MAX16 = 0xffff;

const isZip = (buf) => buf.length >= 4 && buf.readUInt32LE(0) === SIG_LOCAL;

const findEocd = (buf) => {
  const stop = Math.max(0, buf.length - 22 - MAX16);
  for (let i = buf.length - 22; i >= stop; i -= 1) {
    if (buf.readUInt32LE(i) === SIG_EOCD) return i;
  }
  throw new DesignInputError('zip sem diretório central (arquivo truncado ou não é .figcraft)');
};

const readCentralDirectory = (buf) => {
  const eocd = findEocd(buf);
  let count = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  if (count === MAX16 || offset === MAX32) {
    const locator = eocd - 20;
    if (locator < 0 || buf.readUInt32LE(locator) !== SIG_EOCD64_LOCATOR) throw new DesignInputError('zip64 sem localizador do diretório central');
    const eocd64 = Number(buf.readBigUInt64LE(locator + 8));
    if (buf.readUInt32LE(eocd64) !== SIG_EOCD64) throw new DesignInputError('zip64 com diretório central inválido');
    count = Number(buf.readBigUInt64LE(eocd64 + 32));
    offset = Number(buf.readBigUInt64LE(eocd64 + 48));
  }
  return { count, offset };
};

// Campos de 32 bits saturados vêm, nesta ordem, no extra field zip64 (0x0001).
const applyZip64Extra = (buf, start, length, entry) => {
  let p = start;
  while (p + 4 <= start + length) {
    const id = buf.readUInt16LE(p);
    const size = buf.readUInt16LE(p + 2);
    if (id === 0x0001) {
      let q = p + 4;
      for (const key of ['uncompressed', 'compressed', 'localOffset']) {
        if (entry[key] === MAX32) {
          if (q + 8 > p + 4 + size) throw new DesignInputError('zip64 com extra field truncado');
          entry[key] = Number(buf.readBigUInt64LE(q));
          q += 8;
        }
      }
      return;
    }
    p += 4 + size;
  }
};

const listEntries = (buf) => {
  const { count, offset } = readCentralDirectory(buf);
  const entries = [];
  let p = offset;
  for (let i = 0; i < count; i += 1) {
    if (buf.readUInt32LE(p) !== SIG_CENTRAL) throw new DesignInputError('zip com entrada corrompida no diretório central');
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const entry = {
      method: buf.readUInt16LE(p + 10),
      crc: buf.readUInt32LE(p + 16),
      compressed: buf.readUInt32LE(p + 20),
      uncompressed: buf.readUInt32LE(p + 24),
      localOffset: buf.readUInt32LE(p + 42),
      name: buf.toString('utf-8', p + 46, p + 46 + nameLen),
    };
    applyZip64Extra(buf, p + 46 + nameLen, extraLen, entry);
    entries.push(entry);
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
};

/** Extrai uma entrada de um zip (stored ou deflate) usando só `node:zlib`. */
export const readZipEntry = (buf, name) => {
  const entry = listEntries(buf).find((e) => e.name === name);
  if (!entry) return null;
  const p = entry.localOffset;
  if (buf.readUInt32LE(p) !== SIG_LOCAL) throw new DesignInputError(`zip com cabeçalho local inválido em "${name}"`);
  const start = p + 30 + buf.readUInt16LE(p + 26) + buf.readUInt16LE(p + 28);
  const data = buf.subarray(start, start + entry.compressed);
  if (data.length !== entry.compressed) throw new DesignInputError(`zip truncado em "${name}"`);
  if (entry.method === 0) return Buffer.from(data);
  if (entry.method === 8) {
    try {
      return inflateRawSync(data);
    } catch (err) {
      throw new DesignInputError(`zip com dados corrompidos em "${name}" (${err.message})`);
    }
  }
  throw new DesignInputError(`zip com compressão não suportada (${entry.method}) em "${name}"`);
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const checkIdList = (list, where, fail) => {
  if (!Array.isArray(list)) fail(`"${where}" deve ser uma lista`);
  list.forEach((item, i) => {
    if (!isObject(item) || item.id === undefined) fail(`"${where}[${i}]" deve ser um objeto com "id"`);
  });
};

// Valida a forma inteira antes do diff: entrada malformada é erro de entrada (2), nunca crash nem aprovação.
const validate = (doc, label) => {
  const fail = (msg) => {
    throw new DesignInputError(`${label}: document.json fora do formato FigCraft (${msg})`);
  };
  if (!isObject(doc)) fail('o documento deve ser um objeto');
  if (!isObject(doc.nodes)) fail('"nodes" deve ser um objeto');
  if (!Array.isArray(doc.pages)) fail('"pages" deve ser uma lista');
  for (const [id, node] of Object.entries(doc.nodes)) {
    if (!isObject(node)) fail(`nó "${id}" deve ser um objeto`);
    for (const key of ['bound', 'style', 'prototype']) {
      if (node[key] !== undefined && node[key] !== null && !isObject(node[key])) fail(`"${key}" do nó "${id}" deve ser um objeto`);
    }
  }
  if (doc.styles !== undefined) checkIdList(doc.styles, 'styles', fail);
  if (doc.variables !== undefined) {
    if (!isObject(doc.variables)) fail('"variables" deve ser um objeto');
    if (doc.variables.collections !== undefined) checkIdList(doc.variables.collections, 'variables.collections', fail);
    if (doc.variables.variables !== undefined) checkIdList(doc.variables.variables, 'variables.variables', fail);
  }
  for (const key of ['imageIndex', 'fonts', 'vectors']) if (doc[key] !== undefined && !Array.isArray(doc[key])) fail(`"${key}" deve ser uma lista`);
  return doc;
};

const imageDigests = (buf) => new Map(listEntries(buf).filter((e) => e.name.startsWith('images/')).map((e) => [e.name, `${e.crc}:${e.uncompressed}`]));

const readZip = (buf, label) => {
  try {
    const json = readZipEntry(buf, 'document.json');
    if (!json) throw new DesignInputError(`${label}: zip sem document.json (não é um arquivo .figcraft)`);
    return { json, images: imageDigests(buf) };
  } catch (err) {
    if (err instanceof DesignInputError) throw err.message.startsWith(label) ? err : new DesignInputError(`${label}: ${err.message}`);
    // Leituras fora dos limites do buffer (RangeError) indicam zip truncado ou adulterado.
    throw new DesignInputError(`${label}: zip corrompido (${err.message})`);
  }
};

/** Decodifica um `.figcraft` (zip) ou `document.json` a partir do conteúdo bruto. */
export const parseDesignDocument = (buf, label = 'arquivo') => {
  let text = buf;
  let images = null;
  if (Buffer.isBuffer(buf) && isZip(buf)) ({ json: text, images } = readZip(buf, label));
  let doc;
  try {
    doc = JSON.parse(text.toString('utf-8'));
  } catch (err) {
    throw new DesignInputError(`${label}: JSON inválido (${err.message})`);
  }
  validate(doc, label);
  if (images) Object.defineProperty(doc, DESIGN_ASSETS, { value: { images }, enumerable: false });
  return doc;
};

/** Carrega um arquivo de design do disco (`.figcraft` ou `document.json`). */
export const loadDesignDocument = (path) => {
  if (!path) throw new DesignInputError('caminho do arquivo não informado');
  if (!existsSync(path)) throw new DesignInputError(`${path}: arquivo não encontrado`);
  return parseDesignDocument(readFileSync(path), path);
};
