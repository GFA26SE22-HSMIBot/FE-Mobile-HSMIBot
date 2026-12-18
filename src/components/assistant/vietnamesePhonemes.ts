// Adapted for HSMIBot from datmt/tiny-voca-vi web/g2p.ts (Apache-2.0).
// Revision e8c71719fef64f2bafe6df7beb626be4cd81e5d7. See TinyVoca-NOTICE.txt.
// Changes: Vietnamese-only tokenizer, normalization by the caller, own-property check.
export const SPECIALS = ["<pad>", "<bos>", "<eos>", "<sp>", ",", ".", "?", "!", ";", ":", "—"];
export const PUNCTUATION = new Set([",", ".", "?", "!", ";", ":", "—"]);

const ONSETS = [
  "b", "m", "f", "v", "t", "tʰ", "d", "n", "l", "s", "z",
  "tɕ", "ɲ", "k", "x", "ɣ", "ŋ", "h", "p",
];
const VOWELS = [
  "i", "e", "ɛ", "ɯ", "ɤ", "ə", "aː", "a", "u", "o", "ɔ",
  "iə", "ɯə", "uə",
];
const GLIDES = ["w", "j"];
const EXTRA_CODAS = ["c"];

export const SYMBOLS: string[] = [...SPECIALS, ...ONSETS, ...VOWELS, ...GLIDES, ...EXTRA_CODAS];
export const SYMBOL_TO_ID: Record<string, number> = Object.fromEntries(SYMBOLS.map((s, i) => [s, i]));

const TONE_COMBINING: Record<string, number> = {
  "\u0300": 2, // huyền
  "\u0301": 3, // sắc
  "\u0309": 4, // hỏi
  "\u0303": 5, // ngã
  "\u0323": 6, // nặng
};

const ONSET_RULES: [string, string][] = [
  ["ngh", "ŋ"], ["ng", "ŋ"], ["nh", "ɲ"], ["ch", "tɕ"], ["tr", "tɕ"],
  ["th", "tʰ"], ["ph", "f"], ["kh", "x"], ["gh", "ɣ"], ["gi", "z"],
  ["qu", "kw"],
  ["b", "b"], ["m", "m"], ["v", "v"], ["t", "t"], ["đ", "d"],
  ["n", "n"], ["l", "l"], ["s", "s"], ["x", "s"], ["d", "z"],
  ["r", "z"], ["c", "k"], ["k", "k"], ["g", "ɣ"], ["h", "h"], ["p", "p"],
];

const CODA_RULES: [string, string][] = [
  ["ng", "ŋ"], ["nh", "ɲ"], ["ch", "c"],
  ["m", "m"], ["n", "n"], ["p", "p"], ["t", "t"], ["c", "k"],
];

type SylTok = [string, number, number];

const OVERRIDES: Record<string, SylTok[]> = {
  internet: [["i", 1, 1], ["n", 1, 2], ["t", 1, 0], ["ɤ", 1, 1], ["n", 3, 0], ["ɛ", 3, 1], ["t", 3, 2]],
  email: [["i", 1, 1], ["m", 1, 0], ["e", 1, 1], ["w", 1, 2]],
  video: [["v", 1, 0], ["i", 1, 1], ["d", 1, 0], ["e", 1, 1], ["o", 1, 1]],
  ai: [["aː", 1, 1], ["j", 1, 2]],
};

const DIGITS_VI = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
const VOWEL_CHARS = "aăâeêioôơuưy";

export function stripTone(syllable: string): [string, number] {
  const nfd = syllable.toLowerCase().normalize("NFD");
  let tone = 1;
  let kept = "";
  for (const ch of nfd) {
    if (ch in TONE_COMBINING) tone = TONE_COMBINING[ch];
    else kept += ch;
  }
  return [kept.normalize("NFC"), tone];
}

