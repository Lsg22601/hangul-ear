import { useStore, streak, lettersLearned, songStats, newLeftToday, fmtDay, cardKey, addCards, dayPoints, dailyGoal, isLessonDone } from '../lib/storage';
import { LESSONS, lessonById, lessonsOfLevel } from '../data/grammar';
import { levelInfo } from '../data/levels';
import { StartChoice } from './Level';
import { TOPICS } from '../data/topicDecks';
import { speak } from '../lib/tts';
import { queueCounts } from '../lib/srs';
import { go } from '../router';
import Icon from '../components/Icon';
import { useAiSettings, hasKey, PROVIDERS } from '../lib/aiSettings';
import { GoalRing } from './Stats';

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
  const goal = dailyGoal(s);
  const todayPts = dayPoints(s, fmtDay(new Date()));
  const nextLesson = pickNextLesson(s);
  const lessonsDone = LESSONS.filter((l) => isLessonDone(s, l.id)).length;

  return (
    <>
      <h1>안녕하세요! <Icon name="wave" /></h1>
      <p className="sub">Учим корейский на слух: алфавит, затем диктанты по песням</p>

      {s.level ? <LevelPanel s={s} nextLesson={nextLesson} /> : <StartChoice s={s} compact onTest={() => go('/level/test')} />}

      <DayPanel s={s} cardQ={cardQ} learned={learned} goal={goal} todayPts={todayPts}
        nextSong={nextSong} nextLesson={nextLesson} lessonsDone={lessonsDone} alphabetDone={alphabetDone} avg={avg} linesDone={linesDone} />

      <div className="grid g2" style={{ marginTop: 16 }}>
        <WordOfDay cards={s.cards || []} />

        <div className="card">
          <h3>Путь обучения</h3>
          <div className="lyric">
            <span><Icon name={alphabetDone ? 'ok' : 'play'} />1. Хангыль и раскладка</span>
            <span className="muted">{learned}/24</span>
          </div>
          <div className="lyric">
            <span><Icon name={linesDone > 0 ? 'play' : 'hourglass'} />2. Диктант слогов и демо-песня</span>
            <span className="muted">{linesDone > 0 ? 'в процессе' : ''}</span>
          </div>
          <div className="lyric"><span><Icon name="hourglass" />3. Свои песни с YouTube</span><span className="muted"></span></div>
          <div className="lyric" style={{ cursor: 'pointer' }} onClick={() => go(hasKey(ai) ? '/dictation' : '/settings')}>
            <span><Icon name={hasKey(ai) ? 'ok' : 'key'} />4. Переводы и разбор от ИИ</span>
            <span className="muted">{hasKey(ai) ? PROVIDERS[ai.provider].name : 'добавить ключ →'}</span>
          </div>
          <div className="lyric" style={{ cursor: 'pointer' }} onClick={() => go('/cards')}>
            <span><Icon name={cardQ.mature > 0 ? 'play' : 'hourglass'} />5. Карточки слов</span>
            <span className="muted">{(s.cards || []).length ? `слов ${(s.cards || []).length}, выучено ${cardQ.mature}` : 'начать →'}</span>
          </div>
          <div className="lyric" style={{ cursor: 'pointer' }} onClick={() => go('/reading')}>
            <span><Icon name="reading" />6. Правила чтения</span>
            <span className="muted">как слова звучат →</span>
          </div>
          <div className="lyric" style={{ cursor: 'pointer' }} onClick={() => go(nextLesson ? '/grammar/' + nextLesson.id : '/grammar')}>
            <span><Icon name={lessonsDone === LESSONS.length ? 'ok' : lessonsDone ? 'play' : 'hourglass'} />7. Уроки грамматики</span>
            <span className="muted">{lessonsDone}/{LESSONS.length}</span>
          </div>
        </div>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <Activity s={s} />
        <MySongs all={all} />
      </div>
    </>
  );
}

/* ---------- Слово дня ---------- */

const dayHash = (str) => [...str].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 17);

function WordOfDay({ cards }) {
  const today = fmtDay(new Date());
  const pool = cards.length >= 5 ? cards : TOPICS.flatMap((t) => t.words);
  const w = pool[dayHash(today) % pool.length];
  const inDeck = cards.some((c) => cardKey(c.ko) === cardKey(w.ko));
  return (
    <div className="card wod">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}><Icon name="sparkles" />Слово дня</h3>
        <span className="muted">{cards.length >= 5 ? 'из ваших карточек' : 'из наборов слов'}</span>
      </div>
      <div className="wod-ko" onClick={() => speak(w.ko)} title="Послушать">{w.ko}</div>
      {w.pron && <div className="muted">[{w.pron}]</div>}
      <div className="wod-ru">{w.ru}</div>
      {w.en && <div className="muted">{w.en}</div>}
      {w.example && <div className="wod-ex" onClick={() => speak(w.example)}><Icon name="speaker" />{w.example}{w.exampleRu && <div className="muted">{w.exampleRu}</div>}</div>}
      <div className="row" style={{ marginTop: 'auto', paddingTop: 12 }}>
        <button className="btn sec sm" onClick={() => speak(w.ko)}><Icon name="speaker" />Послушать</button>
        {inDeck
          ? <span className="ok-msg" style={{ fontSize: 13 }}><Icon name="check" />в карточках</span>
          : <button className="btn sm" onClick={() => addCards([w])}>+ в карточки</button>}
      </div>
    </div>
  );
}

