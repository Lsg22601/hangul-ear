// Песня целиком: плеер YouTube (или чтение строк голосом, если видео нет) и номер текущей строки.
// Общий для «Караоке» и «Песни по памяти».
import { useEffect, useRef, useState } from 'react';
import { loadYT, ytErrorText } from './youtube';
import { speak, stopSpeak } from './tts';

export function useSongPlayer(song) {
  const isYT = song.source === 'youtube' && !!song.videoId;
  const [active, setActive] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(null);
  const box = useRef(null);
  const yt = useRef(null);
  const ttsRun = useRef(0);

  // YouTube-плеер с обычными кнопками; позицию опрашиваем, чтобы подсвечивать строку
  useEffect(() => {
    if (!isYT) return;
    let cancelled = false, timer = null;
    loadYT().then((YT) => {
      if (cancelled || !box.current) return;
      box.current.innerHTML = '';
      const el = document.createElement('div');
      box.current.appendChild(el);
      yt.current = new YT.Player(el, {
        videoId: song.videoId, width: '100%', height: '100%',
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onError: (e) => setError(ytErrorText(e.data)),
          onStateChange: (e) => setPlaying(e.data === 1),
        },
      });
      timer = setInterval(() => {
        const t = yt.current?.getCurrentTime?.();
        if (t == null) return;
        let i = -1;
        song.lines.forEach((l, k) => { if (l.start != null && l.start <= t + 0.15) i = k; });
        setActive(i);
      }, 120);
    }).catch(() => setError('Не удалось загрузить плеер YouTube. Проверьте подключение к интернету.'));
    return () => {
      cancelled = true;
      clearInterval(timer);
      try { yt.current?.destroy(); } catch { /* уже удалён */ }
      yt.current = null;
    };
  }, [isYT, song.videoId]);

  useEffect(() => () => { ttsRun.current++; stopSpeak(); }, []);

  // песня без видео: читаем строки голосом одну за другой
  const playTTS = (from = 0) => {
    const run = ++ttsRun.current;
    setPlaying(true);
    const step = (i) => {
      if (run !== ttsRun.current) return;
      if (i >= song.lines.length) { setPlaying(false); setActive(-1); return; }
      setActive(i);
      speak(song.lines[i].ko, { onend: () => setTimeout(() => step(i + 1), 450) });
    };
    step(from);
  };
  const stopTTS = () => { ttsRun.current++; stopSpeak(); setPlaying(false); };

  const jump = (i) => {
    if (isYT) {
      const l = song.lines[i];
      if (l.start != null && yt.current?.seekTo) { yt.current.seekTo(l.start, true); yt.current.playVideo(); }
    } else playTTS(i);
  };

  return { isYT, active, playing, error, box, playTTS, stopTTS, jump, timed: song.lines.some((l) => l.start != null) };
}
