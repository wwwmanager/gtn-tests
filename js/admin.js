// Глобальные переменные
let uploadedHTML = null;
let convertedJSON = null;
let currentSection = 'tests';

// Инициализация
document.addEventListener('DOMContentLoaded', () => {
    loadVersion();
    loadTests();
    loadSettings();
    loadLocalStats();
});

// Показать секцию
function showSection(section) {
    currentSection = section;

    // Скрыть все секции
    document.querySelectorAll('.admin-section').forEach(s => s.classList.add('hidden'));

    // Показать выбранную
    document.getElementById(section + 'Section').classList.remove('hidden');

    // Обновить навигацию
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
}

// Загрузка версии
async function loadVersion() {
    try {
        const response = await fetch('../data/version.json');
        const data = await response.json();

        document.getElementById('currentVersion').textContent = `v${data.version}`;
        document.getElementById('appVersion').textContent = data.version;
        document.getElementById('lastUpdate').textContent = new Date(data.lastUpdate).toLocaleDateString('ru-RU');
    } catch (error) {
        console.error('Ошибка загрузки версии:', error);
    }
}

// Загрузка тестов
async function loadTests() {
    try {
        const response = await fetch('../data/version.json');
        const data = await response.json();

        const grid = document.getElementById('testsGrid');
        grid.innerHTML = '';

        Object.values(data.tests).forEach(test => {
            const card = createTestAdminCard(test);
            grid.appendChild(card);
        });

        // Обновить статистику
        document.getElementById('totalTests').textContent = Object.keys(data.tests).length;
        const totalQuestions = Object.values(data.tests).reduce((sum, t) => sum + t.questionsCount, 0);
        document.getElementById('totalQuestions').textContent = totalQuestions;
    } catch (error) {
        console.error('Ошибка загрузки тестов:', error);
    }
}

// Создание карточки теста для админки
function createTestAdminCard(test) {
    const card = document.createElement('div');
    card.className = 'test-admin-card';

    card.innerHTML = `
    <h3>${test.title}</h3>
    <p>${test.description}</p>
    <div class="test-admin-meta">
      <span class="meta-badge">📝 ${test.questionsCount} вопросов</span>
      <span class="meta-badge">v${test.version}</span>
      <span class="meta-badge">${test.enabled ? '✅ Активен' : '❌ Отключен'}</span>
    </div>
    <div class="test-admin-actions">
      <button onclick="editTest('${test.id}')" class="btn-primary">Редактировать</button>
      <button onclick="toggleTest('${test.id}')" class="btn-secondary">${test.enabled ? 'Отключить' : 'Включить'}</button>
      <button onclick="deleteTest('${test.id}')" class="btn-ghost">Удалить</button>
    </div>
  `;

    return card;
}

// Обработка загрузки HTML файла
function handleHTMLUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        uploadedHTML = e.target.result;
        analyzeHTML(file.name);
    };
    reader.readAsText(file);
}

// Анализ HTML файла
function analyzeHTML(fileName) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(uploadedHTML, 'text/html');

    // Определение типа теста по названию файла
    let testType = 'unknown';
    if (fileName.includes('796')) testType = 'test_796';
    else if (fileName.includes('1013')) testType = 'test_1013';
    else if (fileName.includes('1507')) testType = 'test_1507';

    // Подсчет вопросов
    const questions = doc.querySelectorAll('fieldset.question');

    // Показать предпросмотр
    document.getElementById('fileName').textContent = fileName;
    document.getElementById('questionsFound').textContent = questions.length;
    document.getElementById('testType').textContent = testType;
    document.getElementById('uploadPreview').classList.remove('hidden');
}

