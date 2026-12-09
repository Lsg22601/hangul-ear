// Плеер YouTube для мастера добавления песни: обычное видео с управлением из кода.
import { useEffect, useRef, useState } from 'react';
import { loadYT, ytErrorText } from './youtube';

export function useYouTube(boxRef, videoId) {
  const yt = useRef(null);
  const stopAt = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    setReady(false);
    setError(null);
    loadYT()
      .then((YT) => {
        if (cancelled || !boxRef.current) return;
        boxRef.current.innerHTML = '';
        const el = document.createElement('div');
        boxRef.current.appendChild(el);
        yt.current = new YT.Player(el, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
          events: {
            onReady: () => {
              if (cancelled) return;
              setReady(true);
              setDuration(yt.current.getDuration?.() || 0);
            },
            onStateChange: (e) => {
              if (cancelled) return;
              setPlaying(e.data === 1);
              if (e.data === 1) setDuration(yt.current.getDuration?.() || 0);
            },
            onError: (e) => !cancelled && setError(ytErrorText(e.data)),
          },
        });
      })
      .catch(() => setError('Не удалось загрузить плеер YouTube. Проверьте подключение к интернету.'));

    // время воспроизведения для подсветки строки и остановки фрагмента
    const iv = setInterval(() => {
      const p = yt.current;
      if (!p?.getCurrentTime) return;
      const t = p.getCurrentTime() || 0;
      setTime(t);
      if (stopAt.current != null && t >= stopAt.current - 0.05) {
        stopAt.current = null;
        p.pauseVideo();
      }
    }, 80);

    return () => {
      cancelled = true;
      clearInterval(iv);
      try { yt.current?.destroy(); } catch { /* уже удалён */ }
      yt.current = null;
    };
  }, [videoId]);

  const api = {
    ready, error, time, playing, duration,
    now: () => yt.current?.getCurrentTime?.() ?? 0,
    play(from) {
      const p = yt.current;
      if (!p?.playVideo) return;
      stopAt.current = null;
      if (from != null) p.seekTo(Math.max(0, from), true);
      p.playVideo();
    },
    segment(start, end) {
      const p = yt.current;
      if (!p?.playVideo) return;
      p.seekTo(Math.max(0, start), true);
      stopAt.current = end;
      p.playVideo();
    },
    pause() {
      stopAt.current = null;
      yt.current?.pauseVideo?.();
    },
    seek(t) {
      yt.current?.seekTo?.(Math.max(0, t), true);
    },
  };
  return api;
}
