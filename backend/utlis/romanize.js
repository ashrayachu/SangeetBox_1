// Rule-based romanization of lyrics into casual English letters
// (Manglish, Hinglish, Tanglish, ...) plus Korean Hangul.
//
// All Indian scripts in Unicode share one layout: the same letter sits at the same
// offset inside each script's block. So one table (keyed by offset) covers them all,
// with a few per-script rules for how people actually type them.

const INDIC = [
  { script: "devanagari", base: 0x0900, style: "north" },
  { script: "bengali", base: 0x0980, style: "north" },
  { script: "gurmukhi", base: 0x0a00, style: "north" },
  { script: "gujarati", base: 0x0a80, style: "north" },
  { script: "oriya", base: 0x0b00, style: "north" },
  { script: "tamil", base: 0x0b80, style: "south" },
  { script: "telugu", base: 0x0c00, style: "south" },
  { script: "kannada", base: 0x0c80, style: "south" },
  { script: "malayalam", base: 0x0d00, style: "south" },
];

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;

const ZWNJ = 0x200c;
const ZWJ = 0x200d;

// Independent vowels and vowel signs, as abstract vowel codes.
const INDEPENDENT_VOWELS = {
  0x05: "a", 0x06: "A", 0x07: "i", 0x08: "I", 0x09: "u", 0x0a: "U", 0x0b: "R", 0x0c: "L",
  0x0d: "e", 0x0e: "e", 0x0f: "E", 0x10: "ai", 0x11: "o", 0x12: "o", 0x13: "O", 0x14: "au",
  0x60: "R", 0x61: "L",
};
const VOWEL_SIGNS = {
  0x3e: "A", 0x3f: "i", 0x40: "I", 0x41: "u", 0x42: "U", 0x43: "R", 0x44: "R", 0x45: "e",
  0x46: "e", 0x47: "E", 0x48: "ai", 0x49: "o", 0x4a: "o", 0x4b: "O", 0x4c: "au", 0x57: "au",
  0x62: "L", 0x63: "L",
};

const CONSONANTS = {
  0x15: "k", 0x16: "kh", 0x17: "g", 0x18: "gh", 0x19: "ng",
  0x1a: "ch", 0x1b: "chh", 0x1c: "j", 0x1d: "jh", 0x1e: "ny",
  0x1f: "t", 0x20: "th", 0x21: "d", 0x22: "dh", 0x23: "n",
  0x24: "t", 0x25: "th", 0x26: "d", 0x27: "dh", 0x28: "n", 0x29: "n",
  0x2a: "p", 0x2b: "ph", 0x2c: "b", 0x2d: "bh", 0x2e: "m",
  0x2f: "y", 0x30: "r", 0x31: "r", 0x32: "l", 0x33: "l", 0x34: "zh", 0x35: "v",
  0x36: "sh", 0x37: "sh", 0x38: "s", 0x39: "h",
  // Devanagari letters with a precomposed nukta
  0x58: "q", 0x59: "kh", 0x5a: "gh", 0x5b: "z", 0x5c: "d", 0x5d: "dh", 0x5e: "f", 0x5f: "y",
};
// Consonant + nukta (Urdu sounds in Hindi songs)
const NUKTA = { 0x15: "q", 0x16: "kh", 0x17: "gh", 0x1c: "z", 0x2b: "f", 0x21: "d", 0x22: "dh", 0x2f: "y" };

// Malayalam chillu letters (atomic forms)
const MALAYALAM_CHILLU = { 0x7a: "n", 0x7b: "n", 0x7c: "r", 0x7d: "l", 0x7e: "l", 0x7f: "k", 0x4e: "r" };

const LABIALS = new Set([0x2a, 0x2b, 0x2c, 0x2d, 0x2e]);
const NASALS = new Set([0x19, 0x1e, 0x23, 0x28, 0x29, 0x2e]);

const blockOf = (code) => INDIC.find((b) => code >= b.base && code < b.base + 0x80);

// ---- Indic -----------------------------------------------------------------

function parseWord(offsets, script) {
  const units = [];
  const last = () => units[units.length - 1];
  for (const o of offsets) {
    if (o === "ZWJ") {
      if (last()?.vowel === null) last().chillu = true;
      continue;
    }
    if (o === "ZWNJ") continue;
    if (script === "malayalam" && MALAYALAM_CHILLU[o]) {
      units.push({ type: "X", text: MALAYALAM_CHILLU[o] });
    } else if (CONSONANTS[o] && !(o >= 0x58 && script !== "devanagari")) {
      units.push({ type: "C", off: o, vowel: "a", nukta: false });
    } else if (INDEPENDENT_VOWELS[o]) {
      units.push({ type: "V", vowel: INDEPENDENT_VOWELS[o] });
    } else if (VOWEL_SIGNS[o]) {
      if (last()?.type === "C") last().vowel = VOWEL_SIGNS[o];
      else units.push({ type: "V", vowel: VOWEL_SIGNS[o] });
    } else if (o === 0x4d) {
      if (last()?.type === "C") last().vowel = null; // virama: no vowel
    } else if (o === 0x3c) {
      if (last()?.type === "C") last().nukta = true;
    } else if (o === 0x01 || o === 0x02) {
      if (last()) last().nasal = o === 0x02 ? "anusvara" : "candra";
      else units.push({ type: "X", text: "m" });
    } else if (o === 0x03) {
      if (last()) last().visarga = true;
    } else if (o >= 0x66 && o <= 0x6f) {
      units.push({ type: "X", text: String(o - 0x66) });
    } else if (o === 0x50 && script === "devanagari") {
      units.push({ type: "X", text: "om" });
    }
    // anything else (danda, avagraha, accents) is dropped
  }
  return units;
}