// Конвертация HTML в JSON
function convertToJSON() {
    const parser = new DOMParser();
    const doc = parser.parseFromString(uploadedHTML, 'text/html');

    // Получение метаданных
    const title = doc.querySelector('title')?.textContent || 'Тест';
    const header = doc.querySelector('header h1')?.textContent || title;

    // Парсинг вопросов
    const questions = [];
    const questionElements = doc.querySelectorAll('fieldset.question');

    questionElements.forEach((fieldset, index) => {
        const questionText = fieldset.querySelector('.qtext')?.textContent.trim() || '';
        const isMultiple = fieldset.hasAttribute('data-multi') ||
            fieldset.querySelector('input[type="checkbox"]') !== null;

        const options = [];
        const correct = [];

        const optionElements = fieldset.querySelectorAll('label.option');
        optionElements.forEach((label, optIndex) => {
            const text = label.textContent.replace(/\s+/g, ' ').trim();
            // Убираем текст чекбокса/радио
            const cleanText = text.replace(/^(✓|✗|\[.*?\])\s*/, '');
            options.push(cleanText);

            if (label.hasAttribute('data-correct') && label.getAttribute('data-correct') === 'true') {
                correct.push(optIndex);
            }
        });

        questions.push({
            id: index + 1,
            question: questionText,
            options: options,
            correct: correct,
            type: isMultiple ? 'multiple' : 'single'
        });
    });

    // Создание JSON объекта
    convertedJSON = {
        id: document.getElementById('testType').textContent,
        title: header,
        description: doc.querySelector('header p')?.textContent || '',
        version: '1.0.0',
        questions: questions
    };

    // Показать результат
    document.getElementById('uploadPreview').classList.add('hidden');
    document.getElementById('conversionResult').classList.remove('hidden');
    document.getElementById('jsonPreview').textContent = JSON.stringify(convertedJSON, null, 2);
}

// Скачать JSON
function downloadJSON() {
    const dataStr = JSON.stringify(convertedJSON, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `${convertedJSON.id}.json`;
    a.click();

    URL.revokeObjectURL(url);
}

// Загрузка на GitHub (упрощенная версия)
async function uploadToGitHub() {
    const settings = JSON.parse(localStorage.getItem('adminSettings') || '{}');

    if (!settings.githubToken || !settings.repoUrl) {
        alert('⚠️ Настройте GitHub в разделе "Настройки"');
        showSection('settings');
        return;
    }

    alert('ℹ️ Функция загрузки на GitHub требует настройки GitHub API.\n\nДля ручной загрузки:\n1. Скачайте JSON файл\n2. Поместите его в папку data/tests/\n3. Обновите data/version.json\n4. Сделайте git commit и push');
}

// Сброс загрузки
function resetUpload() {
    uploadedHTML = null;
    convertedJSON = null;
    document.getElementById('htmlFileInput').value = '';
    document.getElementById('uploadPreview').classList.add('hidden');
    document.getElementById('conversionResult').classList.add('hidden');
}

// Отмена загрузки
function cancelUpload() {
    resetUpload();
}

// Обработка загрузки JSON
function handleJSONUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const json = JSON.parse(e.target.result);
            convertedJSON = json;

            document.getElementById('conversionResult').classList.remove('hidden');
            document.getElementById('jsonPreview').textContent = JSON.stringify(json, null, 2);
        } catch (error) {
            alert('❌ Ошибка парсинга JSON: ' + error.message);
        }
    };
    reader.readAsText(file);
}

// Автоинкремент версии
function incrementVersion() {
    const current = document.getElementById('appVersion').textContent;
    const parts = current.split('.');
    parts[2] = parseInt(parts[2]) + 1;
    document.getElementById('newVersion').value = parts.join('.');
}

// Публикация версии
function publishVersion() {
    const newVersion = document.getElementById('newVersion').value;
    const changelog = document.getElementById('changelogText').value;

    if (!newVersion) {
        alert('⚠️ Укажите номер версии');
        return;
    }

    alert(`📦 Для публикации версии ${newVersion}:\n\n1. Обновите data/version.json:\n   - version: "${newVersion}"\n   - lastUpdate: "${new Date().toISOString()}"\n   - changelog: добавьте запись\n\n2. Сделайте git commit:\n   git add .\n   git commit -m "Release v${newVersion}"\n   git push\n\n3. GitHub Pages автоматически обновится через 1-2 минуты`);
}

