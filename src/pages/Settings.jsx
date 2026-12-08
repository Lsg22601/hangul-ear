import { useState } from 'react';
import { useAiSettings, saveAiSettings, clearApiKey, maskKey, MODELS } from '../lib/aiSettings';

export default function Settings() {
  const s = useAiSettings();
  const [draft, setDraft] = useState('');
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState(null); // {ok, text}
  const [busy, setBusy] = useState(false);

  const test = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const { testKey } = await import('../lib/ai');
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
    saveAiSettings({ apiKey: k });
    setDraft('');
    setShow(false);
    test();
  };

  return (
    <>
      <h1>Настройки ИИ-ассистента</h1>
      <p className="sub">
        ИИ (Claude) переводит строки песен, разбирает слова и грамматику и проверяет ваши переводы.
      </p>

      <div className="card">
        <h3>API-ключ Claude</h3>
        {s.apiKey ? (
          <div className="row">
            <span className="key-chip">🔑 {maskKey(s.apiKey)}</span>
            <button className="btn sec sm" onClick={test} disabled={busy}>{busy ? 'Проверяю…' : 'Проверить ключ'}</button>
            <button className="btn sec sm danger" onClick={() => { if (confirm('Удалить ключ из этого браузера?')) { clearApiKey(); setStatus(null); } }}>Удалить ключ</button>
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
            placeholder={s.apiKey ? 'вставьте новый ключ, чтобы заменить' : 'sk-ant-api03-…'}
            autoComplete="off"
            spellCheck={false}
          />
          <button className="btn sec" onClick={() => setShow(!show)} title="Показать или скрыть">{show ? '🙈' : '👁'}</button>
          <button className="btn" onClick={save} disabled={!draft.trim()}>Сохранить</button>
        </div>
        {draft && !draft.trim().startsWith('sk-ant-') && (
          <div className="warn" style={{ fontSize: 13, marginTop: 6 }}>Ключи Claude обычно начинаются с «sk-ant-». Проверьте, что скопировали нужное.</div>
        )}
        {status && <div className={status.ok ? 'ok-msg' : 'bad'} style={{ marginTop: 10, fontSize: 14 }}>{status.ok ? '✅ ' : '❌ '}{status.text}</div>}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Модель</h3>
        {MODELS.map((m) => (
          <label key={m.id} className={'model-opt' + (s.model === m.id ? ' on' : '')}>
            <input type="radio" checked={s.model === m.id} onChange={() => saveAiSettings({ model: m.id })} />
            <div>
              <b>{m.name}</b> <span className="muted">· {m.note}</span>
              <div className="muted">{m.price} за 1 млн токенов (ввод / вывод)</div>
            </div>
          </label>
        ))}
        <div className="muted" style={{ marginTop: 8 }}>
          Разбор одной строки занимает примерно 1–3 тыс. токенов: на Opus 5.5 это около 2–6 центов, на Haiku 5.5 — доли цента.
          Результат сохраняется, поэтому повторный просмотр той же строки бесплатный.
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Как получить ключ</h3>
        <ol className="steps">
          <li>Откройте <a href="https://console.anthropic.com" target="_blank" rel="noreferrer">console.anthropic.com</a> и войдите или зарегистрируйтесь. Это отдельный аккаунт, не тот, что на claude.ai.</li>
          <li>В разделе <b>Billing</b> пополните баланс: API оплачивается отдельно от подписки Claude.</li>
          <li>В разделе <b>API Keys</b> нажмите <b>Create Key</b> и скопируйте ключ. Его показывают только один раз.</li>
          <li>Вставьте ключ в поле выше и нажмите «Сохранить».</li>
        </ol>
      </div>

      <div className="note">
        <b>Безопасность ключа.</b> Ключ хранится только в этом браузере и отправляется только на сервер Anthropic
        (api.anthropic.com). Он не попадает в резервную копию прогресса и на GitHub. Но любой, у кого есть доступ к этому
        браузеру, может его увидеть, поэтому не сохраняйте ключ на чужих компьютерах. Советуем в Claude Console задать
        месячный лимит расходов (Limits) и сделать для этого сайта отдельный ключ, который легко удалить.
      </div>
    </>
  );
}