export function numberToWords(n: number): string {
  if (n < 0) return "âm " + numberToWords(-n);
  if (n < 10) return DIGITS_VI[n];
  if (n < 20) {
    if (n === 10) return "mười";
    if (n === 15) return "mười lăm";
    return "mười " + DIGITS_VI[n - 10];
  }
  if (n < 100) {
    const tens = Math.floor(n / 10), ones = n % 10;
    const head = DIGITS_VI[tens] + " mươi";
    if (ones === 0) return head;
    if (ones === 1) return head + " mốt";
    if (ones === 4) return head + " tư";
    if (ones === 5) return head + " lăm";
    return head + " " + DIGITS_VI[ones];
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100), rem = n % 100;
    const head = DIGITS_VI[hundreds] + " trăm";
    if (rem === 0) return head;
    if (rem < 10) return head + " linh " + DIGITS_VI[rem];
    return head + " " + numberToWords(rem);
  }
  const units: [number, string][] = [[1_000_000_000, "tỷ"], [1_000_000, "triệu"], [1_000, "nghìn"]];
  for (const [scale, label] of units) {
    if (n >= scale) {
      const major = Math.floor(n / scale), rem = n % scale;
      const head = numberToWords(major) + " " + label;
      if (rem === 0) return head;
      if (rem < 100 && scale >= 1_000) {
        if (rem < 10) return head + " không trăm linh " + DIGITS_VI[rem];
        return head + " không trăm " + numberToWords(rem);
      }
      return head + " " + numberToWords(rem);
    }
  }
  return String(n);
}

const NUCLEUS_MAP: Record<string, string> = {
  i: "i", y: "i", ê: "e", e: "ɛ", ư: "ɯ", ơ: "ɤ", â: "ə",
  a: "aː", ă: "a", u: "u", ô: "o", o: "ɔ",
  ia: "iə", iê: "iə", ya: "iə", yê: "iə",
  ưa: "ɯə", ươ: "ɯə", ua: "uə", uô: "uə",
};

const J_RHYMES = new Set(["ai", "ay", "ây", "oi", "ôi", "ơi", "ui", "ưi"]);
const W_RHYMES = new Set(["ao", "au", "âu", "eo", "êu", "iu", "ưu"]);
const J_PREFIX = new Set(["a", "ă", "â", "o", "ô", "ơ", "u", "ư", "iê", "ươ", "uô"]);

export function phonemizeSyllable(raw: string): SylTok[] {
  const low = raw.toLowerCase().normalize("NFC");
  if (Object.prototype.hasOwnProperty.call(OVERRIDES, low)) return [...OVERRIDES[low]];
  const [base, tone] = stripTone(low);
  if (!base) return [];

  const out: SylTok[] = [];
  let rest = base;
  let medialW = false;

  if (rest === "gi" || (rest.startsWith("gi") && rest.length > 2 && !VOWEL_CHARS.includes(rest[2]))) {
    out.push(["z", tone, 0]);
    rest = "i" + rest.slice(2);
  } else if (rest.startsWith("giê")) {
    out.push(["z", tone, 0]);
    rest = "iê" + rest.slice(3);
  } else {
    for (const [pat, ph] of ONSET_RULES) {
      if (rest.startsWith(pat)) {
        if (ph === "kw") {
          out.push(["k", tone, 0]);
          medialW = true;
          rest = rest.slice(pat.length);
          if (!rest || !VOWEL_CHARS.includes(rest[0])) {
            medialW = false;
            rest = "u" + rest;
          }
        } else {
          out.push([ph, tone, 0]);
          rest = rest.slice(pat.length);
        }
        break;
      }
    }
  }
  if (!rest) return out;

  let coda: string | null = null;
  for (const [pat, ph] of CODA_RULES) {
    if (rest.endsWith(pat) && rest.length > pat.length) {
      coda = ph;
      rest = rest.slice(0, -pat.length);
      break;
    }
  }

  if (!medialW && rest.length >= 2) {
    if (rest[0] === "o" && "aăe".includes(rest[1])) {
      medialW = true;
      rest = rest.slice(1);
    } else if (rest[0] === "u" && "âêơy".includes(rest[1])) {
      medialW = true;
      rest = rest.slice(1);
    }
  }

  if (coda === null && rest.length >= 2) {
    if (rest === "iêu" || rest === "yêu") { rest = "iê"; coda = "w"; }
    else if (rest === "ươi") { rest = "ươ"; coda = "j"; }
    else if (rest === "ươu") { rest = "ươ"; coda = "w"; }
    else if (rest === "uôi") { rest = "uô"; coda = "j"; }
    else if (rest === "uyê") { /* keep */ }
    else if ((rest.endsWith("i") || rest.endsWith("y")) && !J_RHYMES.has(rest)) {
      if (J_PREFIX.has(rest.slice(0, -1))) { coda = "j"; rest = rest.slice(0, -1); }
    } else if (J_RHYMES.has(rest)) {
      coda = "j";
      rest = rest === "ay" ? "ă" : rest.slice(0, -1);
    } else if (W_RHYMES.has(rest)) {
      coda = "w";
      rest = rest === "au" ? "ă" : rest.slice(0, -1);
    } else if (rest === "uya") {
      medialW = true;
      rest = "iê";
    }
  }

  const nuc = rest === "a" && (coda === "ɲ" || coda === "c") ? "ɛ" : NUCLEUS_MAP[rest];
  if (medialW) out.push(["w", tone, 1]);
  if (nuc) out.push([nuc, tone, 1]);
  else {
    for (const ch of rest) {
      if (NUCLEUS_MAP[ch]) out.push([NUCLEUS_MAP[ch], tone, 1]);
    }
  }
  if (coda !== null) out.push([coda, tone, 2]);
  return out;
}

