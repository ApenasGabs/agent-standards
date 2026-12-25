import { existsSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

/** Entrada ilegível ou fora do formato: o `design-diff` sai com código 2. */
export class DesignInputError extends Error {}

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
  if (entry.method === 0) return Buffer.from(data);
  if (entry.method === 8) return inflateRawSync(data);
  throw new DesignInputError(`zip com compressão não suportada (${entry.method}) em "${name}"`);
};

const validate = (doc, label) => {
  const ok = doc && typeof doc === 'object' && doc.nodes && typeof doc.nodes === 'object' && !Array.isArray(doc.nodes) && Array.isArray(doc.pages);
  if (!ok) throw new DesignInputError(`${label}: document.json fora do formato FigCraft (esperado "nodes" como objeto e "pages" como lista)`);
  return doc;
};

/** Decodifica um `.figcraft` (zip) ou `document.json` a partir do conteúdo bruto. */
export const parseDesignDocument = (buf, label = 'arquivo') => {
  let text = buf;
  if (Buffer.isBuffer(buf) && isZip(buf)) {
    const json = readZipEntry(buf, 'document.json');
    if (!json) throw new DesignInputError(`${label}: zip sem document.json (não é um arquivo .figcraft)`);
    text = json;
  }
  try {
    return validate(JSON.parse(text.toString('utf-8')), label);
  } catch (err) {
    if (err instanceof DesignInputError) throw err;
    throw new DesignInputError(`${label}: JSON inválido (${err.message})`);
  }
};

/** Carrega um arquivo de design do disco (`.figcraft` ou `document.json`). */
export const loadDesignDocument = (path) => {
  if (!path) throw new DesignInputError('caminho do arquivo não informado');
  if (!existsSync(path)) throw new DesignInputError(`${path}: arquivo não encontrado`);
  return parseDesignDocument(readFileSync(path), path);
};
