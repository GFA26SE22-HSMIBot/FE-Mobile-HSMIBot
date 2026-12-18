import { phonemize, numberToWords, stressFeatures } from './vietnamesePhonemes.ts';
import { styles, type VoiceSettings } from './voiceSettings.ts';

export function spokenVietnamese(text: string) {
  return text.normalize('NFC')
    .replace(/\bHSMIBot\b/gi, 'rô bốt')
    .replace(/\brobot\b/gi, 'rô bốt')
    .replace(/\bcamera\b/gi, 'ca mê ra')
    .replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h, m) => h + ' giờ ' + (+m ? m + ' phút' : ''))
    .replace(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g, '$1 tháng $2 năm $3')
    .replace(/(\d)[,.](\d)/g, '$1 phẩy $2')
    .replace(/\d+/g, digits => digits.length > 12
      ? Array.from(digits, digit => numberToWords(+digit)).join(' ')
      : ' ' + numberToWords(Number(digits)) + ' ')
    .replace(/%/g, ' phần trăm ')
    .replace(/[()\[\]…]+/g, ', ')
    .replace(/\n+/g, '. ')
    .replace(/\s+([,.:;!?])/g, '$1')
    .replace(/[.,;:!?]{2,}/g, marks => marks[0])
    .replace(/\s+/g, ' ').trim();
}

function phrase(words: string, style: VoiceSettings['style']) {
  const utt = phonemize(words);
  const stress = stressFeatures(utt);
  const starts = utt.toneIds.flatMap((tone, i) => tone && !utt.toneIds[i - 1] ? [i] : []);
  // Apply the same change to a syllable's consonants and vowel to preserve
  // its Vietnamese tone. Phrase endings rise a little on questions.
  starts.forEach((start, index) => {
    const last = index === starts.length - 1;
    const question = last && words.endsWith('?');
    const accent = index % 4 === 0;
    let shift = 0, duration = 1, energy = 0;
    if (style === 'sakura') {
      shift = question ? 1.25 : last ? 0.5 : accent ? 0.85 : index % 2 ? -0.4 : 0.3;
      duration = last ? 1.14 : accent ? 1.05 : 0.97;
      energy = accent ? 0.22 : 0.05;
    } else if (style === 'yuki') {
      shift = question ? 0.6 : last ? -0.8 : 0.32 * Math.cos(index * 1.3);
      duration = last ? 1.16 : 1;
      energy = last ? -0.18 : -0.06;
    } else if (style === 'kaito') {
      shift = question ? 1 : accent ? 0.9 : last ? -0.5 : 0;
      duration = accent ? 1.1 : 0.98;
      energy = accent ? 0.25 : 0.08;
    } else if (style === 'robot') {
      duration = 1.04;
      shift = index % 2 ? -0.24 : 0.24;
    }
    for (let i = start; utt.toneIds[i]; i++) {
      stress[3 * i] = duration;
      stress[3 * i + 1] = shift;
      stress[3 * i + 2] = energy;
    }
  });
  return { phoneme_ids: utt.phonemeIds, tone_ids: utt.toneIds, syl_pos: utt.sylPos, stress };
}

export function packPayload(text: string, settings: VoiceSettings) {
  const selected = styles[settings.style];
  const parts = spokenVietnamese(text).split(' ');
  const chunks = [];
  let words = '';
  for (const word of parts) {
    if (words && words.length + word.length > 120) {
      chunks.push(phrase(words + ',', settings.style));
      words = '';
    }
    words = words ? words + ' ' + word : word;
    if (/[.?!]$/.test(word) || (words.length > 65 && /[,;:]$/.test(word))) {
      chunks.push(phrase(words, settings.style));
      words = '';
    }
  }
  if (words) chunks.push(phrase(words, settings.style));
  return {
    voice_id: selected.speaker, speed: settings.rate, pitch_shift: settings.pitch, pause: selected.pause,
    chunks: chunks.filter(chunk => chunk.tone_ids.some(Boolean)),
  };
}
