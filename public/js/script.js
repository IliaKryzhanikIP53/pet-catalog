const { createApp, h, reactive, ref, computed, onMounted, onBeforeUnmount, watch } = Vue;

const PETS_API_URL = '/api/pets';
const RANDOM_PET_API_URL = '/api/pets/random';
const LS_PETS_KEY = 'pets_catalog_v1';
const LS_MIGRATED_KEY = 'pets_migrated_to_idb_v1';
const LS_FAVORITES_KEY = 'pets_favorites_v1';

const DB_NAME = 'PetCatalogDB';
const DB_VERSION = 1;
const STORE_NAME = 'pets';

const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|gif|webp|avif|svg)(\?.*)?$/i;
const ALLOWED_SPECIES = ['Кіт', 'Собака', 'Риба'];
const ALLOWED_SIZES = ['Малий', 'Середній', 'Великий'];

const LEGACY_PHOTO_MAP = {
    'assets/img/big%20cat.jpg': 'assets/img/big-cat.jpg',
    'assets/img/big cat.jpg': 'assets/img/big-cat.jpg',
    'assets/img/gold%20ret.jpg': 'assets/img/gold-ret.jpg',
    'assets/img/gold ret.jpg': 'assets/img/gold-ret.jpg'
};

const DEFAULT_ANIMALS = [
    {
        id: 1,
        name: 'Британська короткошерста',
        species: 'Кіт',
        ageYears: 3,
        anchorId: 'cats',
        badgeText: 'Середній',
        badgeClass: 'card__badge--medium',
        photoUrl: 'assets/img/images.jpg',
        notes: 'Спокійна та лагідна порода котів із густою шерстю для затишного дому.'
    },
    {
        id: 2,
        name: 'Мейн-кун',
        species: 'Кіт',
        ageYears: 1,
        badgeText: 'Великий',
        badgeClass: 'card__badge--large',
        photoUrl: 'assets/img/big-cat.jpg',
        notes: 'Велика, пухнаста та товариська порода домашніх котів із грайливим характером.'
    },
    {
        id: 3,
        name: 'Золотистий ретривер',
        species: 'Собака',
        ageYears: 5,
        anchorId: 'dogs',
        badgeText: 'Великий',
        badgeClass: 'card__badge--large',
        photoUrl: 'assets/img/gold-ret.jpg',
        notes: 'Активний, відданий та розумний сімейний собака, що обожнює прогулянки.'
    },
    {
        id: 4,
        name: 'Французький бульдог',
        species: 'Собака',
        ageYears: 0.5,
        badgeText: 'Середній',
        badgeClass: 'card__badge--medium',
        photoUrl: 'assets/img/french.jpg',
        notes: 'Компактний собака з веселим характером, що ідеально підходить для квартири.'
    },
    {
        id: 5,
        name: 'Золота рибка',
        species: 'Риба',
        ageYears: 2,
        anchorId: 'fishes',
        badgeText: 'Малий',
        badgeClass: 'card__badge--small',
        photoUrl: 'assets/img/Goldfish.jpg',
        notes: 'Класична холодноводна рибка, яка потребує просторого акваріума та фільтрації.'
    },
    {
        id: 6,
        name: 'Рибка-півник',
        species: 'Риба',
        ageYears: 0.25,
        badgeText: 'Малий',
        badgeClass: 'card__badge--small',
        photoUrl: 'assets/img/cock.jpg',
        notes: 'Яскрава тропічна бійцівська рибка з великими плавниками та легким доглядом.'
    }
];

const appState = reactive({
    animals: [],
    favoriteIds: new Set(),
    selectedSize: 'all',
    isIdbAvailable: true,
    storageError: '',
    apiStatus: '',
    isApiError: false,
    isLoading: false,
    isManualAquariumPause: false
});

let currentVueApp = null;

function getDefaultImageBySpecies(species) {
    if (species === 'Кіт') return 'assets/img/images.jpg';
    if (species === 'Собака') return 'assets/img/gold-ret.jpg';
    return 'assets/img/Goldfish.jpg';
}

function getBadgeClassBySize(size) {
    if (size === 'Малий') return 'card__badge--small';
    if (size === 'Великий') return 'card__badge--large';
    return 'card__badge--medium';
}

function migrateLegacyPhotoUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    if (Object.prototype.hasOwnProperty.call(LEGACY_PHOTO_MAP, trimmed)) {
        return LEGACY_PHOTO_MAP[trimmed];
    }
    return trimmed;
}

function isValidImageUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return false;
    const trimmed = migrateLegacyPhotoUrl(rawUrl);
    if (!trimmed) return false;

    if (trimmed.startsWith('assets/img/') && !trimmed.includes('..') && !/\s/.test(trimmed)) {
        return IMAGE_EXT_REGEX.test(trimmed);
    }

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            return false;
        }
        return IMAGE_EXT_REGEX.test(parsed.pathname + parsed.search);
    } catch {
        return false;
    }
}

