// Pure local offline assistant (zero network, zero eval/Function)

function safeEvalArithmetic(expr: string): number | null {
  const cleaned = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
  if (!cleaned || !/^[0-9+\-*/().%^]+$/.test(cleaned)) return null;

  let pos = 0;
  function parseExpr(): number {
    let val = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }
  function parseTerm(): number {
    let val = parsePower();
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/' || cleaned[pos] === '%')) {
      const op = cleaned[pos++];
      const rhs = parsePower();
      if (op === '*') val *= rhs;
      else if (op === '/') val = rhs === 0 ? NaN : val / rhs;
      else val = rhs === 0 ? NaN : val % rhs;
    }
    return val;
  }
  function parsePower(): number {
    let val = parseUnary();
    if (pos < cleaned.length && cleaned[pos] === '^') {
      pos += 1;
      val = Math.pow(val, parsePower());
    }
    return val;
  }
  function parseUnary(): number {
    if (cleaned[pos] === '+') { pos += 1; return parseUnary(); }
    if (cleaned[pos] === '-') { pos += 1; return -parseUnary(); }
    if (cleaned[pos] === '(') {
      pos += 1;
      const val = parseExpr();
      if (cleaned[pos] !== ')') return NaN;
      pos += 1;
      return val;
    }
    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) pos += 1;
    if (pos === start) return NaN;
    return Number(cleaned.slice(start, pos));
  }

  const result = parseExpr();
  if (pos !== cleaned.length || !Number.isFinite(result)) return null;
  return result;
}

function randomPassword(length = 16): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-';
  const buf = new Uint32Array(Math.min(Math.max(length, 8), 48));
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => chars[n % chars.length]).join('');
}

const OFFLINE_IDEAS = [
  'Un carnet minimaliste hors-ligne qui transforme tes notes vocales en fiches de révision.',
  'Un tableau de bord personnel pour suivre tes habitudes et tes objectifs sur 30 jours.',
  'Un générateur de palettes de couleurs accessibles avec export CSS/Tailwind en 1 clic.',
  'Un mini outil de planification de révisions espacées (méthode Leitner).',
  'Un studio de snippets de code personnel avec recherche instantanée et aperçu live.',
];

