// Семьи слов: слова с общим корнем (ханча). #/families/<id> — открытая семья.
import { useMemo, useState } from 'react';
import { useStore, addCards, cardKey } from '../lib/storage';
import { FAMILIES, familyById } from '../data/families';
import { TOPICS } from '../data/topicDecks';
import { speak } from '../lib/tts';
import Icon from '../components/Icon';
import { go } from '../router';

const WORDS = new Map(TOPICS.flatMap((t) => t.words.map((w) => [w.ko, { ...w, level: w.lv || t.level }])));

/** Слово с выделенным корнем: 방학 → 방<em>학</em> */
export function RootWord({ ko, root }) {
  const i = ko.indexOf(root);
  if (i < 0) return ko;
  return <>{ko.slice(0, i)}<em>{root}</em>{ko.slice(i + root.length)}</>;
}

export default function Families({ param }) {
  const s = useStore();
  const [find, setFind] = useState('');
  const [added, setAdded] = useState(null); // { id, n }
  const have = useMemo(() => new Set((s.cards || []).map((c) => cardKey(c.ko))), [s.cards]);
  const f = familyById(param) || FAMILIES[0];
  const words = f.words.map((w) => WORDS.get(w)).sort((a, b) => a.level - b.level);
  const left = words.filter((w) => !have.has(cardKey(w.ko)));
  const q = find.trim().toLowerCase();
  const list = q ? FAMILIES.filter((x) => x.ko === q || x.ru.toLowerCase().includes(q) || x.words.some((w) => w.includes(q) || WORDS.get(w).ru.toLowerCase().includes(q))) : FAMILIES;
  const add = (ws) => setAdded({ id: f.id, n: addCards(ws) });

  return (
    <>
      <h1>Семьи слов</h1>
      <p className="sub">Многие корейские слова собраны из общих корней. Выучите корень, и новые слова станут понятнее.</p>

      <div className="grid fam-grid">
        <div className="card">
          <input type="text" className="fam-find" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Найти слово или значение" aria-label="Найти слово или значение" />
          <div className="fam-list">
            {list.map((x) => {
              const n = x.words.filter((w) => have.has(cardKey(w))).length;
              return (
                <button key={x.id} className={'fam-item' + (x === f ? ' on' : '')} aria-pressed={x === f} onClick={() => go('/families/' + encodeURIComponent(x.id))}>
                  <b className="ko-word">{x.ko}</b>
                  <span>{x.ru}</span>
                  <small className={n === x.words.length ? 'c-ok' : 'muted'}>{n}/{x.words.length}</small>
                </button>
              );
            })}
            {!list.length && <div className="muted">Ничего не нашлось.</div>}
          </div>
        </div>

        <div className="card">
          <div className="fam-head">
            <div className="fam-root" onClick={() => speak(f.ko)} title="Послушать"><b className="ko-word">{f.ko}</b><span lang="ko">{f.hanja}</span></div>
            <div>
              <h2><Icon name={f.icon} />{f.ru}</h2>
              <div className="muted">Слов в семье: {words.length}, в ваших карточках: {words.length - left.length}</div>
              <div className="row" style={{ marginTop: 10 }}>
                {left.length > 0
                  ? <button className="btn" onClick={() => add(left)}><Icon name="plus" plain />В карточки: {left.length}</button>
                  : <span className="ok-msg"><Icon name="check" />Вся семья в карточках</span>}
                {added?.id === f.id && added.n > 0 && left.length > 0 && <span className="ok-msg" role="status">Добавлено: {added.n}</span>}
              </div>
            </div>
          </div>
          <div className="fam-words">
            {words.map((w) => {
              const inDeck = have.has(cardKey(w.ko));
              return (
                <div key={w.ko} className={'fam-word' + (inDeck ? ' in' : '')}>
                  <button className="fam-say" onClick={() => speak(w.ko)} title="Послушать">
                    <b className="ko-word"><RootWord ko={w.ko} root={f.ko} /></b>
                    <small className="muted">[{w.pron}] · {w.level}급</small>
                    <span>{w.ru}</span>
                  </button>
                  {inDeck ? <span title="Уже в карточках"><Icon name="check" solo /></span>
                    : <button className="btn sec xs" onClick={() => add([w])} title="Добавить в карточки" aria-label={`Добавить ${w.ko} в карточки`}>+</button>}
                </div>
              );
            })}
          </div>
          {f.not.length > 0 && (
            <div className="note" style={{ margin: '16px 0 0' }}>
              <b>Похожи, но из других семей</b>
              {f.not.map(([ko, why]) => <div key={ko}><b className="ko-word">{ko}</b> «{WORDS.get(ko).ru}»: {why}</div>)}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
