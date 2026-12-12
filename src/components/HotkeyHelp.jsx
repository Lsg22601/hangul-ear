// Окно с горячими клавишами: общие и для каждой страницы (текущая — первой).
import Icon from './Icon';
import { PAGES } from '../nav';

const BY_PAGE = {
  dictation: ['Диктант', [['Esc', 'проиграть строку ещё раз'], ['Enter', 'проверить; когда строка пройдена — следующая'], ['Win + Пробел', 'переключить раскладку Windows на корейскую']]],
  cards: ['Карточки', [['Пробел / Enter', 'показать ответ, затем поставить рекомендованную оценку'], ['1 2 3 4', 'Забыл · Трудно · Хорошо · Легко'], ['R', 'послушать слово'], ['Esc', 'в режиме «на слух» — послушать ещё раз']]],
  alphabet: ['Алфавит', [['Esc', 'в диктанте слогов — повторить звук'], ['Enter', 'проверить / следующий слог']]],
  reading: ['Правила чтения', [['Enter', 'проверить / следующее слово']]],
  songs: ['Мастер песни', [['Пробел', 'простукивание: отметить начало строки'], ['Backspace', 'простукивание: шаг назад']]],
};

export default function HotkeyHelp({ page, onClose }) {
  const order = [page, ...Object.keys(BY_PAGE).filter((p) => p !== page)].filter((p) => BY_PAGE[p]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Горячие клавиши">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}><Icon name="keyboard" />Горячие клавиши</h2>
          <button className="btn sec sm" onClick={onClose}><Icon name="close" solo /></button>
        </div>
        <div className="hk-grid">
          <div>
            <h3>Везде</h3>
            <div className="hk"><kbd>?</kbd><span>это окно (Esc — закрыть)</span></div>
            {PAGES.slice(0, 9).map(([id, , label], i) => (
              <div key={id} className="hk"><kbd>Alt + {i + 1}</kbd><span>{label}</span></div>
            ))}
          </div>
          <div>
            {order.map((p) => (
              <div key={p} className={'hk-sec' + (p === page ? ' cur' : '')}>
                <h3>{BY_PAGE[p][0]}{p === page && <span className="tag v2" style={{ marginLeft: 8 }}>эта страница</span>}</h3>
                {BY_PAGE[p][1].map(([k, t]) => <div key={k} className="hk"><kbd>{k}</kbd><span>{t}</span></div>)}
              </div>
            ))}
          </div>
        </div>
        <div className="muted" style={{ marginTop: 10 }}>Горячие клавиши не срабатывают, пока курсор стоит в поле ввода (кроме Enter и Esc в самих тренажёрах).</div>
      </div>
    </div>
  );
}