export function answerOfflineQuery(rawInput: string, memoryFacts: string[]): string {
  const text = rawInput.trim();
  const lower = text.toLowerCase();

  if (!text) {
    return 'Mode hors-ligne actif. Demande-moi un calcul, une conversion (`10 km en miles`, `25 °C en °F`), un mot de passe, un UUID, l’heure, ou consulte ta mémoire.';
  }

  // UUID generator
  if (/\buuid\b/.test(lower)) {
    const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `ems-${Date.now()}`;
    return `**UUID généré localement :**\n\`\`\`text\n${id}\n\`\`\``;
  }

  // Password generator
  if (/mot de passe|password|mdp/.test(lower)) {
    const lenMatch = lower.match(/\b(\d{1,2})\b/);
    const len = lenMatch ? Math.min(Math.max(Number(lenMatch[1]), 8), 48) : 16;
    return `**Mot de passe sécurisé (${len} caractères) :**\n\`\`\`text\n${randomPassword(len)}\n\`\`\`\nGénéré localement sans aucune requête réseau.`;
  }

  // Base64 encode/decode
  const b64Enc = text.match(/^(?:base64|encode)\s+(.+)/i);
  if (b64Enc) {
    try {
      const bytes = new TextEncoder().encode(b64Enc[1]);
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      return `**Base64 encodé :**\n\`\`\`text\n${btoa(bin)}\n\`\`\``;
    } catch {
      return 'Impossible d’encoder ce texte en Base64.';
    }
  }
  const b64Dec = text.match(/^decode\s+([A-Za-z0-9+/=]+)$/i);
  if (b64Dec) {
    try {
      const bin = atob(b64Dec[1]);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return `**Base64 décodé :**\n\`\`\`text\n${new TextDecoder().decode(bytes)}\n\`\`\``;
    } catch {
      return 'Chaîne Base64 invalide.';
    }
  }

  // Creator identity
  if (/(qui t['’]a cr[eé][eé]|ton cr[eé]ateur|qui es[- ]tu|ems studio|enes|akbulut)/i.test(lower)) {
    return "Je suis **EMS**, créé par **Ems Studio's** (**Enes Akbulut** et **Emir**). Mode hors-ligne ultra-léger actif sur ton appareil.";
  }

  // Date & time
  if (/(quelle heure|quel jour|date d['’]aujourd|on est le)/i.test(lower)) {
    const now = new Date();
    const dateStr = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const timeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return `Nous sommes le **${dateStr}** et il est **${timeStr}** (heure locale de ton appareil).`;
  }

  // Unit conversions
  const conv = lower.match(/(-?\d+(?:[.,]\d+)?)\s*(km|cm|miles?|mi|m|kg|lbs?|lb|g|°?c|°?f)\s+(?:en|to|vers)\s+(km|cm|miles?|mi|m|kg|lbs?|lb|g|°?c|°?f)(?![a-z])/i);
  if (conv) {
    const val = Number(conv[1].replace(',', '.'));
    const u1 = conv[2].replace('°', '').replace('miles', 'mi').replace('mile', 'mi').replace('lbs', 'lb');
    const u2 = conv[3].replace('°', '').replace('miles', 'mi').replace('mile', 'mi').replace('lbs', 'lb');
    let out: number | null = null;
    if (u1 === 'km' && u2 === 'mi') out = val * 0.621371;
    else if (u1 === 'mi' && u2 === 'km') out = val * 1.60934;
    else if (u1 === 'km' && u2 === 'm') out = val * 1000;
    else if (u1 === 'm' && u2 === 'km') out = val / 1000;
    else if (u1 === 'm' && u2 === 'cm') out = val * 100;
    else if (u1 === 'cm' && u2 === 'm') out = val / 100;
    else if (u1 === 'kg' && u2 === 'lb') out = val * 2.20462;
    else if (u1 === 'lb' && u2 === 'kg') out = val * 0.453592;
    else if (u1 === 'kg' && u2 === 'g') out = val * 1000;
    else if (u1 === 'g' && u2 === 'kg') out = val / 1000;
    else if (u1 === 'c' && u2 === 'f') out = val * 9 / 5 + 32;
    else if (u1 === 'f' && u2 === 'c') out = (val - 32) * 5 / 9;
    if (out !== null) {
      return `**Conversion locale :** ${val} ${conv[2]} = **${out.toFixed(2).replace('.', ',')} ${conv[3]}**`;
    }
  }

  // Memory recall
  if (/(mémoire|memoire|tu retiens|tu sais quoi|mes infos|souviens)/i.test(lower)) {
    if (memoryFacts.length === 0) {
      return 'Ta mémoire locale est vide pour le moment. Tu peux ajouter des faits dans **Paramètres → Mémoire EMS**.';
    }
    return `**Mémoire EMS locale (${memoryFacts.length}) :**\n${memoryFacts.map((f) => `- ${f}`).join('\n')}`;
  }

  // Word counter
  if (lower.startsWith('compte ')) {
    const sample = text.slice(7).trim();
    const words = sample ? sample.split(/\s+/).length : 0;
    return `**Analyse locale :** ${words} mot${words > 1 ? 's' : ''} · ${sample.length} caractères · ${sample.replace(/\s+/g, '').length} sans espaces.`;
  }

  // Ideas offline
  if (/id[eé]e|brainstorm|projet|inspire/.test(lower)) {
    const picks = [...OFFLINE_IDEAS].sort(() => Math.random() - 0.5).slice(0, 3);
    return `**3 idées hors-ligne :**\n${picks.map((i, idx) => `${idx + 1}. ${i}`).join('\n')}`;
  }

  // Math expression detection
  const strippedMath = text
    .replace(/^(calcul|calcule|combien font|combien fait|=)\s*/i, '')
    .replace(/\?+$/, '')
    .trim();
  const mathRes = safeEvalArithmetic(strippedMath);
  if (mathRes !== null) {
    const formatted = Number.isInteger(mathRes) ? String(mathRes) : mathRes.toFixed(4).replace(/\.?0+$/, '');
    return `**Calcul local :** ${strippedMath} = **${formatted.replace('.', ',')}**`;
  }

  // Fallback
  return (
    `⚡ **Mode hors-ligne actif** (aucun appel réseau).\n\n` +
    `Je peux déjà exécuter localement :\n` +
    `- **Calculs** : \`(120 * 1.2) + 45 / 3\`\n` +
    `- **Conversions** : \`10 km en miles\`, \`25 °C en °F\`, \`5 kg en lb\`\n` +
    `- **Sécurité** : \`mot de passe 20\` ou \`uuid\`\n` +
    `- **Base64** : \`base64 bonjour\` ou \`decode Ym9uam91cg==\`\n` +
    `- **Mémoire & heure** : \`ma mémoire\`, \`quelle heure ?\`, \`idée de projet\`\n\n` +
    `Désactive le mode hors-ligne dès que tu veux utiliser le web en direct et le raisonnement complet d’EMS.`
  );
}
