// Экран песни: клип YouTube или «волна» с кнопкой, если песню читает голос. p — из useSongPlayer.
import Icon from './Icon';

export default function SongPlayer({ p }) {
  if (p.isYT) {
    return (
      <>
        <div className="player">
          <div ref={p.box} className="yt-box" />
          {p.error && <div className="player-msg err">{p.error}</div>}
        </div>
        {!p.timed && <div className="note" style={{ marginTop: 10 }}>У строк нет таймингов, поэтому подсветка не работает. Добавьте их в «Моих песнях» (кнопка с секундомером).</div>}
      </>
    );
  }
  return (
    <div className="player tts">
      <div className={'wave' + (p.playing ? ' on' : '')}>
        {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.07}s` }} />)}
      </div>
      <button className="btn" onClick={() => (p.playing ? p.stopTTS() : p.playTTS(Math.max(0, p.active)))}>
        <Icon name={p.playing ? 'close' : 'play'} />{p.playing ? 'Остановить' : 'Слушать песню'}
      </button>
    </div>
  );
}