function sanitizePhotoUrl(rawUrl, species) {
    const migrated = migrateLegacyPhotoUrl(rawUrl);
    return isValidImageUrl(migrated) ? migrated : getDefaultImageBySpecies(species);
}

function sanitizePetRecord(pet) {
    const species = ALLOWED_SPECIES.includes(pet?.species) ? pet.species : 'Кіт';
    const badgeText = ALLOWED_SIZES.includes(pet?.badgeText) ? pet.badgeText : 'Середній';
    return {
        ...pet,
        species,
        badgeText,
        badgeClass: getBadgeClassBySize(badgeText),
        photoUrl: sanitizePhotoUrl(pet?.photoUrl, species)
    };
}

function validatePetFormData(data) {
    const errors = [];
    if (!data.name || data.name.trim().length === 0 || data.name.trim().length > 100) {
        errors.push('Назва породи обов’язкова (1–100 символів).');
    }
    if (!ALLOWED_SPECIES.includes(data.species)) {
        errors.push('Оберіть коректний вид (Кіт, Собака або Риба).');
    }
    if (!ALLOWED_SIZES.includes(data.size)) {
        errors.push('Оберіть коректний розмір (Малий, Середній або Великий).');
    }
    const age = Number(data.ageYears);
    if (!Number.isFinite(age) || age < 0 || age > 50) {
        errors.push('Вік має бути числом від 0 до 50.');
    }
    if (!data.notes || data.notes.trim().length === 0 || data.notes.trim().length > 500) {
        errors.push('Нотатки обов’язкові (1–500 символів).');
    }
    const rawPhoto = (data.photoUrl || '').trim();
    if (rawPhoto !== '' && !isValidImageUrl(rawPhoto)) {
        errors.push('URL фото має вести на файл зображення (http/https або assets/img/*).');
    }
    return errors;
}

function saveFavoritesToLocalStorage() {
    try {
        localStorage.setItem(LS_FAVORITES_KEY, JSON.stringify([...appState.favoriteIds]));
    } catch (error) {
        console.error('Помилка збереження обраного:', error);
    }
}

function loadFavoritesFromLocalStorage() {
    try {
        const raw = localStorage.getItem(LS_FAVORITES_KEY);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return new Set();
        return new Set(parsed.map(id => String(id)));
    } catch (error) {
        console.error('Помилка читання обраного:', error);
        return new Set();
    }
}

function toggleFavorite(petId) {
    const key = String(petId);
    if (appState.favoriteIds.has(key)) {
        appState.favoriteIds.delete(key);
    } else {
        appState.favoriteIds.add(key);
    }
    saveFavoritesToLocalStorage();
}

function isPetFavorite(petId) {
    return appState.favoriteIds.has(String(petId));
}

function saveToLocalStorage(items) {
    try {
        const sanitized = items.map(sanitizePetRecord);
        localStorage.setItem(LS_PETS_KEY, JSON.stringify(sanitized));
    } catch (error) {
        console.error('Помилка запису в localStorage:', error);
    }
}

function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(LS_PETS_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return null;
        const migrated = parsed.map(sanitizePetRecord);
        if (JSON.stringify(parsed) !== JSON.stringify(migrated)) {
            saveToLocalStorage(migrated);
        }
        return migrated;
    } catch (error) {
        console.error('Помилка читання localStorage:', error);
        return null;
    }
}

function openDB() {
    return new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) {
            reject(new Error('Браузер не підтримує IndexedDB.'));
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };

        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = (event) => reject(event.target.error || new Error('Не вдалося відкрити IndexedDB.'));
        request.onblocked = () => reject(new Error('Доступ до IndexedDB заблоковано іншою вкладкою.'));
    });
}

async function addItem(item) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.put(sanitizePetRecord(item));

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        tx.oncomplete = () => db.close();
    });
}

async function updateItem(item) {
    return addItem(item);
}

async function getAllItemsRaw() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
        tx.oncomplete = () => db.close();
    });
}

async function getAllItems() {
    const rawItems = await getAllItemsRaw();
    const migratedItems = [];

    for (const item of rawItems) {
        const clean = sanitizePetRecord(item);
        if (clean.photoUrl !== item.photoUrl || clean.badgeClass !== item.badgeClass) {
            await updateItem(clean);
        }
        migratedItems.push(clean);
    }

    return migratedItems;
}

async function deleteItem(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.delete(id);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
        tx.oncomplete = () => db.close();
    });
}

async function fetchInitialPetsFromServer() {
    try {
        const response = await fetch(PETS_API_URL);
        if (!response.ok) {
            throw new Error(`Помилка HTTP: статус ${response.status}`);
        }
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
            return data.map(sanitizePetRecord);
        }
    } catch (error) {
        console.warn('Локальний API /api/pets недоступний, використано резервні дані:', error);
    }
    return DEFAULT_ANIMALS.map(sanitizePetRecord);
}

