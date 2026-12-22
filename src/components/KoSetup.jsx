// Подсказка «Установите корейский язык» и полоска под полем ввода, если печатают не той раскладкой.
import { useEffect, useState } from 'react';
import { useKoSetup, layoutReady, setupDone, setupLater, suggestSetup, openSetup, deviceOs, SETUP_STEPS } from '../lib/koSetup';
import { hasKoreanVoice } from '../lib/tts';
import Icon from './Icon';

export function KoSetup() {
  const st = useKoSetup();
  const [os, setOs] = useState(deviceOs);
  const voice = hasKoreanVoice();
  const layout = layoutReady(st);
  return (
    <div className="news tip" role="dialog" aria-labelledby="ko-setup-title">
      <div className="news-head">
        <Icon name="keyboard" size={32} solo />
        <b id="ko-setup-title">Установите корейский язык</b>
        <button className="news-x" onClick={setupLater} aria-label="Закрыть"><Icon name="close" solo /></button>
      </div>
      <div className="ko-needs">
        <span><Icon name={voice ? 'ok' : 'speaker'} />{voice ? 'Голос для «Послушать» уже есть' : 'Голос: чтобы работала кнопка «Послушать»'}</span>
        <span><Icon name={layout ? 'ok' : 'keyboard'} />{layout ? 'Раскладка уже есть' : 'Раскладка: чтобы писать хангылем'}</span>
      </div>
      <div className="row" style={{ gap: 6 }}>
        {Object.keys(SETUP_STEPS).map((x) => (
          <button key={x} className={'chip' + (x === os ? ' on' : '')} aria-pressed={x === os} onClick={() => setOs(x)}>{x}</button>
        ))}
      </div>
      <ol className="ko-steps">{SETUP_STEPS[os].map((x) => <li key={x}>{x}</li>)}</ol>
      <div className="row">
        <button className="btn sm" onClick={setupDone}>Уже установлено</button>
        <button className="btn sec sm" onClick={setupLater}>Позже</button>
      </div>
    </div>
  );
}

const SWITCH = {
  Windows: <>Нажмите <kbd>Win</kbd> + <kbd>Пробел</kbd></>,
  Mac: <>Нажмите <kbd>Control</kbd> + <kbd>Пробел</kbd></>,
};

/** Ставится под каждым полем, где пишут хангылем: value — что набрано */
export function LayoutHint({ value }) {
  useEffect(() => suggestSetup('layout'), []);
  if (!/[a-zа-яё]/i.test(value || '')) return null;
  return (
    <div className="layout-hint" role="status">
      <Icon name="keyboard" solo />
      <span>Включена не корейская раскладка. {SWITCH[deviceOs] || 'Переключите язык на клавиатуре телефона'}</span>
      <button className="btn sec sm" onClick={openSetup}>Как установить</button>
    </div>
  );
}
