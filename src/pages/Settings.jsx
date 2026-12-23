import { useEffect, useState } from 'react';
import {
  useAiSettings, PROVIDERS, PROVIDER_IDS, setProvider, setKey, setModel, setQwenRegion, maskKey,
  setBaseUrl, defaultBaseUrl, baseUrlFor, hasCustomBaseUrl, normalizeBaseUrl, isBlockedHttp,
} from '../lib/aiSettings';
import { useStore, setTipsOff } from '../lib/storage';
import { openSetup } from '../lib/koSetup';
import Icon from '../components/Icon';
import { ask } from '../components/Dialog';
import { supabase, currentUser, signOut, useSyncStatus, SYNC_LABELS } from '../lib/cloud';
import { ACCENTS, FONTS, useLook, setLook, preloadFonts } from '../lib/appearance';
import { usePwa, isIos, isAndroid } from '../lib/pwa';

function BaseUrlCard({ s, pid, p, onChange }) {
  const saved = s.baseUrls[pid] || '';
  const [draft, setDraft] = useState(saved);
  const [msg, setMsg] = useState(null); // {ok, text}
  useEffect(() => { setDraft(saved); setMsg(null); }, [pid]);

  const def = defaultBaseUrl(pid, s);
  const norm = normalizeBaseUrl(pid, draft);
  const changed = (norm.url ?? draft.trim()) !== saved;

  const save = () => {
    if (norm.error) { setMsg({ ok: false, text: norm.error }); return; }
    setBaseUrl(pid, norm.url);
    setDraft(norm.url);
    setMsg({ ok: true, text: norm.url ? `Сохранено. Запросы ${p.name} теперь идут на ${norm.url}` : 'Возвращён официальный адрес.' });
    onChange();
  };
  const reset = () => {
    setBaseUrl(pid, '');
    setDraft('');
    setMsg({ ok: true, text: 'Возвращён официальный адрес.' });
    onChange();
  };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3>Адрес API (base URL) {p.name}</h3>
      <div className="muted">
        Обычно менять не нужно. Свой адрес нужен, если вы ходите к {p.name} через прокси, шлюз вроде OpenRouter или LiteLLM,
        или если официальный адрес у вас не открывается.
      </div>
      <div style={{ marginTop: 8, fontSize: 14 }}>
        Сейчас: <code>{baseUrlFor(pid, s)}</code>{' '}
        {hasCustomBaseUrl(pid, s) ? <span className="warn">· свой адрес</span> : <span className="muted">· официальный</span>}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <input
          type="text"
          className="mono"
          style={{ flex: 1, minWidth: 260, marginTop: 0 }}
          value={draft}
          onChange={(e) => { setDraft(e.target.value); setMsg(null); }}
          onKeyDown={(e) => e.key === 'Enter' && changed && save()}
          placeholder={def}
          autoComplete="off"
          spellCheck={false}
        />
        <button className="btn" onClick={save} disabled={!changed}>Сохранить</button>
        {saved && <button className="btn sec" onClick={reset}>Сбросить</button>}
      </div>
      <div className="muted" style={{ marginTop: 6, fontSize: 13 }}>
        {pid === 'claude'
          ? <>Укажите адрес без «/v1» на конце, например <code>https://my-proxy.example.com</code>. Сайт сам добавит <code>/v1/messages</code>.</>
          : <>Укажите адрес OpenAI-совместимого API, обычно с «/v1» на конце, например <code>https://my-proxy.example.com/v1</code>. Сайт сам добавит <code>/chat/completions</code>.</>}
        {' '}Пустое поле означает официальный адрес.
      </div>
      {draft.trim() && norm.url && norm.url !== draft.trim() && !norm.error && (
        <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>Будет сохранено как <code>{norm.url}</code></div>
      )}
      {norm.url && isBlockedHttp(norm.url) && (
        <div className="warn" style={{ fontSize: 13, marginTop: 6 }}>
          Браузер не пустит сайт с https к адресу с http (кроме localhost). Используйте https-адрес.
        </div>
      )}
      {msg && <div className={msg.ok ? 'ok-msg' : 'bad'} style={{ marginTop: 8, fontSize: 14 }}><Icon name={msg.ok ? 'ok' : 'error'} />{msg.text}</div>}
      <div className="muted" style={{ marginTop: 8, fontSize: 13 }}>
        Ключ {p.name} будет отправляться на этот адрес, так что указывайте только сервер, которому доверяете.
        Сервер должен разрешать запросы из браузера (CORS). Проверить адрес можно кнопкой «Проверить ключ» выше.
      </div>
    </div>
  );
}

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
      <h1>Настройки</h1>
      <AppearanceCard />
      <InstallCard />
      <HelpCard />

      <h2 className="section-h">ИИ-ассистент</h2>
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
                <span className={s.keys[id] ? 'ok-msg' : 'muted'}>{s.keys[id] ? <><Icon name="key" />ключ есть</> : 'нет ключа'}</span>
              </button>
            );
          })}
        </div>
        <div className="muted" style={{ marginTop: 10 }}>
          Разбор строк делает выбранный здесь провайдер. Ключи разных провайдеров хранятся отдельно, переключаться можно в любой момент.
        </div>
      </div>

      <div className="settings-grid">
      <div className="settings-col">
      <div className="card" style={{ marginTop: 16 }}>
        <h3>API-ключ {p.name}</h3>
        {key ? (
          <div className="row">
            <span className="key-chip"><Icon name="key" />{maskKey(key)}</span>
            <button className="btn sec sm" onClick={test} disabled={busy}>{busy ? 'Проверяю…' : 'Проверить ключ'}</button>
            <button className="btn sec sm danger" onClick={async () => { if (await ask({ title: `Удалить ключ ${p.name}?`, text: 'Ключ сотрётся только из этого браузера. Чтобы снова пользоваться ИИ, его нужно будет вставить заново.', ok: 'Удалить ключ', danger: true })) { setKey(pid, ''); setStatus(null); } }}>Удалить ключ</button>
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
          <button className="btn sec" onClick={() => setShow(!show)} title="Показать или скрыть"><Icon name={show ? 'eyeOff' : 'eye'} solo /></button>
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
        {status && <div className={status.ok ? 'ok-msg' : 'bad'} style={{ marginTop: 10, fontSize: 14 }}><Icon name={status.ok ? 'ok' : 'error'} />{status.text}</div>}

        {pid === 'qwen' && (
          <div style={{ marginTop: 14 }}>
            <div className="muted">Регион ключа Qwen</div>
            <div className="row" style={{ marginTop: 6 }}>
              <label className={'chip' + (s.qwenRegion === 'intl' ? ' on' : '')}>
                <input type="radio" checked={s.qwenRegion === 'intl'} onChange={() => { setQwenRegion('intl'); setStatus(null); }} /> <Icon name="globe" />Международный (Сингапур)
              </label>
              <label className={'chip' + (s.qwenRegion === 'cn' ? ' on' : '')}>
                <input type="radio" checked={s.qwenRegion === 'cn'} onChange={() => { setQwenRegion('cn'); setStatus(null); }} /> <Icon name="globe" />Китай (Пекин)
              </label>
            </div>
            <div className="muted" style={{ marginTop: 6 }}>Ключ работает только в регионе, где создан. Если брали ключ на alibabacloud.com, это Сингапур.</div>
            {hasCustomBaseUrl('qwen', s) && (
              <div className="warn" style={{ marginTop: 6, fontSize: 13 }}>Сейчас задан свой base URL, поэтому регион не используется.</div>
            )}
          </div>
        )}
      </div>

      <BaseUrlCard s={s} pid={pid} p={p} onChange={() => setStatus(null)} />
      </div>
      <div className="settings-col">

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
      </div>
      </div>

      <div className="note">
        <b>Безопасность и приватность.</b> Ключи хранятся только в этом браузере и отправляются только своему провайдеру
        (сейчас: {hasCustomBaseUrl(pid, s) ? `${new URL(baseUrlFor(pid, s)).host}, свой адрес` : p.server}). Они не попадают в резервную копию прогресса и на GitHub. Вместе с запросом провайдер получает
        строку песни и ваш перевод, а в «Диалоге с ИИ» — ваши реплики{pid !== 'claude' ? '; учтите, что данные обрабатываются на серверах в Азии по правилам этого провайдера' : ''}.
        Не сохраняйте ключи на чужих компьютерах, а у провайдера по возможности задайте лимит расходов.
      </div>

      <AccountCard />
    </>
  );
}

