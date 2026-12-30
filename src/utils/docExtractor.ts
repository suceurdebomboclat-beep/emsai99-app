import { strFromU8, unzlibSync, unzipSync } from 'fflate';

export interface ExtractedDocument {
  name: string;
  kind: 'pdf' | 'epub' | 'text';
  text: string;
  wordCount: number;
  unitCount: number;
  unitLabel: string;
}

const MAX_EXTRACTED_CHARS = 120_000;

function countWords(text: string): number {
  const t = text.trim();
  if (!t) return 0;
  return t.split(/\s+/).length;
}

function stripXmlToText(xml: string): string {
  return xml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|br|tr|section|article)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 65535 ? String.fromCharCode(code) : ' ';
    })
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractTextFromEpub(file: File): Promise<ExtractedDocument> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const archive = unzipSync(buf);
  const htmlKeys = Object.keys(archive)
    .filter((k) => /\.(xhtml|html|htm)$/i.test(k) && !/toc\.|nav\./i.test(k))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  if (htmlKeys.length === 0) {
    throw new Error('Aucun chapitre texte détecté dans cet ePub.');
  }

  const sections: string[] = [];
  let totalLen = 0;
  for (const key of htmlKeys) {
    if (totalLen >= MAX_EXTRACTED_CHARS) break;
    const raw = strFromU8(archive[key]);
    const text = stripXmlToText(raw);
    if (text.length < 20) continue;
    sections.push(text);
    totalLen += text.length;
  }

  const merged = sections.join('\n\n').slice(0, MAX_EXTRACTED_CHARS).trim();
  if (!merged) {
    throw new Error('Impossible d’extraire du texte lisible depuis cet ePub.');
  }

  return {
    name: file.name,
    kind: 'epub',
    text: merged,
    wordCount: countWords(merged),
    unitCount: sections.length,
    unitLabel: sections.length > 1 ? 'chapitres' : 'chapitre',
  };
}

function decodePdfLiteralString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') { out += '\n'; i += 1; continue; }
      if (next === 'r') { out += '\r'; i += 1; continue; }
      if (next === 't') { out += '\t'; i += 1; continue; }
      if (next === 'b' || next === 'f') { i += 1; continue; }
      if (next === '(' || next === ')' || next === '\\') { out += next; i += 1; continue; }
      const oct = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/);
      if (oct) {
        out += String.fromCharCode(parseInt(oct[0], 8));
        i += oct[0].length;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function extractTextFromPdfContentStream(content: string): string {
  const chunks: string[] = [];
  const tjMatches = content.matchAll(/\((?:\\.|[^\\()])*\)\s*Tj/g);
  for (const m of tjMatches) {
    const inner = m[0].slice(1, m[0].lastIndexOf(')'));
    chunks.push(decodePdfLiteralString(inner));
  }

  const tjArrayMatches = content.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
  for (const m of tjArrayMatches) {
    const arr = m[1];
    const parts = arr.matchAll(/\((?:\\.|[^\\()])*\)/g);
    let line = '';
    for (const p of parts) {
      line += decodePdfLiteralString(p[0].slice(1, -1));
    }
    if (line.trim()) chunks.push(line);
  }

  return chunks
    .join(' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\u00C0-\u024F\u2010-\u2027€]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function extractTextFromPdf(file: File): Promise<ExtractedDocument> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const latin = new TextDecoder('latin1').decode(bytes);
  const pageCount = Math.max(1, (latin.match(/\/Type\s*\/Page\b/g) ?? []).length);

  const chunks: string[] = [];
  let cursor = 0;
  let totalLen = 0;
  const maxStreams = 160;
  let streamsChecked = 0;

  while (cursor < bytes.length && streamsChecked < maxStreams && totalLen < MAX_EXTRACTED_CHARS) {
    const streamIdx = latin.indexOf('stream', cursor);
    if (streamIdx === -1) break;
    const endStreamIdx = latin.indexOf('endstream', streamIdx + 6);
    if (endStreamIdx === -1) break;

    streamsChecked += 1;
    let startData = streamIdx + 6;
    if (bytes[startData] === 0x0d && bytes[startData + 1] === 0x0a) startData += 2;
    else if (bytes[startData] === 0x0a || bytes[startData] === 0x0d) startData += 1;

    let endData = endStreamIdx;
    while (endData > startData && (bytes[endData - 1] === 0x0a || bytes[endData - 1] === 0x0d)) {
      endData -= 1;
    }

    const headerSlice = latin.slice(Math.max(0, streamIdx - 320), streamIdx);
    const slice = bytes.subarray(startData, endData);

    let decoded = '';
    if (/\/FlateDecode/i.test(headerSlice) && slice.length > 2) {
      try {
        const inflated = unzlibSync(slice);
        decoded = new TextDecoder('latin1').decode(inflated);
      } catch {
        // skip non-zlib stream
      }
    } else if (!/\/DCTDecode|\/JPXDecode|\/CCITTFaxDecode/i.test(headerSlice)) {
      decoded = latin.slice(startData, endData);
    }

    if (decoded && (decoded.includes('Tj') || decoded.includes('TJ'))) {
      const txt = extractTextFromPdfContentStream(decoded);
      if (txt.length >= 6) {
        chunks.push(txt);
        totalLen += txt.length;
      }
    }

    cursor = endStreamIdx + 9;
  }

  const merged = chunks.join('\n\n').slice(0, MAX_EXTRACTED_CHARS).trim();
  if (merged.length < 30) {
    throw new Error(
      'Ce PDF semble scanné (images uniquement) ou protégé par chiffrement. Essayez un PDF texte ou convertissez-le.'
    );
  }

  return {
    name: file.name,
    kind: 'pdf',
    text: merged,
    wordCount: countWords(merged),
    unitCount: pageCount,
    unitLabel: pageCount > 1 ? 'pages' : 'page',
  };
}

export async function extractDocumentText(file: File): Promise<ExtractedDocument> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.epub')) return extractTextFromEpub(file);
  if (lower.endsWith('.pdf')) return extractTextFromPdf(file);
  const raw = (await file.text()).replace(/\0/g, '').slice(0, MAX_EXTRACTED_CHARS).trim();
  if (!raw) throw new Error('Ce fichier est vide.');
  const lines = raw.split(/\r?\n/).length;
  return {
    name: file.name,
    kind: 'text',
    text: raw,
    wordCount: countWords(raw),
    unitCount: lines,
    unitLabel: lines > 1 ? 'lignes' : 'ligne',
  };
}