async function initStorage() {
    appState.favoriteIds = loadFavoritesFromLocalStorage();

    let lsItems = loadFromLocalStorage();
    if (!lsItems) {
        lsItems = await fetchInitialPetsFromServer();
        saveToLocalStorage(lsItems);
    }

    try {
        let dbItems = await getAllItems();
        const alreadyMigrated = localStorage.getItem(LS_MIGRATED_KEY) === 'true';

        if (dbItems.length === 0 && !alreadyMigrated && lsItems.length > 0) {
            for (const item of lsItems) {
                await addItem({ ...item });
            }
            localStorage.setItem(LS_MIGRATED_KEY, 'true');
            dbItems = await getAllItems();
        }

        appState.animals = dbItems;
        saveToLocalStorage(appState.animals);
    } catch (error) {
        console.error('Помилка ініціалізації IndexedDB:', error);
        appState.isIdbAvailable = false;
        appState.storageError = 'IndexedDB недоступна. Дані зберігаються у localStorage.';
        appState.animals = lsItems;
    }
}

async function handleAddPet(newPetData) {
    const validationErrors = validatePetFormData(newPetData);
    if (validationErrors.length > 0) {
        appState.storageError = validationErrors.join(' ');
        return false;
    }

    appState.storageError = '';

    const payload = {
        name: newPetData.name.trim(),
        species: newPetData.species,
        size: newPetData.size,
        ageYears: Number(newPetData.ageYears),
        photoUrl: newPetData.photoUrl.trim(),
        notes: newPetData.notes.trim()
    };

    let createdPet = null;

    try {
        const response = await fetch(PETS_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (response.status === 400) {
            const errJson = await response.json().catch(() => ({}));
            const details = Array.isArray(errJson.details) ? errJson.details.join(' ') : errJson.error;
            appState.storageError = details || 'Сервер відхилив некоректні дані (400).';
            return false;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        createdPet = sanitizePetRecord(await response.json());
        appState.apiStatus = 'Запис збережено на сервері (pets.json) та локально.';
        appState.isApiError = false;
    } catch (error) {
        console.warn('POST /api/pets недоступний — перехід у резервний локальний режим:', error);
        createdPet = sanitizePetRecord({
            id: Date.now(),
            name: payload.name,
            species: payload.species,
            ageYears: payload.ageYears,
            badgeText: payload.size,
            badgeClass: getBadgeClassBySize(payload.size),
            photoUrl: sanitizePhotoUrl(payload.photoUrl, payload.species),
            notes: payload.notes
        });
        appState.storageError = 'Сервер недоступний — запис збережено локально (резервний режим).';
    }

    try {
        if (appState.isIdbAvailable) {
            await addItem(createdPet);
            appState.animals = await getAllItems();
        } else {
            appState.animals = [...appState.animals, createdPet];
        }
        saveToLocalStorage(appState.animals);
        appState.selectedSize = 'all';
        return true;
    } catch (error) {
        console.error('Помилка локального збереження:', error);
        appState.storageError = 'Не вдалося зберегти запис у локальну базу даних.';
        return false;
    }
}

async function handleDeletePet(petId, redirectToHome = false) {
    appState.storageError = '';

    try {
        const response = await fetch(`${PETS_API_URL}/${encodeURIComponent(petId)}`, {
            method: 'DELETE'
        });

        if (!response.ok && response.status !== 404) {
            throw new Error(`HTTP ${response.status}`);
        }

        if (response.ok) {
            appState.apiStatus = 'Запис видалено на сервері (pets.json) та локально.';
            appState.isApiError = false;
        }
    } catch (error) {
        console.warn('DELETE /api/pets/:id недоступний — резервний локальний режим:', error);
        appState.storageError = 'Сервер недоступний — запис видалено локально (резервний режим).';
    }

    try {
        if (appState.isIdbAvailable) {
            await deleteItem(petId);
            appState.animals = await getAllItems();
        } else {
            appState.animals = appState.animals.filter(pet => String(pet.id) !== String(petId));
        }

        appState.favoriteIds.delete(String(petId));
        saveFavoritesToLocalStorage();
        saveToLocalStorage(appState.animals);
    } catch (error) {
        console.error('Помилка видалення запису:', error);
        appState.storageError = 'Не вдалося видалити запис із локальної бази даних.';
    }

    if (redirectToHome) {
        navigate('/');
    }
}

async function loadRandomPetFromApi() {
    appState.isLoading = true;
    appState.isApiError = false;
    appState.apiStatus = 'Завантаження випадкової тварини з локального сервера...';

    try {
        const response = await fetch(RANDOM_PET_API_URL);
        if (!response.ok) {
            throw new Error(`Помилка HTTP: статус ${response.status}`);
        }

        const randomPet = await response.json();
        const apiPetCard = sanitizePetRecord({
            id: 'api-random-pet',
            name: randomPet.name,
            species: randomPet.species,
            ageYears: randomPet.ageYears ?? 1,
            badgeText: randomPet.badgeText || 'Середній',
            badgeClass: randomPet.badgeClass || getBadgeClassBySize(randomPet.badgeText),
            photoUrl: sanitizePhotoUrl(randomPet.photoUrl, randomPet.species),
            notes: `${randomPet.notes} (Отримано з локального API /api/pets/random).`
        });

        if (appState.isIdbAvailable) {
            await updateItem(apiPetCard);
            appState.animals = await getAllItems();
        } else {
            const idx = appState.animals.findIndex(item => item.id === 'api-random-pet');
            if (idx !== -1) {
                appState.animals.splice(idx, 1, apiPetCard);
            } else {
                appState.animals.push(apiPetCard);
            }
        }

        saveToLocalStorage(appState.animals);
        appState.apiStatus = '';
    } catch (error) {
        console.error('Помилка запиту до /api/pets/random:', error);
        appState.isApiError = true;
        appState.apiStatus = 'Не вдалося отримати дані з локального сервера. Перевірте, чи запущено node server.js.';
    } finally {
        appState.isLoading = false;
    }
}

const PetCard = {
    name: 'PetCard',
    props: {
        pet: { type: Object, required: true },
        isFavorite: { type: Boolean, default: false }
    },
    emits: ['toggle-favorite', 'delete-pet'],
    setup(props, { emit }) {
        return () => {
            const pet = props.pet;
            const ageCategoryClass = Number(pet.ageYears) < 2 ? 'young' : 'adult';
            const safePhotoUrl = sanitizePhotoUrl(pet.photoUrl, pet.species);

            return h('article', {
                class: ['card', ageCategoryClass, props.isFavorite ? 'card--favorite' : ''],
                'data-species': pet.species
            }, [
                h('div', {
                    class: ['card__badge', pet.badgeClass || 'card__badge--medium']
                }, pet.badgeText || 'Середній'),
                h('div', { class: 'card__image-box' }, [
                    h('img', {
                        class: 'card__image',
                        src: safePhotoUrl,
                        alt: pet.name,
                        onError: (event) => {
                            event.target.src = getDefaultImageBySpecies(pet.species);
                        }
                    })
                ]),
                h('h3', { class: 'card__title' }, pet.name),
                h('p', { class: 'card__species' }, pet.species),
                h('p', { class: 'card__age' }, `Вік: ${pet.ageYears ?? 1} р.`),
                h('p', { class: 'card__description' }, pet.notes),
                h('div', { class: 'card__actions' }, [
                    h('a', {
                        href: `#/pets/${encodeURIComponent(pet.id)}`,
                        class: 'card__details-link',
                        'data-link': ''
                    }, 'Детальніше'),
                    h('button', {
                        type: 'button',
                        class: ['card__favorite', props.isFavorite ? 'card__favorite--active' : ''],
                        onClick: () => emit('toggle-favorite', pet.id)
                    }, props.isFavorite ? '★ Обране' : '☆ В обране'),
                    h('button', {
                        type: 'button',
                        class: 'card__delete-btn',
                        onClick: () => emit('delete-pet', pet.id)
                    }, 'Видалити')
                ])
            ]);
        };
    }
};

const AquariumCanvas = {
    name: 'AquariumCanvas',
    props: {
        animals: { type: Array, required: true }
    },
    setup(props) {
        const canvasRef = ref(null);
        const isAnimating = ref(!appState.isManualAquariumPause);
        const statusText = ref(appState.isManualAquariumPause ? 'Пауза (користувач)' : 'Анімація активна');

        let animationFrameId = null;
        let observer = null;
        let fishList = [];
        let bubbles = [];
        let foodPellet = null;

        function getFishColorBySpecies(species) {
            if (species === 'Риба') return '#ff8c00';
            if (species === 'Кіт') return '#e07a5f';
            if (species === 'Собака') return '#2a9d8f';
            return '#3a86ff';
        }

        function syncFish(canvas) {
            const width = canvas ? canvas.width : 760;
            const height = canvas ? canvas.height : 190;
            const existingById = new Map(fishList.map(fish => [fish.id, fish]));

            fishList = props.animals.map((pet, index) => {
                const existing = existingById.get(pet.id);
                if (existing) {
                    return { ...existing, name: pet.name, color: getFishColorBySpecies(pet.species) };
                }

                const laneStep = (height - 65) / Math.max(props.animals.length, 1);
                const baseY = 38 + ((index * laneStep) % (height - 70));

                return {
                    id: pet.id,
                    name: pet.name,
                    color: getFishColorBySpecies(pet.species),
                    x: 50 + Math.random() * (width - 100),
                    baseY,
                    y: baseY,
                    amplitude: 8 + Math.random() * 10,
                    frequency: 0.018 + Math.random() * 0.012,
                    phase: Math.random() * Math.PI * 2,
                    speed: 0.9 + Math.random() * 0.9,
                    direction: Math.random() > 0.5 ? 1 : -1,
                    size: pet.badgeText === 'Великий' ? 18 : pet.badgeText === 'Малий' ? 12 : 15,
                    tailPhase: Math.random() * Math.PI * 2
                };
            });
        }

        function drawFish(ctx, fish) {
            ctx.save();
            ctx.translate(fish.x, fish.y);

            ctx.fillStyle = '#1b4332';
            ctx.font = '600 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(fish.name, 0, -fish.size * 0.7 - 6);

            ctx.scale(fish.direction, 1);
            const tailSwing = Math.sin(fish.tailPhase) * 3.5;

            ctx.fillStyle = fish.color;
            ctx.beginPath();
            ctx.moveTo(-fish.size + 2, 0);
            ctx.lineTo(-fish.size - 10, -7 + tailSwing);
            ctx.lineTo(-fish.size - 10, 7 + tailSwing);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.ellipse(0, 0, fish.size, fish.size * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(fish.size * 0.48, -fish.size * 0.14, 2.7, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#1d1d1d';
            ctx.beginPath();
            ctx.arc(fish.size * 0.53, -fish.size * 0.14, 1.3, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }

        function renderFrame() {
            const canvas = canvasRef.value;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const { width, height } = canvas;

            ctx.clearRect(0, 0, width, height);

            ctx.fillStyle = '#e9d8a6';
            ctx.fillRect(0, height - 18, width, 18);

            ctx.strokeStyle = '#2d6a4f';
            ctx.lineWidth = 3;
            for (let gx = 45; gx < width; gx += 110) {
                ctx.beginPath();
                ctx.moveTo(gx, height - 18);
                ctx.quadraticCurveTo(gx - 8, height - 42, gx + 4, height - 62);
                ctx.stroke();
            }

            ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
            for (const bubble of bubbles) {
                bubble.y -= bubble.speedY;
                if (bubble.y < 8) {
                    bubble.y = height - 20;
                    bubble.x = Math.random() * width;
                }
                ctx.beginPath();
                ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
                ctx.fill();
            }

            if (foodPellet) {
                foodPellet.y = Math.min(foodPellet.y + 0.35, height - 22);
                foodPellet.ttl -= 1;

                ctx.fillStyle = '#bc4749';
                ctx.beginPath();
                ctx.arc(foodPellet.x, foodPellet.y, 4.5, 0, Math.PI * 2);
                ctx.fill();

                if (foodPellet.ttl <= 0) {
                    foodPellet = null;
                }
            }

            for (const fish of fishList) {
                if (foodPellet) {
                    const dx = foodPellet.x - fish.x;
                    if (Math.abs(dx) > 6) {
                        fish.direction = dx > 0 ? 1 : -1;
                    }
                    fish.x += fish.speed * 1.45 * fish.direction;
                    fish.baseY += (foodPellet.y - fish.baseY) * 0.025;
                } else {
                    fish.x += fish.speed * fish.direction;
                }

                if (fish.x > width - 35) {
                    fish.x = width - 35;
                    fish.direction = -1;
                } else if (fish.x < 35) {
                    fish.x = 35;
                    fish.direction = 1;
                }

                fish.y = fish.baseY + Math.sin(fish.x * fish.frequency + fish.phase) * fish.amplitude;
                fish.tailPhase += 0.22;

                drawFish(ctx, fish);
            }
        }

        function stopLoop(nextStatus = 'На паузі') {
            if (animationFrameId !== null) {
                cancelAnimationFrame(animationFrameId);
                animationFrameId = null;
            }
            isAnimating.value = false;
            statusText.value = nextStatus;
        }

        function startLoop() {
            if (animationFrameId !== null) return;
            isAnimating.value = true;
            statusText.value = 'Анімація активна';

            const step = () => {
                if (!isAnimating.value || !canvasRef.value) {
                    animationFrameId = null;
                    return;
                }
                renderFrame();
                animationFrameId = requestAnimationFrame(step);
            };
            animationFrameId = requestAnimationFrame(step);
        }

        function handleToggle() {
            if (isAnimating.value) {
                appState.isManualAquariumPause = true;
                stopLoop('Пауза (користувач)');
            } else {
                appState.isManualAquariumPause = false;
                startLoop();
            }
        }

        function handleCanvasClick(event) {
            const canvas = canvasRef.value;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            const scaleY = canvas.height / rect.height;

            foodPellet = {
                x: (event.clientX - rect.left) * scaleX,
                y: (event.clientY - rect.top) * scaleY,
                ttl: 260
            };

            if (!isAnimating.value) {
                renderFrame();
            }
        }

        watch(() => props.animals, () => {
            if (canvasRef.value) {
                syncFish(canvasRef.value);
                if (!isAnimating.value) {
                    renderFrame();
                }
            }
        }, { deep: true });

        onMounted(() => {
            const canvas = canvasRef.value;
            if (!canvas) return;

            bubbles = Array.from({ length: 14 }, () => ({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                radius: 2 + Math.random() * 3.5,
                speedY: 0.4 + Math.random() * 0.7
            }));

            syncFish(canvas);

            if ('IntersectionObserver' in window) {
                observer = new IntersectionObserver((entries) => {
                    if (!entries[0].isIntersecting) {
                        stopLoop('Пауза (поза екраном)');
                    } else if (!appState.isManualAquariumPause) {
                        startLoop();
                    }
                }, { threshold: 0.1 });
                observer.observe(canvas);
            }

            if (!appState.isManualAquariumPause) {
                startLoop();
            } else {
                renderFrame();
            }
        });

        onBeforeUnmount(() => {
            if (animationFrameId !== null) {
                cancelAnimationFrame(animationFrameId);
                animationFrameId = null;
            }
            if (observer) {
                observer.disconnect();
                observer = null;
            }
            isAnimating.value = false;
        });

        return () => h('section', { class: 'aquarium-section' }, [
            h('div', { class: 'aquarium-section__header' }, [
                h('div', null, [
                    h('h2', { class: 'aquarium-section__title' }, 'Акваріум каталогу (Canvas)'),
                    h('p', { class: 'aquarium-section__info' }, [
                        'Рибок в акваріумі: ',
                        h('strong', null, String(props.animals.length))
                    ])
                ]),
                h('div', { class: 'aquarium-section__controls' }, [
                    h('span', { class: 'aquarium-section__status', id: 'aquarium-status' }, statusText.value),
                    h('button', {
                        type: 'button',
                        id: 'toggle-aquarium-btn',
                        class: 'filters__button',
                        onClick: handleToggle
                    }, isAnimating.value ? 'Пауза' : 'Старт')
                ])
            ]),
            h('canvas', {
                ref: canvasRef,
                id: 'aquarium-canvas',
                class: 'aquarium-canvas',
                width: 760,
                height: 190,
                onClick: handleCanvasClick
            }),
            h('p', { class: 'aquarium-section__hint' }, 'Клікніть по акваріуму, щоб кинути корм рибкам.')
        ]);
    }
};

const CatalogView = {
    name: 'CatalogView',
    setup() {
        const form = reactive({
            name: '',
            species: '',
            size: '',
            ageYears: '',
            photoUrl: '',
            notes: ''
        });

        const filteredAnimals = computed(() =>
            appState.animals.filter(
                pet => appState.selectedSize === 'all' || pet.badgeText === appState.selectedSize
            )
        );

        async function onSubmit(event) {
            event.preventDefault();
            const ok = await handleAddPet({ ...form });
            if (ok) {
                form.name = '';
                form.species = '';
                form.size = '';
                form.ageYears = '';
                form.photoUrl = '';
                form.notes = '';
            }
        }

        return () => {
            const children = [];

            if (appState.storageError) {
                children.push(h('div', { class: 'storage-banner' }, appState.storageError));
            }

            children.push(h(AquariumCanvas, { animals: appState.animals }));

            children.push(
                h('section', { class: 'filters' }, [
                    h('h2', { class: 'filters__title' }, 'Додати тварину'),
                    h('form', { class: 'filters__form', id: 'add-pet-form', onSubmit }, [
                        h('div', { class: 'filters__group' }, [
                            h('label', { for: 'pet-name', class: 'filters__label' }, 'Назва / порода:'),
                            h('input', {
                                type: 'text',
                                id: 'pet-name',
                                class: 'filters__input',
                                placeholder: 'Наприклад, Сіамський кіт',
                                required: true,
                                value: form.name,
                                onInput: (e) => { form.name = e.target.value; }
                            })
                        ]),
                        h('div', { class: 'filters__group' }, [
                            h('label', { for: 'pet-species', class: 'filters__label' }, 'Вид:'),
                            h('select', {
                                id: 'pet-species',
                                class: 'filters__select',
                                required: true,
                                value: form.species,
                                onChange: (e) => { form.species = e.target.value; }
                            }, [
                                h('option', { value: '', disabled: true }, 'Оберіть вид'),
                                ...ALLOWED_SPECIES.map(sp => h('option', { value: sp }, sp))
                            ])
                        ]),
                        h('div', { class: 'filters__group' }, [
                            h('label', { for: 'pet-size', class: 'filters__label' }, 'Розмір:'),
                            h('select', {
                                id: 'pet-size',
                                class: 'filters__select',
                                required: true,
                                value: form.size,
                                onChange: (e) => { form.size = e.target.value; }
                            }, [
                                h('option', { value: '', disabled: true }, 'Оберіть розмір'),
                                ...ALLOWED_SIZES.map(sz => h('option', { value: sz }, sz))
                            ])
                        ]),
                        h('div', { class: 'filters__group' }, [
                            h('label', { for: 'pet-age', class: 'filters__label' }, 'Вік (років):'),
                            h('input', {
                                type: 'number',
                                id: 'pet-age',
                                class: 'filters__input',
                                min: '0',
                                max: '50',
                                step: 'any',
                                placeholder: '0.5',
                                required: true,
                                value: form.ageYears,
                                onInput: (e) => { form.ageYears = e.target.value; }
                            })
                        ]),
                        h('div', { class: 'filters__group' }, [
                            h('label', { for: 'pet-photo', class: 'filters__label' }, 'URL фото:'),
                            h('input', {
                                type: 'url',
                                id: 'pet-photo',
                                class: 'filters__input',
                                placeholder: 'https://example.com/pet.jpg',
                                value: form.photoUrl,
                                onInput: (e) => { form.photoUrl = e.target.value; }
                            })
                        ]),
                        h('div', { class: 'filters__group' }, [
                            h('label', { for: 'pet-notes', class: 'filters__label' }, 'Нотатки / опис:'),
                            h('input', {
                                type: 'text',
                                id: 'pet-notes',
                                class: 'filters__input',
                                placeholder: 'Короткий опис тварини...',
                                required: true,
                                value: form.notes,
                                onInput: (e) => { form.notes = e.target.value; }
                            })
                        ]),
                        h('button', { type: 'submit', class: 'filters__button' }, 'Додати до каталогу')
                    ])
                ])
            );

            children.push(
                h('section', { class: 'animals-section' }, [
                    h('h2', { class: 'animals-section__title' }, 'Усі тварини'),
                    h('p', { id: 'pets-count' },
                        `Кількість тварин у каталозі: ${filteredAnimals.value.length} (обраних: ${appState.favoriteIds.size})`
                    ),
                    h('div', { class: 'api-controls' }, [
                        h('select', {
                            id: 'size-filter',
                            class: 'filters__select',
                            'aria-label': 'Фільтр за розміром',
                            value: appState.selectedSize,
                            onChange: (e) => { appState.selectedSize = e.target.value; }
                        }, [
                            h('option', { value: 'all' }, 'Розмір: будь-який'),
                            ...ALLOWED_SIZES.map(sz => h('option', { value: sz }, sz))
                        ]),
                        h('button', {
                            type: 'button',
                            id: 'refresh-random-pet-btn',
                            class: 'filters__button',
                            disabled: appState.isLoading,
                            onClick: loadRandomPetFromApi
                        }, 'Завантажити випадкову тварину з API'),
                        h('p', {
                            class: ['api-status', appState.isApiError ? 'api-status--error' : '']
                        }, appState.apiStatus)
                    ]),
                    h('div', { class: 'cards-grid', id: 'pets-list' },
                        filteredAnimals.value.length === 0
                            ? [h('p', null, 'Записів за обраними критеріями не знайдено.')]
                            : filteredAnimals.value.map(animal =>
                                h(PetCard, {
                                    key: animal.id,
                                    pet: animal,
                                    isFavorite: isPetFavorite(animal.id),
                                    onToggleFavorite: toggleFavorite,
                                    onDeletePet: (id) => handleDeletePet(id, false)
                                })
                            )
                    )
                ])
            );

            return h('div', { class: 'catalog-view' }, children);
        };
    }
};

const NotFoundView = {
    name: 'NotFoundView',
    props: {
        invalidPath: { type: String, required: true }
    },
    setup(props) {
        return () => h('section', { class: 'not-found-box' }, [
            h('p', { class: 'not-found-box__code' }, '404'),
            h('h2', null, 'Сторінку не знайдено'),
            h('p', null, [
                'Маршрут ',
                h('code', null, props.invalidPath),
                ' не існує у цьому застосунку.'
            ]),
            h('a', {
                href: '#/',
                class: 'spa-back-link',
                'data-link': ''
            }, 'Повернутися на головну')
        ]);
    }
};

const PetDetailsView = {
    name: 'PetDetailsView',
    props: {
        petId: { type: String, required: true }
    },
    setup(props) {
        const pet = computed(() =>
            appState.animals.find(item => String(item.id) === String(props.petId))
        );

        return () => {
            if (!pet.value) {
                return h(NotFoundView, { invalidPath: `/pets/${props.petId}` });
            }

            const currentPet = pet.value;
            const isFav = isPetFavorite(currentPet.id);
            const safePhotoUrl = sanitizePhotoUrl(currentPet.photoUrl, currentPet.species);

            return h('section', { class: 'pet-details' }, [
                h('div', { class: 'view-header' }, [
                    h('h2', { class: 'view-header__title' }, `Картка тварини #${currentPet.id}`),
                    h('a', {
                        href: '#/',
                        class: 'spa-back-link',
                        'data-link': ''
                    }, '← До загального списку')
                ]),
                h('div', { class: 'pet-details__card' }, [
                    h('img', {
                        class: 'pet-details__image',
                        src: safePhotoUrl,
                        alt: currentPet.name,
                        onError: (event) => {
                            event.target.src = getDefaultImageBySpecies(currentPet.species);
                        }
                    }),
                    h('div', null, [
                        h('span', {
                            class: ['card__badge', currentPet.badgeClass || 'card__badge--medium']
                        }, currentPet.badgeText || 'Середній'),
                        h('h3', { class: 'pet-details__title' }, currentPet.name),
                        h('p', { class: 'pet-details__meta' }, [
                            h('strong', null, 'Вид: '),
                            h('a', {
                                href: `#/species/${encodeURIComponent(currentPet.species)}`,
                                'data-link': ''
                            }, currentPet.species)
                        ]),
                        h('p', { class: 'pet-details__meta' }, [
                            h('strong', null, 'Вік: '),
                            `${currentPet.ageYears ?? 1} р.`
                        ]),
                        h('div', { class: 'pet-details__notes' }, [
                            h('strong', null, 'Нотатки щодо догляду:'),
                            h('p', { innerHTML: currentPet.notes })
                        ]),
                        h('div', { class: 'card__actions card__actions--start' }, [
                            h('button', {
                                type: 'button',
                                class: ['card__favorite', isFav ? 'card__favorite--active' : ''],
                                onClick: () => toggleFavorite(currentPet.id)
                            }, isFav ? '★ У списку обраного' : '☆ Додати в обране'),
                            h('button', {
                                type: 'button',
                                class: 'card__delete-btn',
                                onClick: () => handleDeletePet(currentPet.id, true)
                            }, 'Видалити запис')
                        ])
                    ])
                ])
            ]);
        };
    }
};

const SpeciesView = {
    name: 'SpeciesView',
    props: {
        species: { type: String, required: true }
    },
    setup(props) {
        const matchedPets = computed(() =>
            appState.animals.filter(
                pet => pet.species.toLowerCase() === props.species.toLowerCase()
            )
        );

        return () => h('div', { class: 'species-view' }, [
            h('div', { class: 'view-header' }, [
                h('div', null, [
                    h('h2', { class: 'view-header__title' }, `Фільтр за видом: ${props.species}`),
                    h('p', { class: 'aquarium-section__info' }, [
                        'Знайдено записів: ',
                        h('strong', null, String(matchedPets.value.length))
                    ])
                ]),
                h('a', {
                    href: '#/',
                    class: 'spa-back-link',
                    'data-link': ''
                }, '← Усі тварини')
            ]),
            h('section', { class: 'animals-section' }, [
                h('div', { class: 'cards-grid', id: 'species-pets-list' },
                    matchedPets.value.length === 0
                        ? [h('p', null, 'Записів за обраним видом не знайдено.')]
                        : matchedPets.value.map(animal =>
                            h(PetCard, {
                                key: animal.id,
                                pet: animal,
                                isFavorite: isPetFavorite(animal.id),
                                onToggleFavorite: toggleFavorite,
                                onDeletePet: (id) => handleDeletePet(id, false)
                            })
                        )
                )
            ])
        ]);
    }
};

const routes = [
    { pattern: '/', component: CatalogView, mapProps: () => ({}) },
    { pattern: '/pets/:id', component: PetDetailsView, mapProps: (params) => ({ petId: params.id }) },
    { pattern: '/species/:species', component: SpeciesView, mapProps: (params) => ({ species: params.species }) }
];

function matchRoute(path) {
    const cleanPath = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;

    for (const route of routes) {
        const paramNames = [];
        const regexPattern = route.pattern.replace(/:([a-zA-Z0-9_]+)/g, (_, paramName) => {
            paramNames.push(paramName);
            return '([^/]+)';
        });

        const regex = new RegExp(`^${regexPattern}$`);
        const match = cleanPath.match(regex);

        if (match) {
            const params = {};
            paramNames.forEach((name, index) => {
                params[name] = decodeURIComponent(match[index + 1]);
            });
            return { route, params };
        }
    }

    return null;
}

function getCurrentPath() {
    const hash = window.location.hash;
    if (!hash || hash === '#' || hash === '#/') {
        return '/';
    }
    const rawPath = hash.startsWith('#') ? hash.slice(1) : hash;
    const normalized = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    try {
        return decodeURIComponent(normalized);
    } catch {
        return normalized;
    }
}

function navigate(path) {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    if (getCurrentPath() === normalizedPath) {
        router();
        return;
    }
    window.location.hash = `#${normalizedPath}`;
}

function updateActiveNavLinks(currentPath) {
    const navLinks = document.querySelectorAll('.site-nav__link[data-link]');
    navLinks.forEach((link) => {
        const href = link.getAttribute('href') || '#/';
        const linkPath = href.startsWith('#') ? href.slice(1) : href;
        link.classList.toggle('site-nav__link--active', linkPath === currentPath);
    });
}

function mountRouteView(Component, props = {}) {
    const appContainer = document.getElementById('app');
    if (!appContainer) return;

    if (currentVueApp) {
        currentVueApp.unmount();
        currentVueApp = null;
    }

    currentVueApp = createApp(Component, props);
    currentVueApp.mount(appContainer);
}

function router() {
    const currentPath = getCurrentPath();
    updateActiveNavLinks(currentPath);

    const matched = matchRoute(currentPath);
    if (!matched) {
        mountRouteView(NotFoundView, { invalidPath: currentPath });
        return;
    }

    mountRouteView(matched.route.component, matched.route.mapProps(matched.params));
}

document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-link]');
    if (!link) return;

    event.preventDefault();
    const href = link.getAttribute('href') || '#/';
    const targetPath = href.startsWith('#') ? href.slice(1) : href;
    navigate(targetPath || '/');
});

window.addEventListener('hashchange', router);

document.addEventListener('DOMContentLoaded', async () => {
    await initStorage();
    if (!window.location.hash) {
        window.location.hash = '#/';
    } else {
        router();
    }
});