/** Аккаунт: почта, облако, смена пароля, выход (на телефоне меню без кнопки «Выйти») */
/** Приложение на телефоне: кнопка установки (Android, ПК) или подсказка для iPhone */
function InstallCard() {
  const pwa = usePwa();
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3><Icon name="phone" />Приложение на телефоне</h3>
      {pwa.installed ? (
        <div className="note ok" style={{ margin: 0 }}>Сайт открыт как приложение — он уже на главном экране.</div>
      ) : (
        <>
          <p className="muted" style={{ margin: '4px 0 12px' }}>
            Значок 한 на главном экране: сайт открывается во весь экран, без строки браузера, и запускается даже без сети.
          </p>
          {pwa.canInstall ? (
            <button className="btn" onClick={pwa.install}><Icon name="phone" plain />Установить</button>
          ) : isIos ? (
            <ol className="install-steps">
              <li>Откройте сайт в <b>Safari</b>.</li>
              <li>Нажмите «Поделиться» (квадрат со стрелкой вверх) внизу экрана.</li>
              <li>Выберите «На экран „Домой“» и нажмите «Добавить».</li>
              <li>Откройте 한글 Ear со значка и войдите ещё раз — у приложения на iPhone свой вход.</li>
            </ol>
          ) : (
            <ol className="install-steps">
              {isAndroid
                ? <li>Откройте сайт в <b>Chrome</b> и нажмите меню ⋮ справа вверху.</li>
                : <li>На телефоне откройте этот сайт в Chrome (Android) или Safari (iPhone).</li>}
              <li>{isAndroid ? 'Выберите «Добавить на главный экран» или «Установить приложение».' : 'В Chrome на компьютере — значок установки справа в адресной строке.'}</li>
            </ol>
          )}
        </>
      )}
    </div>
  );
}

