document.addEventListener('DOMContentLoaded', async () => {
    const ORDERS_STORAGE_KEY = 'savedOrders_lab10';
    const tbody = document.getElementById('orders-tbody');
    const ordersTable = document.getElementById('orders-table');
    const emptyMsg = document.getElementById('orders-empty-msg');
    const viewModal = document.getElementById('view-modal');
    const viewModalBody = document.getElementById('view-modal-body');
    const editModal = document.getElementById('edit-modal');
    const editForm = document.getElementById('edit-order-form');
    const editDeliveryRadios = editForm.querySelectorAll('input[name="delivery_type"]');
    const editTimeInput = document.getElementById('edit-delivery-time');
    const deleteModal = document.getElementById('delete-modal');
    const confirmDeleteBtn = document.getElementById('confirm-delete-btn');

    let dishesMap = new Map();
    let ordersList = [];
    let activeOrderId = null;
    let isOfflineMode = false;

    const DISH_FIELDS = [
        { key: 'soup_id', label: 'Суп' },
        { key: 'main_course_id', label: 'Основное блюдо' },
        { key: 'salad_id', label: 'Салат/стартер' },
        { key: 'drink_id', label: 'Напиток' },
        { key: 'dessert_id', label: 'Десерт' }
    ];

    function formatDateTime(isoString) {
        if (!isoString) return '—';
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return isoString;
        const pad = n => String(n).padStart(2, '0');
        return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function formatDeliveryTime(order) {
        if (order.delivery_type === 'by_time' && order.delivery_time) {
            return String(order.delivery_time).slice(0, 5);
        }
        return 'Как можно скорее (с 7:00 до 23:00)';
    }


    function isOrderEditable(order) {
        if (!order.created_at) return false;
        const orderDate = new Date(order.created_at);
        const now = new Date();
        return (
            orderDate.getFullYear() === now.getFullYear() &&
            orderDate.getMonth() === now.getMonth() &&
            orderDate.getDate() === now.getDate()
        );
    }

    function getOrderDishes(order) {
        return DISH_FIELDS
            .map(field => {
                const dishId = order[field.key];
                if (!dishId) return null;
                const dish = dishesMap.get(Number(dishId));
                return dish ? { label: field.label, dish } : null;
            })
            .filter(Boolean);
    }

    function getOrderTotal(order) {
        return getOrderDishes(order).reduce((sum, item) => sum + Number(item.dish.price || 0), 0);
    }


    function createDemoOrders() {
        const now = new Date();
        const yesterday = new Date(now);
        yesterday.setDate(now.getDate() - 1);

        return [
            {
                id: 1001,
                created_at: now.toISOString(),
                full_name: 'Иванов Иван Иванович',
                email: 'ivanov@example.ru',
                phone: '+79991234567',
                delivery_address: 'г. Москва, ул. Большая Семёновская, д. 38',
                delivery_type: 'by_time',
                delivery_time: '18:30',
                comment: 'Позвонить за 10 минут до прибытия (демо-заказ за сегодня)',
                soup_id: 1,
                main_course_id: 7,
                salad_id: 16,
                drink_id: 19,
                dessert_id: 28
            },
            {
                id: 1002,
                created_at: yesterday.toISOString(),
                full_name: 'Петров Пётр Петрович',
                email: 'petrov@example.ru',
                phone: '+79997654321',
                delivery_address: 'г. Москва, ул. Автозаводская, д. 16',
                delivery_type: 'now',
                delivery_time: '',
                comment: 'Вчерашний заказ — редактирование заблокировано',
                main_course_id: 8,
                drink_id: 22
            }
        ];
    }

    function getLocalOrders() {
        try {
            const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
            if (!raw) {
                const demo = createDemoOrders();
                localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(demo));
                return demo;
            }
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            console.error('Ошибка чтения локальных заказов:', e);
            return createDemoOrders();
        }
    }

    function saveLocalOrders(list) {
        localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(list));
    }


    function openModal(modalEl) {
        modalEl.style.display = 'flex';
    }

    function closeAllModals() {
        viewModal.style.display = 'none';
        editModal.style.display = 'none';
        deleteModal.style.display = 'none';
        activeOrderId = null;
    }

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
        btn.addEventListener('click', closeAllModals);
    });

    [viewModal, editModal, deleteModal].forEach(overlay => {
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeAllModals();
        });
    });


    function renderOrdersTable() {
        tbody.innerHTML = '';

        const sorted = [...ordersList].sort(
            (a, b) => new Date(b.created_at) - new Date(a.created_at)
        );

        if (sorted.length === 0) {
            ordersTable.style.display = 'none';
            emptyMsg.style.display = 'block';
            return;
        }

        ordersTable.style.display = 'table';
        emptyMsg.style.display = 'none';

        sorted.forEach((order, index) => {
            const dishItems = getOrderDishes(order);
            const compositionText = dishItems.map(item => item.dish.name).join(', ') || '—';
            const total = getOrderTotal(order);
            const editable = isOrderEditable(order);

            const editBtnAttr = editable
                ? `title="Редактировать"`
                : `disabled title="Заказ уже закрыт, редактирование недоступно"`;

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${index + 1}</td>
                <td>${formatDateTime(order.created_at)}</td>
                <td>${compositionText}</td>
                <td>${total}₽</td>
                <td>${formatDeliveryTime(order)}</td>
                <td>
                    <div class="action-buttons">
                        <button type="button" class="icon-btn view-btn" title="Подробнее" data-id="${order.id}">
                            <i class="bi bi-eye"></i>
                        </button>
                        <button type="button" class="icon-btn edit-btn" ${editBtnAttr} data-id="${order.id}">
                            <i class="bi bi-pencil"></i>
                        </button>
                        <button type="button" class="icon-btn delete-btn" title="Удалить" data-id="${order.id}">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    function renderDishesRowsHtml(order) {
        return getOrderDishes(order)
            .map(item => `
                <div class="modal-row">
                    <span class="modal-label">${item.label}</span>
                    <span>${item.dish.name} (${item.dish.price}₽)</span>
                </div>
            `)
            .join('');
    }

    function openViewModal(order) {
        const total = getOrderTotal(order);
        viewModalBody.innerHTML = `
            <div class="modal-row">
                <span class="modal-label">Дата оформления</span>
                <span>${formatDateTime(order.created_at)}</span>
            </div>

            <h4 class="modal-subtitle">Доставка</h4>
            <div class="modal-row">
                <span class="modal-label">Имя получателя</span>
                <span>${order.full_name || '—'}</span>
            </div>
            <div class="modal-row">
                <span class="modal-label">Адрес доставки</span>
                <span>${order.delivery_address || '—'}</span>
            </div>
            <div class="modal-row">
                <span class="modal-label">Время доставки</span>
                <span>${formatDeliveryTime(order)}</span>
            </div>
            <div class="modal-row">
                <span class="modal-label">Телефон</span>
                <span>${order.phone || '—'}</span>
            </div>
            <div class="modal-row">
                <span class="modal-label">Email</span>
                <span>${order.email || '—'}</span>
            </div>

            <h4 class="modal-subtitle">Комментарий</h4>
            <p>${order.comment ? order.comment : '—'}</p>

            <h4 class="modal-subtitle">Состав заказа</h4>
            <div class="modal-dishes-list">${renderDishesRowsHtml(order)}</div>
            <p class="modal-total"><strong>Стоимость: ${total}₽</strong></p>
        `;
        openModal(viewModal);
    }

    function syncEditTimeField(deliveryType) {
        if (deliveryType === 'by_time') {
            editTimeInput.disabled = false;
            editTimeInput.required = true;
        } else {
            editTimeInput.value = '';
            editTimeInput.disabled = true;
            editTimeInput.required = false;
        }
    }

    editDeliveryRadios.forEach(radio => {
        radio.addEventListener('change', (event) => {
            syncEditTimeField(event.target.value);
        });
    });

    function openEditModal(order) {
        if (!isOrderEditable(order)) {
            showNotification('Редактирование доступно только для заказов, оформленных сегодня.');
            return;
        }

        activeOrderId = order.id;
        document.getElementById('edit-created-at').textContent = formatDateTime(order.created_at);
        document.getElementById('edit-full-name').value = order.full_name || '';
        document.getElementById('edit-address').value = order.delivery_address || '';
        document.getElementById('edit-phone').value = order.phone || '';
        document.getElementById('edit-email').value = order.email || '';
        document.getElementById('edit-comment').value = order.comment || '';

        const type = order.delivery_type === 'by_time' ? 'by_time' : 'now';
        editDeliveryRadios.forEach(radio => {
            radio.checked = radio.value === type;
        });
        syncEditTimeField(type);
        editTimeInput.value = type === 'by_time' && order.delivery_time
            ? String(order.delivery_time).slice(0, 5)
            : '';

        document.getElementById('edit-dishes-list').innerHTML = renderDishesRowsHtml(order);
        document.getElementById('edit-total-price').textContent = `${getOrderTotal(order)}₽`;

        openModal(editModal);
    }

    function openDeleteModal(order) {
        activeOrderId = order.id;
        openModal(deleteModal);
    }

    tbody.addEventListener('click', (event) => {
        const btn = event.target.closest('button[data-id]');
        if (!btn || btn.disabled) return;

        const orderId = Number(btn.getAttribute('data-id'));
        const order = ordersList.find(o => Number(o.id) === orderId);
        if (!order) return;

        if (btn.classList.contains('view-btn')) openViewModal(order);
        if (btn.classList.contains('edit-btn')) openEditModal(order);
        if (btn.classList.contains('delete-btn')) openDeleteModal(order);
    });


    editForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!activeOrderId) return;

        const formData = new FormData(editForm);
        const deliveryType = formData.get('delivery_type');
        const payload = {
            full_name: String(formData.get('full_name') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            phone: String(formData.get('phone') || '').trim(),
            delivery_address: String(formData.get('delivery_address') || '').trim(),
            delivery_type: deliveryType,
            comment: String(formData.get('comment') || '').trim()
        };

        if (deliveryType === 'by_time') {
            const timeVal = String(formData.get('delivery_time') || '').trim();
            if (!timeVal) {
                showNotification('Укажите время доставки');
                return;
            }
            payload.delivery_time = timeVal;
        } else {
            payload.delivery_time = '';
        }

        if (isOfflineMode) {
            ordersList = ordersList.map(o =>
                Number(o.id) === Number(activeOrderId) ? { ...o, ...payload } : o
            );
            saveLocalOrders(ordersList);
            closeAllModals();
            renderOrdersTable();
            showNotification('Заказ успешно изменён (локальный режим)');
            return;
        }

        const url = `${API_BASE_URL}/labs/api/orders/${activeOrderId}?api_key=${encodeURIComponent(API_KEY)}`;

        try {
            const response = await fetch(url, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                showNotification(result.error || result.message || `Ошибка сервера (${response.status})`);
                return;
            }

            ordersList = ordersList.map(o =>
                Number(o.id) === Number(activeOrderId) ? { ...o, ...result } : o
            );
            closeAllModals();
            renderOrdersTable();
            showNotification('Заказ успешно изменён');
        } catch (err) {
            console.error('Ошибка при обновлении заказа:', err);
            showNotification(`Ошибка при изменении заказа: ${err.message}`);
        }
    });


    confirmDeleteBtn.addEventListener('click', async () => {
        if (!activeOrderId) return;

        if (isOfflineMode) {
            ordersList = ordersList.filter(o => Number(o.id) !== Number(activeOrderId));
            saveLocalOrders(ordersList);
            closeAllModals();
            renderOrdersTable();
            showNotification('Заказ успешно удалён (локальный режим)');
            return;
        }

        const url = `${API_BASE_URL}/labs/api/orders/${activeOrderId}?api_key=${encodeURIComponent(API_KEY)}`;

        try {
            const response = await fetch(url, { method: 'DELETE' });
            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                showNotification(result.error || result.message || `Ошибка сервера (${response.status})`);
                return;
            }

            ordersList = ordersList.filter(o => Number(o.id) !== Number(activeOrderId));
            closeAllModals();
            renderOrdersTable();
            showNotification('Заказ успешно удалён');
        } catch (err) {
            console.error('Ошибка при удалении заказа:', err);
            showNotification(`Ошибка при удалении заказа: ${err.message}`);
        }
    });

    async function loadOrdersFromServer() {
        const url = `${API_BASE_URL}/labs/api/orders?api_key=${encodeURIComponent(API_KEY)}`;
        const response = await fetch(url);
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.error || `HTTP ${response.status}`);
        }
        return Array.isArray(data) ? data : [];
    }

    try {
        const allDishes = await fetchAllDishes();
        dishesMap = new Map(allDishes.map(d => [Number(d.id), d]));
    } catch (dishErr) {
        console.error('Не удалось загрузить справочник блюд:', dishErr);
        showNotification('Не удалось загрузить меню для отображения состава заказов.');
    }

    try {
        ordersList = await loadOrdersFromServer();
        isOfflineMode = false;
    } catch (serverErr) {
        console.warn('API заказов недоступен, включаем локальный режим (localStorage):', serverErr);
        isOfflineMode = true;
        ordersList = getLocalOrders();
        showNotification('Сервер API недоступен — показаны локальные заказы из localStorage.');
    }

    renderOrdersTable();
});