// Hindi (and similar) don't pronounce many written "a" vowels: "मुझको" is "mujhko".
function deleteSchwas(units) {
  const hasVowel = (u) => u && (u.type === "V" || (u.type === "C" && u.vowel !== null));
  for (let i = units.length - 1; i > 0; i--) {
    const u = units[i];
    if (u.type !== "C" || u.vowel !== "a" || u.nasal || u.visarga) continue;
    const prev = units[i - 1];
    const next = units[i + 1];
    if (!next) {
      u.vowel = null; // word-final: "dil", "dard", "ishq"
    } else if (hasVowel(prev) && !prev.nasal && next.type === "C" && next.vowel !== null) {
      // between vowels, unless the previous syllable ends in a nasal ("zindagi")
      u.vowel = null;
    }
  }
}

function renderVowel(code, style, isFirst, isLast) {
  if (style === "south") {
    return { a: "a", A: "aa", i: "i", I: "ee", u: "u", U: "oo", R: "ru", L: "lu", e: "e", E: "e", ai: "ai", o: "o", O: "o", au: "au" }[code];
  }
  switch (code) {
    case "A": return isFirst ? "aa" : "a";
    case "I": return isLast ? "i" : "ee";
    case "U": return isLast ? "u" : "oo";
    case "R": return "ri";
    case "L": return "li";
    case "E": return "e";
    case "O": return "o";
    default: return code;
  }
}

function consonantRoman(u, script, style) {
  let r = (u.nukta && NUKTA[u.off]) || CONSONANTS[u.off];
  if (style === "south" && (u.off === 0x24 || u.off === 0x25)) r = "th"; // dental t
  if (script === "malayalam" || script === "tamil") {
    if (u.off === 0x1e) r = "nj";
  }
  if (script === "tamil" && u.off === 0x1a) r = "s";
  return r;
}

// Tamil has no separate letters for g/d/b: க ட த ப sound voiced between vowels
// and after nasals ("அது" = "adhu", "வந்து" = "vandhu"), voiceless otherwise.
const TAMIL_VOICED = { 0x15: "g", 0x1f: "d", 0x24: "dh", 0x2a: "b" };

