document.addEventListener('DOMContentLoaded', () => {
    const stickyBar = document.getElementById('sticky-order-bar');
    const stickyPriceEl = document.getElementById('sticky-total-price');
    const stickyHintEl = document.getElementById('sticky-combo-hint');
    const checkoutLink = document.getElementById('proceed-to-checkout-link');
    const mainElement = document.querySelector('main');

    function getSelectedDishObjects() {
        const savedIds = getSavedDishIds();
        return savedIds
            .map(id => dishes.find(item => Number(item.id) === Number(id)))
            .filter(Boolean);
    }

    function syncCardsWithStorage() {
        const selectedIds = new Set(getSavedDishIds());
        const allCards = document.querySelectorAll('.dish-card');

        allCards.forEach(card => {
            const cardId = Number(card.getAttribute('data-dish-id'));
            const isSelected = selectedIds.has(cardId);
            card.classList.toggle('selected', isSelected);

            const btn = card.querySelector('button');
            if (btn) {
                btn.textContent = isSelected ? 'Выбрано' : 'Добавить';
            }
        });
    }

    function updateStickyBar() {
        const selectedList = getSelectedDishObjects();

        if (!stickyBar) return;

        if (selectedList.length === 0) {
            stickyBar.style.display = 'none';
            return;
        }

        stickyBar.style.display = 'flex';
        const total = calculateTotalPrice(selectedList);
        stickyPriceEl.textContent = `${total}₽`;

        const byCategory = mapDishesByCategory(selectedList);
        const comboError = validateLunchCombo(byCategory);
        const isComboValid = comboError === null;

        if (checkoutLink) {
            checkoutLink.classList.toggle('disabled', !isComboValid);
            checkoutLink.setAttribute('aria-disabled', String(!isComboValid));
        }

        if (stickyHintEl) {
            stickyHintEl.textContent = isComboValid ? 'Комбо собрано' : comboError;
        }
    }

    function selectDishByCard(cardElement) {
        const dishId = Number(cardElement.getAttribute('data-dish-id'));
        const dishObj = dishes.find(item => Number(item.id) === dishId);
        if (!dishObj) return;

        const currentSelected = getSelectedDishObjects().filter(
            item => item.category !== dishObj.category
        );
        currentSelected.push(dishObj);

        saveDishIds(currentSelected.map(item => item.id));
        syncCardsWithStorage();
        updateStickyBar();
    }

    if (mainElement) {
        mainElement.addEventListener('click', (event) => {
            const card = event.target.closest('.dish-card');
            if (card) {
                selectDishByCard(card);
            }
        });
    }

    if (checkoutLink) {
        checkoutLink.addEventListener('click', (event) => {
            if (checkoutLink.classList.contains('disabled')) {
                event.preventDefault();
                const byCategory = mapDishesByCategory(getSelectedDishObjects());
                const err = validateLunchCombo(byCategory);
                if (err) showNotification(err);
            }
        });
    }

    document.addEventListener('dishes:loaded', () => {
        syncCardsWithStorage();
        updateStickyBar();
    });
});