export interface TokenizedUtterance {
  symbols: string[];
  phonemeIds: number[];
  toneIds: number[];
  sylPos: number[];
  stress: number[];
  normalizedText: string;
}

const TOKEN_SPLIT_RE = /([↑↓→]?)([A-Za-zÀ-ỹà-ỹ]+)(‿?)|([,.;:!?—])/g;

// level -> [onset, vowel, coda duration, pitch in semitones, energy]
const STRESS_TABLE: Record<number, number[]> = { 1: [1.15, 1, 1, 1.5, 0.3], 2: [0.75, 0.45, 0.5, -0.8, -0.3], 3: [0.65, 0.35, 0.35, -0.8, -0.6], 5: [0.8, 1, 1, -0.8, -0.3] };
const STRESS_LEVEL: Record<string, number> = { "↑": 1, "→": 0, "↓": 3, "": 2 };

// Flat [duration factor, pitch offset, energy offset] per token for the model's `stress` input.
export function stressFeatures(utt: TokenizedUtterance, amount = 1): number[] {
  return utt.stress.flatMap((level, i) => {
    const row = STRESS_TABLE[level];
    if (!row) return [level === 4 && amount > 0 ? 0 : 1, 0, 0];
    return [Math.max(0.3, 1 + (row[utt.sylPos[i]] - 1) * amount), row[3] * amount, row[4] * amount];
  });
}

export function phonemize(text: string): TokenizedUtterance {
  const normalizedText = text.normalize('NFC');
  const symbols = ["<bos>"];
  const toneIds = [0];
  const sylPos = [3];
  const stress = [0]; // 0 neutral, 1 main stress, 2 unstressed, 3 weak, 4 gap inside a foreign word, 5 unstressed at the end
  let prevWasWord = false;
  let tied = false; // previous syllable belongs to the same foreign word
  for (const [, mark, piece, tieMark, punct] of normalizedText.matchAll(TOKEN_SPLIT_RE)) {
    if (punct) {
      symbols.push(punct); toneIds.push(0); sylPos.push(3); stress.push(0);
      prevWasWord = tied = false;
    } else {
      if (prevWasWord) { symbols.push("<sp>"); toneIds.push(0); sylPos.push(3); stress.push(tied ? 4 : 0); }
      const level = tied || tieMark ? (mark === "" && !tieMark ? 5 : STRESS_LEVEL[mark]) : 0;
      tied = Boolean(tieMark);
      for (const [ph, t, pos] of phonemizeSyllable(piece)) {
        if (ph in SYMBOL_TO_ID) { symbols.push(ph); toneIds.push(t); sylPos.push(pos); stress.push(level); }
      }
      prevWasWord = true;
    }
  }
  symbols.push("<eos>"); toneIds.push(0); sylPos.push(3); stress.push(0);
  return {
    symbols,
    phonemeIds: symbols.map((s) => SYMBOL_TO_ID[s]),
    toneIds,
    sylPos,
    stress,
    normalizedText,
  };
}
