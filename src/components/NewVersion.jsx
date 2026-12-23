// Плашка сверху: «Вышла новая версия сайта» (на сервере уже другая сборка) или «Сайт обновлён»
// (открылась новая версия, а записи в «Что нового» о ней нет). См. lib/version.js.
import { useEffect, useState } from 'react';
import { useNewVersion, reloadToNew, markVersionSeen, wasUpdated } from '../lib/version';
import { hasUnseenNews, newsSeenBefore } from './WhatsNew';
import { go } from '../router';
import Icon from './Icon';

export default function NewVersion() {
  const fresh = useNewVersion();
  const [later, setLater] = useState(null); // «Позже» прячет плашку до следующей новой версии
  // если есть непрочитанное «Что нового», об обновлении скажет оно
  const [updated, setUpdated] = useState(() => wasUpdated(newsSeenBefore()) && !hasUnseenNews());
  useEffect(() => { if (!updated) markVersionSeen(); }, [updated]);

  if (fresh && later !== fresh) {
    return (
      <div className="new-version" role="status">
        <Icon name="sparkles" />
        <span>Вышла новая версия сайта</span>
        <button className="btn sm" onClick={reloadToNew}><Icon name="refresh" />Обновить</button>
        <button className="btn sm sec" onClick={() => setLater(fresh)}>Позже</button>
      </div>
    );
  }
  if (!updated) return null;
  return (
    <div className="new-version" role="status">
      <Icon name="sparkles" />
      <span>Сайт обновлён</span>
      <button className="btn sm" onClick={() => setUpdated(false)}>Понятно</button>
      <button className="btn sm sec" onClick={() => { setUpdated(false); go('/news'); }}>Все обновления</button>
    </div>
  );
}