/* ---------- Активность ---------- */

const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

function Activity({ s }) {
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = fmtDay(d);
    const c = s.cardDays?.[key];
    days.push({ key, wd: WD[d.getDay()], date: d.getDate(), active: s.days.includes(key), reviews: c?.reviews || 0, today: i === 0 });
  }
  const max = Math.max(5, ...days.map((d) => d.reviews));
  const activeN = days.filter((d) => d.active).length;
  const reviews = days.reduce((a, d) => a + d.reviews, 0);
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}><Icon name="calendar" />Две недели</h3>
        <span className="muted">занятий: {activeN} из 14 дней</span>
      </div>
      <div className="activity">
        {days.map((d) => (
          <div key={d.key} className={'act-day' + (d.active ? ' on' : '') + (d.today ? ' today' : '')}
            title={`${d.key}: ${d.active ? 'занимались' : 'не занимались'}${d.reviews ? `, ответов по карточкам: ${d.reviews}` : ''}`}>
            <div className="act-bar"><i style={{ height: `${d.active ? Math.max(12, (d.reviews / max) * 100) : 0}%` }} /></div>
            <small>{d.wd}</small>
            <small className="muted">{d.date}</small>
          </div>
        ))}
      </div>
      <div className="muted" style={{ marginTop: 8 }}>
        Ответов по карточкам: {reviews}. Высота столбика — сколько карточек вы повторили в этот день.
      </div>
    </div>
  );
}

/* ---------- Мои песни ---------- */

function MySongs({ all }) {
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}><Icon name="music" />Мои песни</h3>
        <button className="btn sec sm" onClick={() => go('/songs')}>+ Добавить</button>
      </div>
      <div style={{ marginTop: 8 }}>
        {all.slice(0, 4).map(({ song, done, total, avg }) => (
          <div key={song.id} className="home-song" onClick={() => go('/dictation/' + encodeURIComponent(song.id))}>
            {song.videoId
              ? <img src={`https://i.ytimg.com/vi/${song.videoId}/default.jpg`} alt="" loading="lazy" />
              : <div className="thumb-tts"><Icon name="speaker" solo /></div>}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ellipsis">{song.title}</div>
              <div className="bar"><i style={{ width: `${(done / total) * 100}%` }} /></div>
              <small className="muted">{done}/{total} строк{avg != null ? ` · точность ${Math.round(avg * 100)}%` : ''}</small>
            </div>
          </div>
        ))}
        {all.length === 0 && <div className="muted">Песен пока нет.</div>}
        {all.length > 4 && <div className="muted" style={{ marginTop: 6 }}>и ещё {all.length - 4} в разделе «Мои песни»</div>}
      </div>
    </div>
  );
}

/* ---------- Панель дня: цель, цифры и одно главное действие ---------- */

