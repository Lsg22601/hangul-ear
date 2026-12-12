# Аккаунты и облако (Supabase)

Сайт пускает только приглашённых. Прогресс каждого аккаунта хранится в таблице `progress`.

## Настройка (один раз)
1. Создать проект на https://supabase.com (бесплатный тариф).
2. **SQL Editor** → вставить `setup.sql` → Run.
3. **Authentication → Sign In / Providers → Email**: выключить «Allow new users to sign up»
   (регистрация только по приглашению). Вход по почте и паролю оставить включённым.
4. **Authentication → URL Configuration**:
   - Site URL: `https://lsg22601.github.io/hangul-ear/`
   - Redirect URLs: `https://lsg22601.github.io/hangul-ear/**` и `http://localhost:5173/**`
5. **Project Settings → API**: скопировать Project URL и anon (publishable) key в `src/lib/cloudConfig.js`.

## Пригласить человека
**Authentication → Users → Add user → Send invitation** → почта. Человек открывает ссылку из письма,
придумывает пароль и входит. Убрать доступ: там же удалить пользователя (его прогресс удалится).

## Как работает
- Прогресс живёт в localStorage и через ~1,5 с после правки копируется в облако; при возврате на вкладку
  подтягивается версия с другого устройства.
- При первом входе прогресс, накопленный в браузере до появления аккаунтов, переносится в облако
  (копия остаётся в `hangul-ear-before-login`).
- Ключи ИИ (`hangul-ear-ai`) в облако не отправляются.
- Бесплатный проект Supabase засыпает после недели без запросов — его будит кнопка Restore в панели.
