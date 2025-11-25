const CACHE_VERSION = 'v1.0.0';
const CACHE_NAME = `gtn-tests-${CACHE_VERSION}`;

// Файлы для кэширования (статические ресурсы)
const STATIC_CACHE = [
    '/',
    '/index.html',
    '/admin.html',
    '/css/styles.css',
    '/css/admin.css',
    '/js/app.js',
    '/js/admin.js',
    '/manifest.json'
];

// Файлы, которые всегда загружаются с сервера (динамические данные)
const NETWORK_FIRST = [
    '/data/version.json',
    '/data/tests/'
];

// Установка Service Worker
self.addEventListener('install', (event) => {
    console.log('[SW] Установка Service Worker', CACHE_VERSION);

    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('[SW] Кэширование статических файлов');
                return cache.addAll(STATIC_CACHE);
            })
            .then(() => self.skipWaiting())
    );
});

// Активация Service Worker
self.addEventListener('activate', (event) => {
    console.log('[SW] Активация Service Worker', CACHE_VERSION);

    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('[SW] Удаление старого кэша:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// Обработка запросов
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Проверяем, нужно ли загружать с сервера
    const isNetworkFirst = NETWORK_FIRST.some(path => url.pathname.includes(path));

    if (isNetworkFirst) {
        // Стратегия: Network First (сначала сеть, потом кэш)
        event.respondWith(
            fetch(request)
                .then((response) => {
                    // Сохраняем в кэш для офлайн-режима
                    const responseClone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(request, responseClone);
                    });
                    return response;
                })
                .catch(() => {
                    // Если сеть недоступна, берём из кэша
                    return caches.match(request);
                })
        );
    } else {
        // Стратегия: Cache First (сначала кэш, потом сеть)
        event.respondWith(
            caches.match(request)
                .then((cachedResponse) => {
                    if (cachedResponse) {
                        return cachedResponse;
                    }

                    return fetch(request).then((response) => {
                        // Кэшируем новые ресурсы
                        if (request.method === 'GET') {
                            const responseClone = response.clone();
                            caches.open(CACHE_NAME).then((cache) => {
                                cache.put(request, responseClone);
                            });
                        }
                        return response;
                    });
                })
        );
    }
});

// Обработка сообщений от клиента
self.addEventListener('message', (event) => {
    if (event.data.action === 'skipWaiting') {
        self.skipWaiting();
    }

    if (event.data.action === 'clearCache') {
        event.waitUntil(
            caches.keys().then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => caches.delete(cacheName))
                );
            })
        );
    }
});

// Уведомление о новой версии
self.addEventListener('controllerchange', () => {
    console.log('[SW] Новая версия Service Worker активирована');
});