// Предпросмотр изменений
function previewChanges() {
    const newVersion = document.getElementById('newVersion').value;
    const changelog = document.getElementById('changelogText').value;

    alert(`📋 Предпросмотр версии ${newVersion}:\n\n${changelog}`);
}

// Сохранение настроек
function saveSettings() {
    const settings = {
        repoUrl: document.getElementById('repoUrl').value,
        repoBranch: document.getElementById('repoBranch').value,
        githubToken: document.getElementById('githubToken').value
    };

    localStorage.setItem('adminSettings', JSON.stringify(settings));
    alert('✅ Настройки сохранены');
}

// Загрузка настроек
function loadSettings() {
    const settings = JSON.parse(localStorage.getItem('adminSettings') || '{}');

    if (settings.repoUrl) document.getElementById('repoUrl').value = settings.repoUrl;
    if (settings.repoBranch) document.getElementById('repoBranch').value = settings.repoBranch;
    if (settings.githubToken) document.getElementById('githubToken').value = settings.githubToken;
}

// Очистка кэша
async function clearCache() {
    if (!confirm('Вы уверены? Это удалит все кэшированные данные.')) return;

    if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
    }

    alert('✅ Кэш очищен');
    window.location.reload();
}

// Экспорт данных
function exportData() {
    const data = {
        version: document.getElementById('appVersion').textContent,
        attempts: JSON.parse(localStorage.getItem('attempts') || '[]'),
        settings: JSON.parse(localStorage.getItem('adminSettings') || '{}'),
        exportDate: new Date().toISOString()
    };

    const dataStr = JSON.stringify(data, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `gtn-export-${new Date().toISOString().split('T')[0]}.json`;
    a.click();

    URL.revokeObjectURL(url);
}

// Импорт данных
function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';

    input.onchange = (e) => {
        const file = e.target.files[0];
        const reader = new FileReader();

        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target.result);

                if (data.attempts) localStorage.setItem('attempts', JSON.stringify(data.attempts));
                if (data.settings) localStorage.setItem('adminSettings', JSON.stringify(data.settings));

                alert('✅ Данные импортированы');
                window.location.reload();
            } catch (error) {
                alert('❌ Ошибка импорта: ' + error.message);
            }
        };

        reader.readAsText(file);
    };

    input.click();
}

// Загрузка локальной статистики
function loadLocalStats() {
    const attempts = JSON.parse(localStorage.getItem('attempts') || '[]');
    const container = document.getElementById('localStatsContent');

    if (attempts.length === 0) {
        container.innerHTML = '<p>Нет данных</p>';
        return;
    }

    const stats = attempts.reduce((acc, attempt) => {
        if (!acc[attempt.testId]) {
            acc[attempt.testId] = { count: 0, total: 0 };
        }
        acc[attempt.testId].count++;
        acc[attempt.testId].total += attempt.percentage;
        return acc;
    }, {});

    let html = '<table style="width:100%; border-collapse: collapse;">';
    html += '<tr><th>Тест</th><th>Попыток</th><th>Средний балл</th></tr>';

    Object.entries(stats).forEach(([testId, data]) => {
        const avg = (data.total / data.count).toFixed(1);
        html += `<tr><td>${testId}</td><td>${data.count}</td><td>${avg}%</td></tr>`;
    });

    html += '</table>';
    container.innerHTML = html;
}

// Редактирование теста
function editTest(testId) {
    alert(`Редактирование теста ${testId} будет доступно в следующей версии`);
}

// Переключение активности теста
function toggleTest(testId) {
    alert(`Переключение активности теста ${testId} будет доступно в следующей версии`);
}

// Удаление теста
function deleteTest(testId) {
    if (confirm(`Удалить тест ${testId}?`)) {
        alert('Удаление будет доступно в следующей версии');
    }
}

// Закрытие редактора
function closeEditor() {
    document.getElementById('testEditor').classList.add('hidden');
}

// Сохранение теста
function saveTest() {
    alert('Сохранение будет доступно в следующей версии');
}