function romanizeIndicWord(offsets, block) {
  const { script, style } = block;
  const units = parseWord(offsets, script);
  if (style === "north" && script !== "bengali" && script !== "oriya") deleteSchwas(units);

  let out = "";
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const prev = units[i - 1];
    const next = units[i + 1];
    const isFirst = i === 0;
    const isLast = i === units.length - 1;

    if (u.type === "X") {
      out += u.text;
      continue;
    }

    if (u.type === "C") {
      let r = consonantRoman(u, script, style);
      const nextC = next?.type === "C" ? next : null;
      const prevCluster = prev?.type === "C" && prev.vowel === null ? prev : null;
      // first half of a cluster ("ട്ട", "ட்ட"): stays hard
      const beforeCluster = u.vowel === null && !!nextC;

      if (script === "tamil" && TAMIL_VOICED[u.off]) {
        const geminate = prevCluster && prevCluster.off === u.off;
        const afterNasal = prevCluster && NASALS.has(prevCluster.off);
        const afterVowel = prev && (prev.type === "V" || (prev.type === "C" && prev.vowel !== null));
        if (!geminate && !beforeCluster && (afterNasal || afterVowel)) r = TAMIL_VOICED[u.off];
      }
      if (script === "tamil" && u.off === 0x1a && prevCluster?.off === 0x1a) r = "ch"; // ச்ச
      if (u.off === 0x1a && prevCluster?.off === 0x1e) r = "j"; // ஞ்ச / ഞ്ച "nj"
      // Malayalam ട between vowels sounds like "d" ("evide")
      if (script === "malayalam" && u.off === 0x1f && !prevCluster && !beforeCluster && prev && (prev.type === "V" || prev.vowel)) r = "d";
      if (script === "malayalam" && u.off === 0x1f && !beforeCluster && prevCluster && NASALS.has(prevCluster.off)) r = "d"; // ണ്ട "nd"
      if (script === "malayalam" && u.off === 0x31 && prevCluster && (prevCluster.off === 0x28 || prevCluster.off === 0x31)) {
        r = "t"; // ന്റ "nt", റ്റ "tt"
      }
      if (script === "tamil" && u.off === 0x31 && prevCluster?.off === 0x29) r = "dr"; // ன்ற "ndr"
      if (script === "tamil" && u.off === 0x31 && prevCluster?.off === 0x31) r = "r"; // ற்ற "tr"

      // A consonant without a vowel, before another consonant
      if (u.vowel === null && nextC) {
        if (nextC.off === u.off && r.length > 1 && r[1] === "h") r = r[0]; // "tth", "cch"
        else if (u.off === 0x1a && nextC.off === 0x1b) r = ""; // ച്ഛ / च्छ "chh"
        else if ((u.off === 0x19 || u.off === 0x1e) && (nextC.off === u.off || nextC.off === u.off - 4)) r = "n"; // ങ്ങ ங்க ഞ്ഞ
        else if (script === "malayalam" && u.off === 0x31 && nextC.off === 0x31) r = "t";
        else if (script === "tamil" && u.off === 0x31 && nextC.off === 0x31) r = "t";
      }
      if (script === "malayalam" && u.off === 0x19 && prevCluster?.off === 0x19) r = "g";
      if (script === "malayalam" && u.off === 0x1e && prevCluster?.off === 0x1e) r = "j";
      out += r;

      if (u.vowel === null) {
        // Malayalam words ending in a consonant + virama end in a short "u" (ആണ് = "aanu")
        if (script === "malayalam" && isLast && !u.chillu) out += "u";
      } else {
        out += renderVowel(u.vowel, style, false, isLast);
      }
    } else if (u.type === "V") {
      out += renderVowel(u.vowel, style, isFirst, isLast);
    }

    if (u.nasal === "candra") out += "n";
    else if (u.nasal === "anusvara") {
      const nextC = next?.type === "C" ? next : null;
      if (nextC) out += LABIALS.has(nextC.off) ? "m" : "n";
      else out += style === "south" ? "m" : "n";
    }
    if (u.visarga) out += "h";
  }
  return out;
}

// ---- Korean (Revised Romanization, simplified) ------------------------------

const KO_INITIAL = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const KO_MEDIAL = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const KO_FINAL = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];
// A final consonant moves onto a following vowel: 사랑이 = "sarangi", 있어 = "isseo"
const KO_FINAL_LIAISON = ["", "g", "kk", "ks", "n", "nj", "nh", "d", "r", "lg", "lm", "lb", "ls", "lt", "lp", "lh", "m", "b", "bs", "s", "ss", "ng", "j", "ch", "k", "t", "p", "h"];

function romanizeHangul(text) {
  const chars = [...text];
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const code = chars[i].codePointAt(0);
    if (code < HANGUL_START || code > HANGUL_END) {
      out += chars[i];
      continue;
    }
    const s = code - HANGUL_START;
    const initial = Math.floor(s / 588);
    const medial = Math.floor((s % 588) / 28);
    const final = s % 28;
    out += KO_INITIAL[initial] + KO_MEDIAL[medial];
    if (final) {
      const nextCode = chars[i + 1]?.codePointAt(0);
      const nextStartsWithVowel =
        nextCode >= HANGUL_START && nextCode <= HANGUL_END && Math.floor((nextCode - HANGUL_START) / 588) === 11;
      out += nextStartsWithVowel && final !== 21 ? KO_FINAL_LIAISON[final] : KO_FINAL[final];
    }
  }
  return out;
}

// ---- Public API ------------------------------------------------------------

// The main non-Latin script of a text ("malayalam", "devanagari", "korean", ...),
// or null when it is already in Latin letters (or a script we can't romanize).
function detectScript(text) {
  const counts = {};
  for (const ch of String(text || "")) {
    const code = ch.codePointAt(0);
    const block = blockOf(code);
    const key = block ? block.script : code >= HANGUL_START && code <= HANGUL_END ? "korean" : null;
    if (key) counts[key] = (counts[key] || 0) + 1;
  }
  const [best] = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return best && best[1] >= 3 ? best[0] : null;
}

function romanize(text) {
  const input = String(text || "");
  let out = "";
  let word = [];
  let wordBlock = null;

  const flush = () => {
    if (word.length) out += romanizeIndicWord(word, wordBlock);
    word = [];
    wordBlock = null;
  };

  for (const ch of input) {
    const code = ch.codePointAt(0);
    const block = blockOf(code);
    if (block) {
      if (wordBlock && wordBlock !== block) flush();
      wordBlock = block;
      word.push(code - block.base);
    } else if ((code === ZWJ || code === ZWNJ) && wordBlock) {
      word.push(code === ZWJ ? "ZWJ" : "ZWNJ");
    } else {
      flush();
      out += ch;
    }
  }
  flush();
  return romanizeHangul(out);
}

module.exports = { romanize, detectScript };
