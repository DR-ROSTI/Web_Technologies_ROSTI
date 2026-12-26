const API_BASE_URL = 'https://edu.std-900.ist.mospolytech.ru';
const API_KEY = '0e873ef2-2c5e-4751-9140-e14574b589b6';
const STORAGE_KEY = 'selectedDishIds_lab8';
const FALLBACK_JSON_URLS = [
    'dishes_db.json',
    'dishes.db.json',
    'https://raw.githubusercontent.com/DR-ROSTI/Web_Technologies_ROSTI/refs/heads/main/lab8/dishes_db.json'
];

function getSavedDishIds() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .map(id => Number(id))
            .filter(id => Number.isInteger(id) && id > 0);
    } catch (e) {
        console.error('Ошибка чтения localStorage:', e);
        return [];
    }
}

function saveDishIds(ids) {
    const uniqueValidIds = [...new Set(
        ids.map(id => Number(id)).filter(id => Number.isInteger(id) && id > 0)
    )];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(uniqueValidIds));
}

function clearSavedDishIds() {
    localStorage.removeItem(STORAGE_KEY);
}

function normalizeDishesList(rawDishes) {
    return (rawDishes || []).map((dish, index) => ({
        ...dish,
        id: Number(dish.id ?? index + 1),
        price: Number(dish.price),
        category: dish.category === 'main-course' ? 'main-dish' : dish.category
    }));
}

async function fetchWithTimeout(url, timeoutMs = 2000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

async function fetchAllDishes() {
    const apiEndpoint = `${API_BASE_URL}/labs/api/dishes?api_key=${encodeURIComponent(API_KEY)}`;

    try {
        const response = await fetchWithTimeout(apiEndpoint, 2000);
        if (response.ok) {
            const data = await response.json();
            const list = Array.isArray(data) ? data : data.dishes;
            if (Array.isArray(list) && list.length > 0) {
                return normalizeDishesList(list);
            }
        }
    } catch (err) {
        console.warn('API блюд недоступно или превышен таймаут, используем резервный JSON:', err);
    }

    for (const url of FALLBACK_JSON_URLS) {
        try {
            const res = await fetchWithTimeout(url, 3000);
            if (!res.ok) continue;
            const jsonData = await res.json();
            const list = Array.isArray(jsonData) ? jsonData : jsonData.dishes;
            if (Array.isArray(list) && list.length > 0) {
                return normalizeDishesList(list);
            }
        } catch (_) {
        }
    }

    throw new Error('Не удалось загрузить список блюд ни с сервера, ни из резервного источника.');
}

async function fetchDishById(dishId) {
    const endpoint = `${API_BASE_URL}/labs/api/dishes/${encodeURIComponent(dishId)}?api_key=${encodeURIComponent(API_KEY)}`;
    const response = await fetchWithTimeout(endpoint, 2000);
    if (!response.ok) {
        throw new Error(`Ошибка загрузки блюда #${dishId} (HTTP ${response.status})`);
    }
    const item = await response.json();
    return normalizeDishesList([item])[0];
}

function mapDishesByCategory(dishesList) {
    const byCategory = {
        'soup': null,
        'main-dish': null,
        'salad': null,
        'drink': null,
        'dessert': null
    };

    for (const dish of dishesList) {
        if (dish && Object.prototype.hasOwnProperty.call(byCategory, dish.category)) {
            byCategory[dish.category] = dish;
        }
    }
    return byCategory;
}

function validateLunchCombo(byCategory) {
    const hasSoup = Boolean(byCategory['soup']);
    const hasMain = Boolean(byCategory['main-dish']);
    const hasSalad = Boolean(byCategory['salad']);
    const hasDrink = Boolean(byCategory['drink']);
    const hasDessert = Boolean(byCategory['dessert']);

    if (!hasSoup && !hasMain && !hasSalad && !hasDrink && !hasDessert) {
        return 'Ничего не выбрано. Выберите блюда для заказа';
    }

    if (!hasSoup && !hasMain && !hasSalad && (hasDrink || hasDessert)) {
        return 'Выберите главное блюдо';
    }

    if (hasSoup && !hasMain && !hasSalad) {
        return 'Выберите главное блюдо/салат/стартер';
    }

    if (hasSalad && !hasSoup && !hasMain) {
        return 'Выберите суп или главное блюдо';
    }

    if (!hasDrink) {
        return 'Выберите напиток';
    }

    return null;
}

function calculateTotalPrice(dishesList) {
    return dishesList.reduce((sum, dish) => sum + Number(dish.price || 0), 0);
}

function showNotification(message) {
    const existingOverlay = document.querySelector('.notification-overlay');
    if (existingOverlay) {
        existingOverlay.remove();
    }

    const overlay = document.createElement('div');
    overlay.classList.add('notification-overlay');

    const box = document.createElement('div');
    box.classList.add('notification-box');

    const text = document.createElement('p');
    text.classList.add('notification-text');
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.classList.add('notification-btn');
    closeBtn.textContent = 'Окей 👌';

    closeBtn.addEventListener('click', () => {
        overlay.remove();
    });

    box.appendChild(text);
    box.appendChild(closeBtn);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
}