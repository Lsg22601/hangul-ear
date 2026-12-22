// Озвучка через встроенный в браузер синтез речи (в Windows есть корейский голос Microsoft Heami).
let voices = [];
const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

function refresh() {
  voices = window.speechSynthesis.getVoices();
}
if (supported) {
  refresh();
  window.speechSynthesis.addEventListener('voiceschanged', refresh);
}

export function koreanVoice() {
  // Предпочитаем «естественные» онлайн-голоса, если браузер их даёт, иначе любой корейский
  const ko = voices.filter((v) => v.lang?.toLowerCase().startsWith('ko'));
  return ko.find((v) => /natural|online|google/i.test(v.name)) || ko[0] || null;
}

export const hasKoreanVoice = () => supported && !!koreanVoice();

// Кому сообщить, что озвучку попросили, а корейского голоса нет (подсказка об установке)
let voiceMissing = null;
export const onVoiceMissing = (f) => { voiceMissing = f; };

export function speak(text, { rate = 1, onend } = {}) {
  // список голосов браузер отдаёт не сразу, поэтому проверяем с задержкой
  if (!hasKoreanVoice()) setTimeout(() => { if (!hasKoreanVoice()) voiceMissing?.(); }, 800);
  if (!supported) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  const v = koreanVoice();
  if (v) u.voice = v;
  u.rate = rate * 0.9;
  if (onend) {
    u.onend = onend;
    u.onerror = onend;
  }
  window.speechSynthesis.speak(u);
}

export function stopSpeak() {
  if (supported) window.speechSynthesis.cancel();
}