function DayPanel({ s, cardQ, learned, goal, todayPts, nextSong, nextLesson, lessonsDone, alphabetDone, avg, linesDone }) {
  const nCards = (s.cards || []).length;
  // все дела на сегодня по порядку важности; первое — большая кнопка «Продолжить»
  const todo = [];
  const plan = s.today?.day === fmtDay(new Date()) ? s.today : null;
  if (!plan?.done?.all) todo.push({ icon: 'flame', title: 'Тренировка дня', sub: plan ? 'продолжить с того же шага' : '5 коротких шагов · ~15 мин', to: '/today' });
  if (cardQ.due > 0) todo.push({ icon: 'cards', title: `Карточки: ${cardQ.due} к повторению`, sub: `~${Math.max(2, Math.round(cardQ.due / 4))} мин`, to: '/cards' });
  if (nextSong && nextSong.done > 0) todo.push({ icon: 'headphones', title: `Диктант «${nextSong.song.title}»`, sub: `строка ${nextSong.done + 1} из ${nextSong.total}`, to: '/dictation/' + encodeURIComponent(nextSong.song.id) });
  if (!alphabetDone) todo.push({ icon: 'alphabet', title: 'Тренажёр алфавита', sub: `выучено ${learned} из 24 букв`, to: '/alphabet' });
  if (nextSong && nextSong.done === 0) todo.push({ icon: 'headphones', title: `Диктант «${nextSong.song.title}»`, sub: `${nextSong.total} строк`, to: '/dictation/' + encodeURIComponent(nextSong.song.id) });
  if (nextLesson) todo.push({ icon: 'grammar', title: `Урок: ${nextLesson.title}`, sub: '~7 мин', to: '/grammar/' + nextLesson.id });
  if (nCards === 0) todo.push({ icon: 'cards', title: 'Начать учить слова', sub: 'выберите темы', to: '/cards' });
  todo.push({ icon: 'keyboard', title: 'Раскладка без ошибок', sub: `рекорд ${s.typingBest || 0}`, to: '/alphabet' });
  todo.push({ icon: 'music', title: 'Добавить песню с YouTube', sub: 'ссылка → текст → диктант', to: '/songs' });
  const [main, ...more] = todo;
  const done = todayPts >= goal;

  return (
    <div className="card day-panel">
      <div className="dp-goal" onClick={() => go('/stats')} title="Цель на день — в статистике">
        <GoalRing value={todayPts} goal={goal} size={128} />
        <div className="muted">{done ? 'цель дня выполнена' : `до цели ${goal - todayPts} очков`}</div>
      </div>
      <div className="dp-main">
        <div className="dp-stats">
          <div className="dp-stat"><span className="muted">Дней подряд</span><b className="c-warn"><Icon name="flame" />{streak(s)}</b></div>
          <div className="dp-stat" onClick={() => go('/cards')}><span className="muted">Слов · к повтору</span><b className="c-blue">{nCards}<small> · {cardQ.due}</small></b></div>
          <div className="dp-stat" onClick={() => go('/alphabet')}><span className="muted">Букв выучено</span><b className="c-pink">{learned}<small>/24</small></b></div>
          <div className="dp-stat" onClick={() => go('/grammar')}><span className="muted">Уроков</span><b className="c-ok">{lessonsDone}<small>/{LESSONS.length}</small></b></div>
          <div className="dp-stat" onClick={() => go('/songs')}><span className="muted">Строк диктанта</span><b>{linesDone}<small>{avg != null ? ` · ${avg}%` : ''}</small></b></div>
        </div>
        <div className="dp-continue" onClick={() => go(main.to)}>
          <Icon name={main.icon} size={44} />
          <div className="dp-c-text"><div className="muted">Продолжить</div><b>{main.title}</b><small className="muted">{main.sub}</small></div>
          <span className="btn">Продолжить →</span>
        </div>
        <div className="dp-more">
          {more.slice(0, 4).map((t) => (
            <button key={t.title} className="chip" onClick={() => go(t.to)} title={t.sub}><Icon name={t.icon} />{t.title}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Мой уровень ---------- */

/** Следующий урок: сначала пробелы с уровней ниже, потом уроки своего уровня, потом любые */
function pickNextLesson(s) {
  const lvl = s.level || 1;
  const weak = (s.placement?.weak || []).map(lessonById).filter(Boolean);
  const order = [...weak, ...LESSONS.filter((l) => l.level >= lvl), ...LESSONS];
  return order.find((l) => !isLessonDone(s, l.id));
}

function LevelPanel({ s, nextLesson }) {
  const lvl = s.level;
  const lessons = lessonsOfLevel(lvl);
  const done = lessons.filter((l) => isLessonDone(s, l.id)).length;
  const have = new Set((s.cards || []).map((c) => cardKey(c.ko)));
  const words = TOPICS.filter((t) => t.level === lvl).flatMap((t) => t.words);
  const wordsIn = words.filter((w) => have.has(cardKey(w.ko))).length;
  const total = lessons.length + words.length;
  const pct = total ? ((done + wordsIn) / total) * 100 : 0;
  const tail = (s.placement?.weak || []).map(lessonById).find((l) => l && !isLessonDone(s, l.id));
  const tailTopics = s.placement?.weakTopics || [];
  const cardQ = queueCounts(s.cards || [], newLeftToday(s));
  return (
    <div className="card lvl-panel">
      <div className="lvl-panel-top">
        <div className="lvl-badge" onClick={() => go('/level')} title={levelInfo(lvl).about}><b className="ko-word">{lvl}급</b><small>{levelInfo(lvl).name}</small></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <b>{lvl < 6 ? `Путь к ${lvl + 1}급` : 'Высший уровень'}</b>
            <span className="muted">{lessons.length ? `уроков ${done} из ${lessons.length}` : 'уроки готовятся'}{words.length ? ` · слов ${wordsIn} из ${words.length}` : ''}</span>
          </div>
          <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${pct}%` }} /></div>
        </div>
        <button className="btn sec sm" onClick={() => go('/level')}>{s.placement ? 'Мой уровень' : 'Пройти тест'}</button>
      </div>
      <div className="lvl-steps">
        {nextLesson && (
          <div className="lvl-step" onClick={() => go('/grammar/' + nextLesson.id)}>
            <span className="muted">Следующий урок · {nextLesson.level}급</span><b>{nextLesson.title}</b>
          </div>
        )}
        <div className="lvl-step" onClick={() => go('/cards')}>
          <span className="muted">Карточки</span>
          <b>{cardQ.due ? `${cardQ.due} к повтору` : words.length && wordsIn < words.length ? `Слова ${lvl}급: ещё ${words.length - wordsIn}` : 'Повторений нет'}</b>
        </div>
        {(tail || tailTopics.length > 0) && (
          <div className="lvl-step warn" onClick={() => go(tail ? '/grammar/' + tail.id : '/level')}>
            <span className="muted">Хвост с уровней ниже</span><b className="ko-word">{tail ? tail.pattern : tailTopics.slice(0, 2).join(' · ')}</b>
          </div>
        )}
      </div>
    </div>
  );
}
