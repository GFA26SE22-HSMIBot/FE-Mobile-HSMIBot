type Voice = { identifier: string; language: string };

export function replyLocale(vi: boolean, text: string) {
  return vi || /[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ\u1ea0-\u1ef9]/iu.test(text)
    ? 'vi-VN' : 'en-US';
}

export function replyVoicePlan(voices: Voice[], locale: string, android: boolean) {
  const language = locale.split('-')[0];
  const matching = voices.filter(v => v.language.toLowerCase().split(/[-_]/)[0] === language);
  // Some Android engines silently read Vietnamese in another language.
  if (android && !matching.length) return { engine: 'alternate', language: locale } as const;
  const local = matching.map(v => v.identifier).filter(id => /local/i.test(id)).sort();
  const voice = local.find(id => id.toLowerCase().startsWith(locale.toLowerCase())) ?? local[0];
  return { engine: 'default', language: android ? language : locale, voice } as const;
}
