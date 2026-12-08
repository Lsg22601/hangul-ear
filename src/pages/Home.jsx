import { useStore, streak, lettersLearned, songStats, newLeftToday } from '../lib/storage';
import { queueCounts } from '../lib/srs';
import { go } from '../router';
import { useAiSettings, hasKey, PROVIDERS } from '../lib/aiSettings';

export default function Home() {
  const s = useStore();
  const ai = useAiSettings();
  const cardQ = queueCounts(s.cards || [], newLeftToday(s));
  const learned = lettersLearned(s);
  const all = s.songs.map((song) => ({ song, ...songStats(song) }));
  const linesDone = all.reduce((a, x) => a + x.done, 0);
  const accs = all.filter((x) => x.avg != null);
  const avg = accs.length ? Math.round((accs.reduce((a, x) => a + x.avg, 0) / accs.length) * 100) : null;
  const nextSong = all.find((x) => x.done < x.total);
  const alphabetDone = learned >= 24;

  return (
    <>
      <h1>안녕하세요! 👋</h1>
      <p className="sub">Учим корейский на слух: алфавит, затем диктанты по песням</p>

      <div className="grid g3">
        <div className="card">
          <div className="muted">Дней подряд</div>
          <div className="big">🔥 {streak(s)}</div>
        </div>
        <div className="card">
          <div className="muted">Букв выучено</div>
          <div className="big">{learned} / 24</div>
          <div className="bar"><i style={{ width: `${(learned / 24) * 100}%` }} /></div>
        </div>
        <div className="card">
          <div className="muted">Строк в диктантах</div>
          <div className="big">{linesDone}</div>
          <div className="muted">{avg != null ? `средняя точность ${avg}%` : 'пока нет попыток'}</div>
        </div>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>Что делать сегодня</h3>
          {!alphabetDone && (
            <div className="todo" onClick={() => go('/alphabet')}>
              <span>ㄱ Тренажёр алфавита: звук → буква</span><span className="muted">~10 мин</span>
            </div>
          )}
          {cardQ.due > 0 ? (
            <div className="todo" onClick={() => go('/cards')}>
              <span>🃏 Карточки слов: {cardQ.due} к повторению</span><span className="muted">~{Math.max(2, Math.round(cardQ.due / 4))} мин</span>
            </div>
          ) : (s.cards || []).length === 0 ? (
            <div className="todo" onClick={() => go('/cards')}>
              <span>🃏 Начать учить слова: начальный набор из 40 слов</span><span className="muted">→</span>
            </div>
          ) : null}
          <div className="todo" onClick={() => go('/alphabet')}>
            <span>⌨️ Раскладка: серия без ошибок (рекорд {s.typingBest || 0})</span><span className="muted">~5 мин</span>
          </div>
          {nextSong && (
            <div className="todo" onClick={() => go('/dictation/' + encodeURIComponent(nextSong.song.id))}>
              <span>🎧 Диктант: {nextSong.song.title}</span>
              <span className="muted">{nextSong.done}/{nextSong.total}</span>
            </div>
          )}
          <div className="todo" onClick={() => go('/songs')}>
            <span>🎵 Добавить свою песню с YouTube</span><span className="muted">→</span>
          </div>
        </div>

        <div className="card">
          <h3>Путь обучения</h3>
          <div className="lyric">
            <span>{alphabetDone ? '✅' : '▶️'} 1. Хангыль и раскладка</span>
            <span className="muted">{learned}/24</span>
          </div>
          <div className="lyric">
            <span>{linesDone > 0 ? '▶️' : '⏳'} 2. Диктант слогов и демо-песня</span>
            <span className="muted">{linesDone > 0 ? 'в процессе' : ''}</span>
          </div>
          <div className="lyric"><span>⏳ 3. Свои песни с YouTube</span><span className="muted"></span></div>
          <div className="lyric" style={{ cursor: 'pointer' }} onClick={() => go(hasKey(ai) ? '/dictation' : '/settings')}>
            <span>{hasKey(ai) ? '✅' : '🔑'} 4. Переводы и разбор от ИИ</span>
            <span className="muted">{hasKey(ai) ? PROVIDERS[ai.provider].name : 'добавить ключ →'}</span>
          </div>
          <div className="lyric" style={{ cursor: 'pointer' }} onClick={() => go('/cards')}>
            <span>{cardQ.mature > 0 ? '▶️' : '⏳'} 5. Карточки слов</span>
            <span className="muted">{(s.cards || []).length ? `слов ${(s.cards || []).length}, выучено ${cardQ.mature}` : 'начать →'}</span>
          </div>
          <div className="lyric"><span>🔒 6. Уроки грамматики</span><span className="tag v2">v2</span></div>
        </div>
      </div>
    </>
  );
}
