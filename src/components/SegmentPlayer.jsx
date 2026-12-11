import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Icon from './Icon';
import { loadYT, ytErrorText } from '../lib/youtube';
import { speak, stopSpeak, hasKoreanVoice } from '../lib/tts';

export function lineBounds(lines, i) {
  const l = lines[i];
  const start = l.start ?? 0;
  const end = l.end ?? lines[i + 1]?.start ?? start + 6;
  return { start, end };
}

/**
 * Проигрывает одну строку песни: фрагмент YouTube-видео от start до end
 * или (для демо) озвучку текста голосом браузера.
 */
const SegmentPlayer = forwardRef(function SegmentPlayer({ song }, ref) {
  const box = useRef(null);
  const yt = useRef(null);
  const timer = useRef(null);
  const isYT = song.source === 'youtube';
  const [ready, setReady] = useState(!isYT);
  const [error, setError] = useState(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!isYT) return;
    let cancelled = false;
    setReady(false);
    setError(null);
    loadYT()
      .then((YT) => {
        if (cancelled || !box.current) return;
        box.current.innerHTML = '';
        const el = document.createElement('div');
        box.current.appendChild(el);
        yt.current = new YT.Player(el, {
          videoId: song.videoId,
          width: '100%',
          height: '100%',
          playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
          events: {
            onReady: () => !cancelled && setReady(true),
            onError: (e) => !cancelled && setError(ytErrorText(e.data)),
          },
        });
      })
      .catch(() => setError('Не удалось загрузить плеер YouTube. Проверьте подключение к интернету.'));
    return () => {
      cancelled = true;
      clearInterval(timer.current);
      try { yt.current?.destroy(); } catch { /* плеер уже удалён */ }
      yt.current = null;
    };
  }, [isYT, song.videoId]);

  useEffect(() => () => { clearInterval(timer.current); stopSpeak(); }, []);

  useImperativeHandle(ref, () => ({
    play(i, rate = 1) {
      const line = song.lines[i];
      if (!line) return;
      if (isYT) {
        const p = yt.current;
        if (!p?.seekTo) return;
        const { start, end } = lineBounds(song.lines, i);
        clearInterval(timer.current);
        p.setPlaybackRate(rate);
        p.seekTo(start, true);
        p.playVideo();
        setPlaying(true);
        timer.current = setInterval(() => {
          const t = p.getCurrentTime?.() ?? 0;
          if (t >= end - 0.05) {
            p.pauseVideo();
            clearInterval(timer.current);
            setPlaying(false);
          }
        }, 60);
      } else {
        setPlaying(true);
        speak(line.ko, { rate, onend: () => setPlaying(false) });
      }
    },
    stop() {
      clearInterval(timer.current);
      if (isYT) yt.current?.pauseVideo?.();
      else stopSpeak();
      setPlaying(false);
    },
  }), [song, isYT]);

  if (!isYT) {
    return (
      <div className="player tts">
        <div className={'wave' + (playing ? ' on' : '')}>
          {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.07}s` }} />)}
        </div>
        <div><Icon name="speaker" />Демо-режим: строку читает корейский голос браузера</div>
        {!hasKoreanVoice() && <small className="warn">Корейский голос не найден. Добавьте его в настройках речи Windows.</small>}
      </div>
    );
  }

  return (
    <div className="player">
      <div ref={box} className="yt-box" />
      {!ready && !error && <div className="player-msg">Загружаю плеер YouTube…</div>}
      {error && <div className="player-msg err">{error}</div>}
    </div>
  );
});

export default SegmentPlayer;
