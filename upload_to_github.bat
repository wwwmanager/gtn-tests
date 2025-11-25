@echo off
chcp 65001 >nul
echo ========================================
echo 🚀 Загрузка PWA тестов на GitHub
echo ========================================
echo.

rem Переход в папку проекта
cd /d "%~dp0"

echo 📁 Текущая папка: %CD%
echo.

rem Проверка наличия .git папки
if exist ".git" (
    echo ⚠️  Обнаружена существующая git репозитория
    echo 🗑️  Удаление старой .git папки...
    rmdir /s /q .git
    echo ✅ Удалено
    echo.
)

echo 1️⃣  Инициализация Git репозитория...
git init
if errorlevel 1 (
    echo ❌ Ошибка инициализации Git
    pause
    exit /b 1
)
echo ✅ Git инициализирован
echo.

echo 2️⃣  Добавление всех файлов...
git add .
if errorlevel 1 (
    echo ❌ Ошибка добавления файлов
    pause
    exit /b 1
)
echo ✅ Файлы добавлены
echo.

echo 3️⃣  Создание коммита...
git commit -m "PWA тесты гостехнадзора - исправленная версия"
if errorlevel 1 (
    echo ❌ Ошибка создания коммита
    pause
    exit /b 1
)
echo ✅ Коммит создан
echo.

echo 4️⃣  Переименование ветки в main...
git branch -M main
echo ✅ Ветка переименована
echo.

echo 5️⃣  Добавление удаленного репозитория...
git remote add origin https://github.com/wwwmanager/gtn-tests.git
if errorlevel 1 (
    echo ⚠️  Удаленный репозиторий уже существует, удаляем...
    git remote remove origin
    git remote add origin https://github.com/wwwmanager/gtn-tests.git
)
echo ✅ Удаленный репозиторий добавлен
echo.

echo 6️⃣  Загрузка на GitHub...
echo ⚠️  Сейчас может появиться окно авторизации GitHub
echo.
git push -u origin main --force
if errorlevel 1 (
    echo.
    echo ❌ Ошибка загрузки на GitHub
    echo.
    echo 💡 Возможные причины:
    echo    - Репозиторий не создан на GitHub
    echo    - Неправильный логин/пароль
    echo    - Нужен Personal Access Token
    echo.
    echo 📝 Создайте новый репозиторий:
    echo    https://github.com/new
    echo    Имя: gtn-tests
    echo    Тип: Public
    echo.
    pause
    exit /b 1
)
echo.
echo ✅ Загрузка завершена!
echo.

echo ========================================
echo 🎉 Все готово!
echo ========================================
echo.
echo 📋 Следующие шаги:
echo.
echo 1. Откройте: https://github.com/wwwmanager/gtn-tests
echo 2. Проверьте, что все файлы загружены
echo 3. Перейдите в Settings → Pages
echo 4. Выберите Branch: main, Folder: / (root)
echo 5. Нажмите Save
echo 6. Подождите 1-2 минуты
echo 7. Откройте: https://wwwmanager.github.io/gtn-tests/
echo.
echo ========================================
pause
