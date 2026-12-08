import { useEffect, useState } from 'react';
import {
  useAiSettings, PROVIDERS, PROVIDER_IDS, setProvider, setKey, setModel, setQwenRegion, maskKey,
} from '../lib/aiSettings';

export default function Settings() {
  const s = useAiSettings();
  const pid = s.provider;
  const p = PROVIDERS[pid];
  const key = s.keys[pid];
  const model = s.models[pid];
  const isCustom = !p.models.some((m) => m.id === model);

  const [draft, setDraft] = useState('');
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState(null); // {ok, text}
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState(isCustom ? model : '');

  useEffect(() => {
    setDraft('');
    setStatus(null);
    setCustom(isCustom ? model : '');
  }, [pid]);

  const test = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const { testKey } = await import('../lib/aiIndex');
      const name = await testKey();
      setStatus({ ok: true, text: `Ключ работает. Модель: ${name}` });
    } catch (e) {
      setStatus({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const k = draft.trim();
    if (!k) return;
    setKey(pid, k);
    setDraft('');
    setShow(false);
    test();
  };

  return (
    <>
      <h1>Настройки ИИ-ассистента</h1>
      <p className="sub">ИИ переводит строки песен, разбирает слова и грамматику и проверяет ваши переводы.</p>

      <div className="card">
        <h3>Провайдер</h3>
        <div className="providers">
          {PROVIDER_IDS.map((id) => {
            const pp = PROVIDERS[id];
            return (
              <button key={id} className={'provider' + (id === pid ? ' on' : '')} onClick={() => setProvider(id)}>
                <b>{pp.name}</b>
                <small>{pp.org}</small>
                <span className={s.keys[id] ? 'ok-msg' : 'muted'}>{s.keys[id] ? '🔑 ключ есть' : 'нет ключа'}</span>
              </button>
            );
          })}
        </div>
        <div className="muted" style={{ marginTop: 10 }}>
          Разбор строк делает выбранный здесь провайдер. Ключи разных провайдеров хранятся отдельно, переключаться можно в любой момент.
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>API-ключ {p.name}</h3>
        {key ? (
          <div className="row">
            <span className="key-chip">🔑 {maskKey(key)}</span>
            <button className="btn sec sm" onClick={test} disabled={busy}>{busy ? 'Проверяю…' : 'Проверить ключ'}</button>
            <button className="btn sec sm danger" onClick={() => { if (confirm(`Удалить ключ ${p.name} из этого браузера?`)) { setKey(pid, ''); setStatus(null); } }}>Удалить ключ</button>
          </div>
        ) : (
          <div className="muted" style={{ marginBottom: 8 }}>Ключ ещё не добавлен.</div>
        )}

        <div className="row" style={{ marginTop: 12 }}>
          <input
            type={show ? 'text' : 'password'}
            className="mono"
            style={{ flex: 1, minWidth: 260, marginTop: 0 }}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            placeholder={key ? 'вставьте новый ключ, чтобы заменить' : p.keyHint}
            autoComplete="off"
            spellCheck={false}
          />
          <button className="btn sec" onClick={() => setShow(!show)} title="Показать или скрыть">{show ? '🙈' : '👁'}</button>
          <button className="btn" onClick={save} disabled={!draft.trim()}>Сохранить</button>
        </div>
        {draft && !draft.trim().startsWith(p.keyPrefix) && (
          <div className="warn" style={{ fontSize: 13, marginTop: 6 }}>Ключи {p.name} обычно начинаются с «{p.keyPrefix}». Проверьте, что скопировали нужное.</div>
        )}
        {pid === 'claude' && draft.trim().startsWith('sk-') && !draft.trim().startsWith('sk-ant-') && (
          <div className="warn" style={{ fontSize: 13, marginTop: 6 }}>Похоже на ключ DeepSeek или Qwen. Выберите нужного провайдера выше.</div>
        )}
        {pid !== 'claude' && draft.trim().startsWith('sk-ant-') && (
          <div className="warn" style={{ fontSize: 13, marginTop: 6 }}>Это ключ Claude. Выберите провайдера Claude выше.</div>
        )}
        {status && <div className={status.ok ? 'ok-msg' : 'bad'} style={{ marginTop: 10, fontSize: 14 }}>{status.ok ? '✅ ' : '❌ '}{status.text}</div>}

        {pid === 'qwen' && (
          <div style={{ marginTop: 14 }}>
            <div className="muted">Регион ключа Qwen</div>
            <div className="row" style={{ marginTop: 6 }}>
              <label className={'chip' + (s.qwenRegion === 'intl' ? ' on' : '')}>
                <input type="radio" checked={s.qwenRegion === 'intl'} onChange={() => { setQwenRegion('intl'); setStatus(null); }} /> 🌏 Международный (Сингапур)
              </label>
              <label className={'chip' + (s.qwenRegion === 'cn' ? ' on' : '')}>
                <input type="radio" checked={s.qwenRegion === 'cn'} onChange={() => { setQwenRegion('cn'); setStatus(null); }} /> 🇨🇳 Китай (Пекин)
              </label>
            </div>
            <div className="muted" style={{ marginTop: 6 }}>Ключ работает только в регионе, где создан. Если брали ключ на alibabacloud.com, это Сингапур.</div>
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Модель {p.name}</h3>
        {p.models.map((m) => (
          <label key={m.id} className={'model-opt' + (model === m.id ? ' on' : '')}>
            <input type="radio" checked={model === m.id} onChange={() => { setModel(pid, m.id); setStatus(null); }} />
            <div>
              <b>{m.name}</b> <span className="muted">· {m.note}</span>
              <div className="muted">{m.price} · <code>{m.id}</code></div>
            </div>
          </label>
        ))}
        <label className={'model-opt' + (isCustom ? ' on' : '')}>
          <input type="radio" checked={isCustom} onChange={() => custom.trim() && setModel(pid, custom.trim())} />
          <div style={{ flex: 1 }}>
            <b>Другая модель</b> <span className="muted">· если провайдер выпустил новую</span>
            <input
              type="text"
              className="mono"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onBlur={() => custom.trim() && setModel(pid, custom.trim())}
              placeholder="точное название модели из документации"
            />
          </div>
        </label>
        {p.priceNote && <div className="muted">{p.priceNote}</div>}
        {!p.strict && (
          <div className="muted" style={{ marginTop: 6 }}>
            У {p.name} нет строгой схемы ответа, поэтому изредка ответ приходит в неправильном формате. Сайт сам повторит запрос один раз.
          </div>
        )}
        <div className="muted" style={{ marginTop: 6 }}>Результат разбора сохраняется, поэтому повторный просмотр той же строки бесплатный.</div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Как получить ключ {p.name}</h3>
        <ol className="steps">
          {p.steps.map((st, i) => (
            <li key={i}>
              {st.length === 3 ? <>{st[0]}<a href={p.console} target="_blank" rel="noreferrer">{st[1]}</a>{st[2]}</> : st[0]}
            </li>
          ))}
          <li>Вставьте ключ в поле выше и нажмите «Сохранить».</li>
        </ol>
      </div>

      <div className="note">
        <b>Безопасность и приватность.</b> Ключи хранятся только в этом браузере и отправляются только своему провайдеру
        (сейчас: {p.server}). Они не попадают в резервную копию прогресса и на GitHub. Вместе с запросом провайдер получает
        строку песни и ваш перевод{pid !== 'claude' ? '; учтите, что данные обрабатываются на серверах в Азии по правилам этого провайдера' : ''}.
        Не сохраняйте ключи на чужих компьютерах, а у провайдера по возможности задайте лимит расходов.
      </div>
    </>
  );
}
