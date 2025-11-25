// Глобальные переменные
let currentTest = null;
let currentQuestions = null; // Вопросы для текущего режима (для экзамена - случайные)
let currentMode = 'training';
let examTimer = null;
let examStartTime = null;

// Инициализация приложения
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Инициализация PWA приложения');

    // Проверка обновлений
    await checkForUpdates();

    // Загрузка списка тестов
    await loadTestsList();

    // Проверка статуса сети
    updateOnlineStatus();
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    // Загрузка статистики
    loadStatistics();
});

// Проверка обновлений
async function checkForUpdates() {
    try {
        const response = await fetch('./data/version.json', {
            cache: 'no-store'
        });
        const serverVersion = await response.json();
        const localVersion = localStorage.getItem('appVersion') || '0.0.0';

        document.getElementById('appVersion').textContent = `v${serverVersion.version}`;

        if (serverVersion.version !== localVersion) {
            console.log('📦 Доступно обновление:', serverVersion.version);
            showUpdateBanner();
            localStorage.setItem('appVersion', serverVersion.version);
        }
    } catch (error) {
        console.log('⚠️ Не удалось проверить обновления (офлайн режим)');
    }
}

// Показать баннер обновления
function showUpdateBanner() {
    const banner = document.getElementById('updateBanner');
    banner.classList.remove('hidden');
}

// Обновить приложение
function updateApp() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
            registrations.forEach((registration) => {
                registration.update();
            });
        });
    }
    window.location.reload(true);
}

// Скрыть баннер обновления
function dismissUpdate() {
    document.getElementById('updateBanner').classList.add('hidden');
}

// Обновить статус сети
function updateOnlineStatus() {
    const statusBadge = document.getElementById('offlineStatus');
    if (navigator.onLine) {
        statusBadge.textContent = '🌐 Онлайн';
        statusBadge.style.background = 'rgba(25, 169, 116, 0.3)';
    } else {
        statusBadge.textContent = '📴 Офлайн';
        statusBadge.style.background = 'rgba(255, 114, 92, 0.3)';
    }
}

