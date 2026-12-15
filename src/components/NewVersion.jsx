// Плашка «Вышла новая версия сайта»: появляется, когда на сервере уже другая сборка (lib/version.js).
import { useState } from 'react';
import { useNewVersion, reloadToNew } from '../lib/version';
import Icon from './Icon';

export default function NewVersion() {
  const fresh = useNewVersion();
  const [later, setLater] = useState(null); // «Позже» прячет плашку до следующей новой версии
  if (!fresh || later === fresh) return null;
  return (
    <div className="new-version" role="status">
      <Icon name="sparkles" />
      <span>Вышла новая версия сайта</span>
      <button className="btn sm" onClick={reloadToNew}><Icon name="refresh" />Обновить</button>
      <button className="btn sm sec" onClick={() => setLater(fresh)}>Позже</button>
    </div>
  );
}