function AccountCard() {
  const sync = useSyncStatus();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return setMsg({ ok: false, text: 'Нужно не меньше 8 символов.' });
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) setMsg({ ok: false, text: error.message });
    else { setMsg({ ok: true, text: 'Пароль изменён.' }); setPw(''); setOpen(false); }
  };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3><Icon name="cloud" />Аккаунт</h3>
      <p className="muted" style={{ margin: '4px 0 12px' }}>
        {currentUser()?.email} · прогресс: {SYNC_LABELS[sync] || 'хранится в облаке'}. Ключи ИИ в облако не попадают.
      </p>
      {open && (
        <form onSubmit={save} className="row" style={{ marginBottom: 12 }}>
          <input type="password" autoComplete="new-password" placeholder="новый пароль" value={pw} onChange={(e) => setPw(e.target.value)} style={{ maxWidth: 260, marginTop: 0 }} />
          <button className="btn">Сохранить</button>
        </form>
      )}
      {msg && <div className={'note ' + (msg.ok ? 'ok' : '')}>{msg.text}</div>}
      <div className="row">
        <button className="btn sec" onClick={() => { setOpen(!open); setMsg(null); }}><Icon name="lock" />Сменить пароль</button>
        <button className="btn sec" onClick={signOut}><Icon name="logout" />Выйти</button>
      </div>
    </div>
  );
}

/** Подсказки новичку и установка корейского языка */
function HelpCard() {
  const { tipsOff } = useStore();
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3><Icon name="bulb" />Подсказки и корейский язык</h3>
      <div className="row">
        <button className="btn sec" onClick={openSetup}><Icon name="keyboard" />Как установить голос и раскладку</button>
        <label className="chip"><input type="checkbox" checked={!tipsOff} onChange={(e) => setTipsOff(!e.target.checked)} /> показывать подсказки, с чего начать</label>
      </div>
    </div>
  );
}

/** Оформление: акцентный цвет и шрифт хангыля */
function AppearanceCard() {
  const look = useLook();
  useEffect(() => { preloadFonts(); }, []);
  return (
    <div className="card look-card">
      <h3><Icon name="palette" />Оформление</h3>
      <div className="look-row">
        <span className="muted">Акцентный цвет</span>
        <div className="swatches">
          {Object.entries(ACCENTS).map(([id, a]) => (
            <button key={id} className={'swatch' + (look.accent === id ? ' on' : '')} style={{ '--c': a.dark }}
              title={a.name} aria-label={a.name} onClick={() => setLook({ accent: id })} />
          ))}
          <span className="muted">{ACCENTS[look.accent].name}</span>
        </div>
      </div>
      <div className="look-row">
        <span className="muted">Шрифт хангыля</span>
        <div className="font-grid">
          {Object.entries(FONTS).map(([id, f]) => (
            <button key={id} className={'font-opt' + (look.font === id ? ' on' : '')} onClick={() => setLook({ font: id })}>
              <span className="font-sample" style={{ fontFamily: `${f.family}, "Malgun Gothic", sans-serif` }}>안녕하세요</span>
              <b>{f.name}</b>
              <small className="muted">{f.note}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