// Загрузка списка тестов
async function loadTestsList() {
    try {
        const response = await fetch('./data/version.json');
        const data = await response.json();

        const testsContainer = document.getElementById('testCards');
        testsContainer.innerHTML = '';

        Object.values(data.tests).forEach(test => {
            if (test.enabled) {
                const card = createTestCard(test);
                testsContainer.appendChild(card);
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки тестов:', error);
        showError('Не удалось загрузить список тестов');
    }
}

// Создание карточки теста
function createTestCard(test) {
    const card = document.createElement('div');
    card.className = 'test-card';
    card.onclick = () => loadTest(test.id);

    card.innerHTML = `
    <h3>${test.title}</h3>
    <p>${test.description}</p>
    <div class="test-meta">
      <span class="test-badge">📝 ${test.questionsCount} вопросов</span>
      <span class="test-badge">v${test.version}</span>
    </div>
  `;

    return card;
}

// Загрузка теста
async function loadTest(testId) {
    try {
        const response = await fetch(`./data/tests/${testId}.json`);
        currentTest = await response.json();

        document.getElementById('testSelection').classList.add('hidden');
        document.getElementById('testInterface').classList.remove('hidden');
        document.getElementById('testTitle').textContent = currentTest.title;

        renderQuestions();
        updateScore();
    } catch (error) {
        console.error('Ошибка загрузки теста:', error);
        showError('Не удалось загрузить тест');
    }
}

// Выход из теста
function exitTest() {
    document.getElementById('testInterface').classList.add('hidden');
    document.getElementById('testSelection').classList.remove('hidden');
    currentTest = null;
    if (examTimer) {
        clearInterval(examTimer);
    }
}

// Переключение режима
function switchMode(mode) {
    currentMode = mode;
    currentQuestions = null; // Сброс выбранных вопросов

    // Обновление табов
    document.getElementById('tabTraining').classList.toggle('active', mode === 'training');
    document.getElementById('tabExam').classList.toggle('active', mode === 'exam');

    // Показ/скрытие контролов
    document.getElementById('trainingControls').classList.toggle('hidden', mode !== 'training');
    document.getElementById('examControls').classList.toggle('hidden', mode !== 'exam');

    // Сброс теста и отображение всех вопросов в режиме обучения
    if (mode === 'training' && currentTest) {
        renderQuestions(currentTest.questions);
    }
    resetTest();
}

// Отрисовка вопросов
function renderQuestions(questions = null) {
    const container = document.getElementById('questionsContainer');
    container.innerHTML = '';

    const questionsToRender = questions || currentTest.questions;

    questionsToRender.forEach((q, index) => {
        const questionEl = createQuestionElement(q, index);
        container.appendChild(questionEl);
    });
}

// Создание элемента вопроса
function createQuestionElement(question, index) {
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'question';
    fieldset.id = `q${index + 1}`;

    const isMultiple = question.type === 'multiple';
    const inputType = isMultiple ? 'checkbox' : 'radio';
    const inputName = isMultiple ? `q${index + 1}[]` : `q${index + 1}`;

    // ИСПРАВЛЕНИЕ: Перемешиваем варианты ответов
    const shuffledOptions = question.options.map((option, optIndex) => ({
        text: option,
        originalIndex: optIndex,
        isCorrect: question.correct.includes(optIndex)
    })).sort(() => 0.5 - Math.random());

    let optionsHTML = '';
    shuffledOptions.forEach((option) => {
        optionsHTML += `
      <label class="option" data-correct="${option.isCorrect}" data-original-index="${option.originalIndex}">
        <input type="${inputType}" name="${inputName}" value="${option.originalIndex}">
        <span>${option.text}</span>
      </label>
    `;
    });

    fieldset.innerHTML = `
    <legend>Вопрос ${index + 1}</legend>
    <div class="qtext">${question.question}</div>
    <div class="options">${optionsHTML}</div>
    <div class="feedback"></div>
  `;

    return fieldset;
}

// Проверка ответов
function checkAnswers() {
    let correct = 0;
    const questions = document.querySelectorAll('.question');
    const questionsToCheck = currentQuestions || currentTest.questions;

    questions.forEach((q, index) => {
        const question = questionsToCheck[index];
        const selected = getSelectedAnswers(q);
        const isCorrect = arraysEqual(selected.sort(), question.correct.sort());

        q.classList.remove('correct', 'wrong');
        q.classList.add(isCorrect ? 'correct' : 'wrong');

        const feedback = q.querySelector('.feedback');
        feedback.className = 'feedback ' + (isCorrect ? 'ok' : 'bad');
        feedback.textContent = isCorrect ? '✓ Правильно!' : '✗ Неправильно';

        if (isCorrect) correct++;
    });

    updateScore(correct, questionsToCheck.length);
    saveAttempt(correct, questionsToCheck.length);
}

// Получить выбранные ответы
function getSelectedAnswers(questionEl) {
    const inputs = questionEl.querySelectorAll('input:checked');
    return Array.from(inputs).map(input => parseInt(input.value));
}

// Сравнение массивов
function arraysEqual(a, b) {
    return a.length === b.length && a.every((val, index) => val === b[index]);
}

// Показать правильные ответы
function showCorrectAnswers() {
    document.getElementById('questionsContainer').classList.add('show-answers');
}

// Сброс теста
function resetTest() {
    document.querySelectorAll('.question').forEach(q => {
        q.classList.remove('correct', 'wrong');
        q.querySelectorAll('input').forEach(input => input.checked = false);
        q.querySelector('.feedback').textContent = '';
    });
    document.getElementById('questionsContainer').classList.remove('show-answers');
    updateScore(0, currentTest?.questions.length || 0);
}

// Обновление счёта
function updateScore(correct = 0, total = 0) {
    const scoreEl = currentMode === 'exam' ? document.getElementById('examScore') : document.getElementById('score');
    scoreEl.textContent = `Счёт: ${correct} / ${total}`;

    if (total > 0) {
        const percentage = (correct / total) * 100;
        scoreEl.classList.toggle('pass', percentage >= 80);
        scoreEl.classList.toggle('fail', percentage < 80 && percentage > 0);
    }
}

// Начать экзамен
function startExam() {
    const count = parseInt(document.getElementById('examCount').value);
    const time = parseInt(document.getElementById('examTime').value);

    // Выбрать случайные вопросы
    const shuffled = [...currentTest.questions].sort(() => 0.5 - Math.random());
    currentQuestions = shuffled.slice(0, count);

    renderQuestions(currentQuestions);
    updateScore(0, currentQuestions.length);

    // Запустить таймер
    if (time > 0) {
        startTimer(time * 60);
    }

    // Показать кнопки экзамена
    document.getElementById('startExamBtn').classList.add('hidden');
    document.getElementById('finishExamBtn').classList.remove('hidden');
    document.getElementById('exitExamBtn').classList.remove('hidden');
}

// Запуск таймера
function startTimer(seconds) {
    const timerEl = document.getElementById('timer');
    timerEl.classList.remove('hidden');
    examStartTime = Date.now();

    examTimer = setInterval(() => {
        const elapsed = Math.floor((Date.now() - examStartTime) / 1000);
        const remaining = seconds - elapsed;

        if (remaining <= 0) {
            clearInterval(examTimer);
            finishExam();
            return;
        }

        const minutes = Math.floor(remaining / 60);
        const secs = remaining % 60;
        timerEl.textContent = `⏱ ${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

        timerEl.classList.toggle('warn', remaining <= 300 && remaining > 60);
        timerEl.classList.toggle('danger', remaining <= 60);
    }, 1000);
}

// Завершить экзамен
function finishExam() {
    if (examTimer) {
        clearInterval(examTimer);
    }
    checkAnswers();
    document.getElementById('timer').classList.add('hidden');
}

// Выйти из экзамена
function exitExam() {
    if (confirm('Вы уверены, что хотите выйти из экзамена?')) {
        if (examTimer) {
            clearInterval(examTimer);
        }
        currentQuestions = null;
        resetTest();

        // Вернуть кнопки в исходное состояние
        document.getElementById('startExamBtn').classList.remove('hidden');
        document.getElementById('finishExamBtn').classList.add('hidden');
        document.getElementById('exitExamBtn').classList.add('hidden');
        document.getElementById('timer').classList.add('hidden');
    }
}

// Сохранение попытки
function saveAttempt(correct, total) {
    const attempts = JSON.parse(localStorage.getItem('attempts') || '[]');
    attempts.push({
        testId: currentTest.id,
        date: new Date().toISOString(),
        correct,
        total,
        percentage: (correct / total) * 100
    });
    localStorage.setItem('attempts', JSON.stringify(attempts));
}

// Загрузка статистики
function loadStatistics() {
    const attempts = JSON.parse(localStorage.getItem('attempts') || '[]');

    if (attempts.length === 0) return;

    const totalAttempts = attempts.length;
    const avgScore = attempts.reduce((sum, a) => sum + a.percentage, 0) / totalAttempts;
    const bestScore = Math.max(...attempts.map(a => a.percentage));

    document.getElementById('totalAttempts').textContent = totalAttempts;
    document.getElementById('avgScore').textContent = avgScore.toFixed(1) + '%';
    document.getElementById('bestScore').textContent = bestScore.toFixed(1) + '%';
}

// Показать ошибку
function showError(message) {
    alert('❌ ' + message);
}
