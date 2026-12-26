document.addEventListener('DOMContentLoaded', async () => {
    const ORDERS_STORAGE_KEY = 'savedOrders_lab8';
    const emptyMessageEl = document.getElementById('empty-order-message');
    const dishesGridEl = document.getElementById('checkout-dishes-grid');

    const summaryEls = {
        'soup': document.getElementById('summary-soup'),
        'main-dish': document.getElementById('summary-main-dish'),
        'salad': document.getElementById('summary-salad'),
        'drink': document.getElementById('summary-drink'),
        'dessert': document.getElementById('summary-dessert')
    };

    const emptyCategoryLabels = {
        'soup': 'Не выбран',
        'main-dish': 'Не выбрано',
        'salad': 'Не выбран',
        'drink': 'Не выбран',
        'dessert': 'Не выбран'
    };

    const totalPriceEl = document.getElementById('summary-total-price');
    const checkoutForm = document.getElementById('checkout-form');
    const deliveryRadios = document.querySelectorAll('input[name="delivery_type"]');
    const deliveryTimeInput = document.getElementById('delivery_time');

    let loadedDishes = [];

    function saveOrderLocally(payload) {
        const existing = JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || '[]');
        existing.unshift({
            id: Date.now(),
            created_at: new Date().toISOString(),
            ...payload
        });
        localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(existing));
    }

    async function loadSelectedDishesFromServer() {
        const savedIds = getSavedDishIds();
        if (savedIds.length === 0) {
            loadedDishes = [];
            return;
        }

        try {
            const all = await fetchAllDishes();
            const savedSet = new Set(savedIds.map(Number));
            loadedDishes = all.filter(d => savedSet.has(Number(d.id)));
        } catch (error) {
            console.error('Ошибка загрузки выбранных блюд:', error);
            showNotification('Не удалось загрузить данные о блюдах.');
            loadedDishes = [];
        }
    }

    function renderCompositionCards() {
        dishesGridEl.innerHTML = '';

        if (loadedDishes.length === 0) {
            emptyMessageEl.style.display = 'block';
            dishesGridEl.style.display = 'none';
            return;
        }

        emptyMessageEl.style.display = 'none';
        dishesGridEl.style.display = 'grid';

        loadedDishes.forEach(dish => {
            const card = document.createElement('div');
            card.classList.add('dish-card');
            card.setAttribute('data-dish-id', String(dish.id));
            card.innerHTML = `
                <img src="${dish.image}" alt="${dish.name}">
                <p class="price">${dish.price} ₽</p>
                <p class="name">${dish.name}</p>
                <p class="weight">${dish.count}</p>
                <button type="button" class="remove-dish-btn">Удалить</button>
            `;

            const removeBtn = card.querySelector('.remove-dish-btn');
            removeBtn.addEventListener('click', () => {
                removeDishFromOrder(dish.id);
            });

            dishesGridEl.appendChild(card);
        });
    }

    function updateOrderSummary() {
        const byCategory = mapDishesByCategory(loadedDishes);

        Object.keys(summaryEls).forEach(category => {
            const targetEl = summaryEls[category];
            if (!targetEl) return;

            const dish = byCategory[category];
            if (dish) {
                targetEl.textContent = `${dish.name} ${dish.price}₽`;
            } else {
                targetEl.textContent = emptyCategoryLabels[category];
            }
        });

        const total = calculateTotalPrice(loadedDishes);
        totalPriceEl.textContent = `${total}₽`;
    }

    function removeDishFromOrder(dishId) {
        loadedDishes = loadedDishes.filter(dish => Number(dish.id) !== Number(dishId));
        saveDishIds(loadedDishes.map(dish => dish.id));
        renderCompositionCards();
        updateOrderSummary();
    }

    deliveryRadios.forEach(radio => {
        radio.addEventListener('change', (event) => {
            if (event.target.value === 'by_time') {
                deliveryTimeInput.disabled = false;
                deliveryTimeInput.required = true;
            } else {
                deliveryTimeInput.value = '';
                deliveryTimeInput.disabled = true;
                deliveryTimeInput.required = false;
            }
        });
    });

    checkoutForm.addEventListener('reset', () => {
        deliveryTimeInput.value = '';
        deliveryTimeInput.disabled = true;
        deliveryTimeInput.required = false;
    });

    function buildOrderPayload() {
        const byCategory = mapDishesByCategory(loadedDishes);
        const formData = new FormData(checkoutForm);
        const deliveryType = formData.get('delivery_type');
        const rawTime = String(formData.get('delivery_time') || '').trim();

        const payload = {
            full_name: String(formData.get('full_name') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            subscribe: document.getElementById('subscribe').checked ? 1 : 0,
            phone: String(formData.get('phone') || '').trim(),
            delivery_address: String(formData.get('delivery_address') || '').trim(),
            delivery_type: deliveryType,
            comment: String(formData.get('comment') || '').trim()
        };

        if (deliveryType === 'by_time' && rawTime) {
            payload.delivery_time = rawTime;
        }

        if (byCategory['soup']) payload.soup_id = Number(byCategory['soup'].id);
        if (byCategory['main-dish']) payload.main_course_id = Number(byCategory['main-dish'].id);
        if (byCategory['salad']) payload.salad_id = Number(byCategory['salad'].id);
        if (byCategory['drink']) payload.drink_id = Number(byCategory['drink'].id);
        if (byCategory['dessert']) payload.dessert_id = Number(byCategory['dessert'].id);

        return payload;
    }

    function validateFormFields(payload) {
        if (!payload.full_name) return 'Укажите имя';
        if (!payload.email || !payload.email.includes('@')) return 'Укажите корректный email';
        if (!payload.phone) return 'Укажите номер телефона';
        if (!payload.delivery_address) return 'Укажите адрес доставки';
        if (payload.delivery_type === 'by_time' && !payload.delivery_time) {
            return 'Укажите время доставки';
        }
        return null;
    }

    checkoutForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        const byCategory = mapDishesByCategory(loadedDishes);
        const comboError = validateLunchCombo(byCategory);
        if (comboError) {
            showNotification(comboError);
            return;
        }

        const payload = buildOrderPayload();
        const fieldError = validateFormFields(payload);
        if (fieldError) {
            showNotification(fieldError);
            return;
        }

        const formDataToSend = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                formDataToSend.append(key, String(value));
            }
        });

        const createOrderUrl = `${API_BASE_URL}/labs/api/orders?api_key=${encodeURIComponent(API_KEY)}`;

        try {
            const response = await fetch(createOrderUrl, {
                method: 'POST',
                body: formDataToSend
            });

            const resultData = await response.json().catch(() => ({}));

            if (!response.ok) {
                const serverError = resultData.error || resultData.message || `Ошибка сервера (${response.status})`;
                showNotification(serverError);
                return;
            }

            clearSavedDishIds();
            loadedDishes = [];
            checkoutForm.reset();
            renderCompositionCards();
            updateOrderSummary();
            showNotification('Заказ успешно оформлен!');
        } catch (networkError) {
            console.error('Ошибка при отправке заказа:', networkError);
            saveOrderLocally(payload);
            clearSavedDishIds();
            loadedDishes = [];
            checkoutForm.reset();
            renderCompositionCards();
            updateOrderSummary();
            showNotification('Сервер недоступен — заказ сохранён локально.');
        }
    });

    await loadSelectedDishesFromServer();
    renderCompositionCards();
    updateOrderSummary();
});