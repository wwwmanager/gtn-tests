// convert_html_to_json.js
// Node.js скрипт для конвертации HTML‑тестов (test_*.html) в JSON формат, совместимый с PWA приложением.
// Запуск: `node convert_html_to_json.js`
// Требования: Node.js >= 14

const fs = require('fs');
const path = require('path');

// Папка с HTML‑тестами (исходные файлы)
const htmlDir = path.resolve(__dirname, '..'); // предполагаем, что скрипт находится в pwa-tests/js
// Папка, куда будем сохранять JSON‑тесты
const jsonDir = path.resolve(__dirname, '..', 'data', 'tests');

if (!fs.existsSync(jsonDir)) {
    fs.mkdirSync(jsonDir, { recursive: true });
}

// Функция, которая парсит один HTML‑файл и возвращает объект теста
function parseHtml(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const dom = new (require('jsdom')).JSDOM(content);
    const document = dom.window.document;

    // Получаем заголовок теста (обычно в <title> или в <h1>)
    const title = document.querySelector('title')?.textContent?.trim() ||
        document.querySelector('h1')?.textContent?.trim() ||
        path.basename(filePath, '.html');

    // Описание – ищем первый <p> после заголовка, если есть
    const description = document.querySelector('p')?.textContent?.trim() || '';

    const fieldsets = Array.from(document.querySelectorAll('fieldset.question'));
    const questions = fieldsets.map((fs, idx) => {
        const qtext = fs.querySelector('.qtext')?.textContent?.trim() || '';
        const optionsEls = Array.from(fs.querySelectorAll('label.option'));
        const options = [];
        const correct = [];
        const isMultiple = !!fs.querySelector('input[type="checkbox"]');
        optionsEls.forEach((opt, i) => {
            // Текст внутри label, без чекбокса/радио
            const txt = opt.textContent.replace(/\s+/g, ' ').trim();
            // Убираем символы галочки/креста, если они есть
            const clean = txt.replace(/^[✓✗]\s*/, '');
            options.push(clean);
            const dataCorrect = opt.getAttribute('data-correct');
            if (dataCorrect && (dataCorrect === 'true' || dataCorrect === '1')) {
                correct.push(i);
            }
        });
        return {
            id: idx + 1,
            question: qtext,
            options,
            correct,
            type: isMultiple ? 'multiple' : 'single'
        };
    });

    const testId = path.basename(filePath, '.html'); // например test_796

    return {
        id: testId,
        title,
        description,
        version: '1.0.0',
        questions
    };
}

// Основная логика: обходим все файлы test_*.html в текущей директории
fs.readdirSync(htmlDir)
    .filter(name => /^test_\d+\.html$/i.test(name))
    .forEach(file => {
        const fullPath = path.join(htmlDir, file);
        console.log('Конвертируем', file);
        try {
            const testObj = parseHtml(fullPath);
            const outPath = path.join(jsonDir, `${testObj.id}.json`);
            fs.writeFileSync(outPath, JSON.stringify(testObj, null, 2), 'utf-8');
            console.log(' → Сохранено', outPath);
        } catch (err) {
            console.error('Ошибка при конвертации', file, err);
        }
    });

console.log('Готово! JSON‑тесты находятся в', jsonDir);
