// Клієнтська частина SPA із локальними ендпоінтами Node.js (/api/pets та /api/pets/random),
// валідацією URL зображень, захистом від XSS та збереженням у IndexedDB/localStorage.

const PETS_API_URL = '/api/pets';
const RANDOM_PET_API_URL = '/api/pets/random';
const LS_PETS_KEY = 'pets_catalog_v1';
const LS_MIGRATED_KEY = 'pets_migrated_to_idb_v1';

const DB_NAME = 'PetCatalogDB';
const DB_VERSION = 1;
const STORE_NAME = 'pets';

const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|gif|webp|avif|svg)(\?.*)?$/i;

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
        photoUrl: 'assets/img/big%20cat.jpg',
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
        photoUrl: 'assets/img/gold%20ret.jpg',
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

const appState = {
    animals: [],
    favoriteIds: new Set(),
    selectedSize: 'all',
    isIdbAvailable: true,
    storageError: '',
    apiStatus: '',
    isApiError: false,
    isLoading: false
};

const aquariumState = {
    animationFrameId: null,
    isAnimating: true,
    isManualPause: false,
    statusText: 'Анімація активна',
    fishList: [],
    bubbles: [],
    foodPellet: null,
    observer: null
};

// --- Безпека: екранування HTML та валідація URL зображень ---

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getDefaultImageBySpecies(species) {
    if (species === 'Кіт') return 'assets/img/images.jpg';
    if (species === 'Собака') return 'assets/img/gold%20ret.jpg';
    return 'assets/img/Goldfish.jpg';
}

function getBadgeClassBySize(size) {
    if (size === 'Малий') return 'card__badge--small';
    if (size === 'Великий') return 'card__badge--large';
    return 'card__badge--medium';
}

// Перевіряє, чи є рядок безпечним URL зображення (локальний шлях assets/img/* або http(s) із розширенням картинки)
function isValidImageUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return false;
    const trimmed = rawUrl.trim();
    if (!trimmed) return false;

    if (trimmed.startsWith('assets/img/') && !trimmed.includes('..')) {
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
    return isValidImageUrl(rawUrl) ? rawUrl.trim() : getDefaultImageBySpecies(species);
}

function sanitizePetRecord(pet) {
    const species = typeof pet?.species === 'string' ? pet.species : 'Кіт';
    return {
        ...pet,
        species,
        photoUrl: sanitizePhotoUrl(pet?.photoUrl, species)
    };
}

// --- Робота з localStorage ---

function saveToLocalStorage(items) {
    try {
        const sanitizedItems = items.map(sanitizePetRecord);
        localStorage.setItem(LS_PETS_KEY, JSON.stringify(sanitizedItems));
    } catch (error) {
        console.error('Помилка запису в localStorage:', error);
    }
}

function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(LS_PETS_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(sanitizePetRecord) : null;
    } catch (error) {
        console.error('Помилка читання або розбору JSON із localStorage:', error);
        return null;
    }
}

// --- Робота з IndexedDB ---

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
        const request = store.add(sanitizePetRecord(item));

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        tx.oncomplete = () => db.close();
    });
}

async function updateItem(item) {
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

async function getAllItems() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => resolve((request.result || []).map(sanitizePetRecord));
        request.onerror = () => reject(request.error);
        tx.oncomplete = () => db.close();
    });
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
        console.warn('Локальний API /api/pets недоступний під час ініціалізації, використано резервний список:', error);
    }
    return DEFAULT_ANIMALS.map(sanitizePetRecord);
}

async function initStorage() {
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
        appState.storageError = 'IndexedDB недоступна у цьому режимі браузера. Дані зберігаються в localStorage.';
        appState.animals = lsItems;
    }
}

// --- Функції рендеру карток ---

function createPetCardElement(animal) {
    const isFav = appState.favoriteIds.has(animal.id);
    const ageCategoryClass = Number(animal.ageYears) < 2 ? 'young' : 'adult';
    const safePhotoUrl = sanitizePhotoUrl(animal.photoUrl, animal.species);

    const article = document.createElement('article');
    article.className = `card ${ageCategoryClass}${isFav ? ' card--favorite' : ''}`;
    article.dataset.species = animal.species;

    const badge = document.createElement('div');
    badge.className = `card__badge ${animal.badgeClass || 'card__badge--medium'}`;
    badge.textContent = animal.badgeText || 'Середній';

    const imageBox = document.createElement('div');
    imageBox.className = 'card__image-box';

    const img = document.createElement('img');
    img.className = 'card__image';
    img.src = safePhotoUrl;
    img.alt = animal.name;
    img.onerror = () => {
        img.src = getDefaultImageBySpecies(animal.species);
    };
    imageBox.append(img);

    const title = document.createElement('h3');
    title.className = 'card__title';
    title.textContent = animal.name;

    const speciesEl = document.createElement('p');
    speciesEl.className = 'card__species';
    speciesEl.textContent = animal.species;

    const ageEl = document.createElement('p');
    ageEl.className = 'card__age';
    ageEl.textContent = `Вік: ${animal.ageYears ?? 1} р.`;

    const descEl = document.createElement('p');
    descEl.className = 'card__description';
    descEl.textContent = animal.notes;

    const actions = document.createElement('div');
    actions.className = 'card__actions';

    const detailsLink = document.createElement('a');
    detailsLink.href = `#/pets/${encodeURIComponent(animal.id)}`;
    detailsLink.className = 'card__details-link';
    detailsLink.setAttribute('data-link', '');
    detailsLink.textContent = 'Детальніше';

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = `card__favorite${isFav ? ' card__favorite--active' : ''}`;
    favBtn.textContent = isFav ? '★ Обране' : '☆ В обране';
    favBtn.addEventListener('click', () => {
        if (appState.favoriteIds.has(animal.id)) {
            appState.favoriteIds.delete(animal.id);
        } else {
            appState.favoriteIds.add(animal.id);
        }
        router();
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'card__delete-btn';
    deleteBtn.textContent = 'Видалити';
    deleteBtn.addEventListener('click', () => handleDeletePet(animal.id));

    actions.append(detailsLink, favBtn, deleteBtn);
    article.append(badge, imageBox, title, speciesEl, ageEl, descEl, actions);

    return article;
}

function renderPets(animalArray, container) {
    if (!container) return;
    container.innerHTML = '';

    if (animalArray.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.textContent = 'Записів за обраними критеріями не знайдено.';
        container.append(emptyMsg);
        return;
    }

    for (const animal of animalArray) {
        container.append(createPetCardElement(animal));
    }
}

// --- CRUD-операції та запит до локального сервера Node.js (/api/pets/random) ---

async function handleAddPet(newPetData) {
    const rawPhoto = newPetData.photoUrl.trim();
    const hasInvalidPhoto = rawPhoto !== '' && !isValidImageUrl(rawPhoto);
    const resolvedPhotoUrl = sanitizePhotoUrl(rawPhoto, newPetData.species);

    appState.storageError = hasInvalidPhoto
        ? 'Вказаний photoUrl не є коректним URL зображення — використано стандартне фото для цього виду.'
        : '';

    const createdPet = {
        id: Date.now(),
        name: newPetData.name,
        species: newPetData.species,
        ageYears: Number(newPetData.ageYears),
        badgeText: newPetData.size,
        badgeClass: getBadgeClassBySize(newPetData.size),
        photoUrl: resolvedPhotoUrl,
        notes: newPetData.notes
    };

    try {
        if (appState.isIdbAvailable) {
            await addItem(createdPet);
            appState.animals = await getAllItems();
        } else {
            appState.animals.push(createdPet);
        }
        saveToLocalStorage(appState.animals);
    } catch (error) {
        console.error('Помилка додавання тварини:', error);
        appState.storageError = 'Не вдалося зберегти новий запис у базу даних.';
    }

    appState.selectedSize = 'all';
    router();
}

async function handleDeletePet(petId, redirectToHome = false) {
    try {
        if (appState.isIdbAvailable) {
            await deleteItem(petId);
            appState.animals = await getAllItems();
        } else {
            appState.animals = appState.animals.filter(pet => String(pet.id) !== String(petId));
        }

        appState.favoriteIds.delete(petId);
        saveToLocalStorage(appState.animals);
    } catch (error) {
        console.error('Помилка видалення запису:', error);
        appState.storageError = 'Не вдалося видалити запис із бази даних.';
    }

    if (redirectToHome) {
        navigate('/');
    } else {
        router();
    }
}

async function loadRandomPetFromApi() {
    appState.isLoading = true;
    appState.isApiError = false;
    appState.apiStatus = 'Завантаження випадкової тварини з локального сервера...';
    router();

    try {
        const response = await fetch(RANDOM_PET_API_URL);

        if (!response.ok) {
            throw new Error(`Помилка HTTP: статус ${response.status}`);
        }

        const randomPet = await response.json();

        const apiPetCard = {
            id: 'api-random-pet',
            name: randomPet.name,
            species: randomPet.species,
            ageYears: randomPet.ageYears ?? 1,
            badgeText: randomPet.badgeText || 'Середній',
            badgeClass: randomPet.badgeClass || getBadgeClassBySize(randomPet.badgeText),
            photoUrl: sanitizePhotoUrl(randomPet.photoUrl, randomPet.species),
            notes: `${randomPet.notes} (Отримано з локального API /api/pets/random).`
        };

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
        router();
    }
}

// --- Логіка Canvas-акваріума ---

function getFishColorBySpecies(species) {
    if (species === 'Риба') return '#ff8c00';
    if (species === 'Кіт') return '#e07a5f';
    if (species === 'Собака') return '#2a9d8f';
    return '#3a86ff';
}

function syncFishWithCatalog(canvas) {
    const width = canvas ? canvas.width : 760;
    const height = canvas ? canvas.height : 190;
    const existingById = new Map(aquariumState.fishList.map(fish => [fish.id, fish]));

    aquariumState.fishList = appState.animals.map((pet, index) => {
        const existing = existingById.get(pet.id);
        if (existing) {
            return { ...existing, name: pet.name, color: getFishColorBySpecies(pet.species) };
        }

        const laneStep = (height - 65) / Math.max(appState.animals.length, 1);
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

function renderAquariumFrame(canvas) {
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
    for (const bubble of aquariumState.bubbles) {
        bubble.y -= bubble.speedY;
        if (bubble.y < 8) {
            bubble.y = height - 20;
            bubble.x = Math.random() * width;
        }
        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
        ctx.fill();
    }

    if (aquariumState.foodPellet) {
        aquariumState.foodPellet.y = Math.min(aquariumState.foodPellet.y + 0.35, height - 22);
        aquariumState.foodPellet.ttl -= 1;

        ctx.fillStyle = '#bc4749';
        ctx.beginPath();
        ctx.arc(aquariumState.foodPellet.x, aquariumState.foodPellet.y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        if (aquariumState.foodPellet.ttl <= 0) {
            aquariumState.foodPellet = null;
        }
    }

    for (const fish of aquariumState.fishList) {
        if (aquariumState.foodPellet) {
            const dx = aquariumState.foodPellet.x - fish.x;
            if (Math.abs(dx) > 6) {
                fish.direction = dx > 0 ? 1 : -1;
            }
            fish.x += fish.speed * 1.45 * fish.direction;
            fish.baseY += (aquariumState.foodPellet.y - fish.baseY) * 0.025;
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

function stopAquariumAnimation(statusText = 'На паузі') {
    if (aquariumState.animationFrameId !== null) {
        cancelAnimationFrame(aquariumState.animationFrameId);
        aquariumState.animationFrameId = null;
    }
    if (aquariumState.observer) {
        aquariumState.observer.disconnect();
        aquariumState.observer = null;
    }
    aquariumState.isAnimating = false;
    aquariumState.statusText = statusText;
}

function initAquarium() {
    const canvas = document.getElementById('aquarium-canvas');
    const statusEl = document.getElementById('aquarium-status');
    const toggleBtn = document.getElementById('toggle-aquarium-btn');
    if (!canvas) return;

    if (aquariumState.bubbles.length === 0) {
        aquariumState.bubbles = Array.from({ length: 14 }, () => ({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            radius: 2 + Math.random() * 3.5,
            speedY: 0.4 + Math.random() * 0.7
        }));
    }

    syncFishWithCatalog(canvas);

    const updateControlsUI = () => {
        if (statusEl) statusEl.textContent = aquariumState.statusText;
        if (toggleBtn) toggleBtn.textContent = aquariumState.isAnimating ? 'Пауза' : 'Старт';
    };

    const startLoop = () => {
        if (aquariumState.animationFrameId !== null) return;
        aquariumState.isAnimating = true;
        aquariumState.statusText = 'Анімація активна';
        updateControlsUI();

        const step = () => {
            if (!aquariumState.isAnimating || !document.body.contains(canvas)) {
                aquariumState.animationFrameId = null;
                return;
            }
            renderAquariumFrame(canvas);
            aquariumState.animationFrameId = requestAnimationFrame(step);
        };
        aquariumState.animationFrameId = requestAnimationFrame(step);
    };

    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            if (aquariumState.isAnimating) {
                aquariumState.isManualPause = true;
                stopAquariumAnimation('Пауза (користувач)');
                updateControlsUI();
            } else {
                aquariumState.isManualPause = false;
                startLoop();
            }
        });
    }

    canvas.addEventListener('click', (event) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        aquariumState.foodPellet = {
            x: (event.clientX - rect.left) * scaleX,
            y: (event.clientY - rect.top) * scaleY,
            ttl: 260
        };

        if (!aquariumState.isAnimating) {
            renderAquariumFrame(canvas);
        }
    });

    if ('IntersectionObserver' in window) {
        aquariumState.observer = new IntersectionObserver((entries) => {
            if (!entries[0].isIntersecting) {
                stopAquariumAnimation('Пауза (поза екраном)');
                updateControlsUI();
            } else if (!aquariumState.isManualPause) {
                startLoop();
            }
        }, { threshold: 0.1 });
        aquariumState.observer.observe(canvas);
    }

    if (!aquariumState.isManualPause) {
        startLoop();
    } else {
        renderAquariumFrame(canvas);
        updateControlsUI();
    }
}

// --- View-функції для маршрутів SPA (без небезпечного innerHTML для даних користувача/URL) ---

function renderCatalogView(container) {
    container.innerHTML = '';

    if (appState.storageError) {
        const banner = document.createElement('div');
        banner.className = 'storage-banner';
        banner.textContent = appState.storageError;
        container.append(banner);
    }

    const aquariumSection = document.createElement('section');
    aquariumSection.className = 'aquarium-section';
    aquariumSection.innerHTML = `
        <div class="aquarium-section__header">
            <div>
                <h2 class="aquarium-section__title">Акваріум каталогу (Canvas)</h2>
                <p class="aquarium-section__info">Рибок в акваріумі: <strong>${Number(appState.animals.length)}</strong></p>
            </div>
            <div class="aquarium-section__controls">
                <span class="aquarium-section__status" id="aquarium-status">${escapeHtml(aquariumState.statusText)}</span>
                <button type="button" id="toggle-aquarium-btn" class="filters__button">Пауза</button>
            </div>
        </div>
        <canvas id="aquarium-canvas" class="aquarium-canvas" width="760" height="190"></canvas>
        <p class="aquarium-section__hint">Клікніть по акваріуму, щоб кинути корм рибкам.</p>
    `;
    container.append(aquariumSection);

    const addSection = document.createElement('section');
    addSection.className = 'filters';
    addSection.innerHTML = `
        <h2 class="filters__title">Додати тварину</h2>
        <form class="filters__form" id="add-pet-form">
            <div class="filters__group">
                <label for="pet-name" class="filters__label">Назва / порода:</label>
                <input type="text" id="pet-name" class="filters__input" placeholder="Наприклад, Сіамський кіт" required>
            </div>
            <div class="filters__group">
                <label for="pet-species" class="filters__label">Вид:</label>
                <select id="pet-species" class="filters__select" required>
                    <option value="" disabled selected>Оберіть вид</option>
                    <option value="Кіт">Кіт</option>
                    <option value="Собака">Собака</option>
                    <option value="Риба">Риба</option>
                </select>
            </div>
            <div class="filters__group">
                <label for="pet-size" class="filters__label">Розмір:</label>
                <select id="pet-size" class="filters__select" required>
                    <option value="" disabled selected>Оберіть розмір</option>
                    <option value="Малий">Малий</option>
                    <option value="Середній">Середній</option>
                    <option value="Великий">Великий</option>
                </select>
            </div>
            <div class="filters__group">
                <label for="pet-age" class="filters__label">Вік (років):</label>
                <input type="number" id="pet-age" class="filters__input" min="0" max="50" step="any" placeholder="0.5" required>
            </div>
            <div class="filters__group">
                <label for="pet-photo" class="filters__label">URL фото:</label>
                <input type="url" id="pet-photo" class="filters__input" placeholder="https://example.com/pet.jpg">
            </div>
            <div class="filters__group">
                <label for="pet-notes" class="filters__label">Нотатки / опис:</label>
                <input type="text" id="pet-notes" class="filters__input" placeholder="Короткий опис тварини..." required>
            </div>
            <button type="submit" class="filters__button">Додати до каталогу</button>
        </form>
    `;
    container.append(addSection);

    const addForm = addSection.querySelector('#add-pet-form');
    addForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        await handleAddPet({
            name: addForm.querySelector('#pet-name').value.trim(),
            species: addForm.querySelector('#pet-species').value,
            size: addForm.querySelector('#pet-size').value,
            ageYears: addForm.querySelector('#pet-age').value,
            photoUrl: addForm.querySelector('#pet-photo').value.trim(),
            notes: addForm.querySelector('#pet-notes').value.trim()
        });
    });

    const filteredAnimals = appState.animals.filter(
        pet => appState.selectedSize === 'all' || pet.badgeText === appState.selectedSize
    );

    const catalogSection = document.createElement('section');
    catalogSection.className = 'animals-section';
    catalogSection.innerHTML = `
        <h2 class="animals-section__title">Усі тварини</h2>
        <p id="pets-count">Кількість тварин у каталозі: ${Number(filteredAnimals.length)} (обраних: ${Number(appState.favoriteIds.size)})</p>
        <div class="api-controls">
            <select id="size-filter" class="filters__select" aria-label="Фільтр за розміром">
                <option value="all" ${appState.selectedSize === 'all' ? 'selected' : ''}>Розмір: будь-який</option>
                <option value="Малий" ${appState.selectedSize === 'Малий' ? 'selected' : ''}>Малий</option>
                <option value="Середній" ${appState.selectedSize === 'Середній' ? 'selected' : ''}>Середній</option>
                <option value="Великий" ${appState.selectedSize === 'Великий' ? 'selected' : ''}>Великий</option>
            </select>
            <button type="button" id="refresh-random-pet-btn" class="filters__button" ${appState.isLoading ? 'disabled' : ''}>
                Завантажити випадкову тварину з API
            </button>
            <p class="api-status ${appState.isApiError ? 'api-status--error' : ''}">${escapeHtml(appState.apiStatus)}</p>
        </div>
        <div class="cards-grid" id="pets-list"></div>
    `;
    container.append(catalogSection);

    catalogSection.querySelector('#size-filter').addEventListener('change', (event) => {
        appState.selectedSize = event.target.value;
        router();
    });

    catalogSection.querySelector('#refresh-random-pet-btn').addEventListener('click', () => {
        loadRandomPetFromApi();
    });

    const listContainer = catalogSection.querySelector('#pets-list');
    renderPets(filteredAnimals, listContainer);

    initAquarium();
}

// Захищено від XSS: усі поля тварини (включно з notes) виводяться через textContent замість innerHTML
function renderPetDetailsView(container, params) {
    container.innerHTML = '';

    const pet = appState.animals.find(item => String(item.id) === String(params.id));

    if (!pet) {
        renderNotFoundView(container, `/pets/${params.id}`);
        return;
    }

    const isFav = appState.favoriteIds.has(pet.id);
    const safePhotoUrl = sanitizePhotoUrl(pet.photoUrl, pet.species);

    const section = document.createElement('section');
    section.className = 'pet-details';

    const header = document.createElement('div');
    header.className = 'view-header';

    const headerTitle = document.createElement('h2');
    headerTitle.className = 'view-header__title';
    headerTitle.textContent = `Картка тварини #${pet.id}`;

    const backLink = document.createElement('a');
    backLink.href = '#/';
    backLink.className = 'spa-back-link';
    backLink.setAttribute('data-link', '');
    backLink.textContent = '← До загального списку';

    header.append(headerTitle, backLink);

    const cardBody = document.createElement('div');
    cardBody.className = 'pet-details__card';

    const img = document.createElement('img');
    img.className = 'pet-details__image';
    img.src = safePhotoUrl;
    img.alt = pet.name;
    img.onerror = () => {
        img.src = getDefaultImageBySpecies(pet.species);
    };

    const info = document.createElement('div');

    const badge = document.createElement('span');
    badge.className = `card__badge ${pet.badgeClass || 'card__badge--medium'}`;
    badge.textContent = pet.badgeText || 'Середній';

    const title = document.createElement('h3');
    title.className = 'pet-details__title';
    title.textContent = pet.name;

    const speciesMeta = document.createElement('p');
    speciesMeta.className = 'pet-details__meta';
    const speciesLabel = document.createElement('strong');
    speciesLabel.textContent = 'Вид: ';
    const speciesLink = document.createElement('a');
    speciesLink.href = `#/species/${encodeURIComponent(pet.species)}`;
    speciesLink.setAttribute('data-link', '');
    speciesLink.textContent = pet.species;
    speciesMeta.append(speciesLabel, speciesLink);

    const ageMeta = document.createElement('p');
    ageMeta.className = 'pet-details__meta';
    const ageLabel = document.createElement('strong');
    ageLabel.textContent = 'Вік: ';
    ageMeta.append(ageLabel, document.createTextNode(`${pet.ageYears ?? 1} р.`));

    const notesBox = document.createElement('div');
    notesBox.className = 'pet-details__notes';
    const notesHeading = document.createElement('strong');
    notesHeading.textContent = 'Нотатки щодо догляду:';
    const notesText = document.createElement('p');
    notesText.textContent = pet.notes;
    notesBox.append(notesHeading, notesText);

    const actions = document.createElement('div');
    actions.className = 'card__actions';
    actions.style.justifyContent = 'flex-start';

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = `card__favorite${isFav ? ' card__favorite--active' : ''}`;
    favBtn.textContent = isFav ? '★ У списку обраного' : '☆ Додати в обране';
    favBtn.addEventListener('click', () => {
        if (appState.favoriteIds.has(pet.id)) {
            appState.favoriteIds.delete(pet.id);
        } else {
            appState.favoriteIds.add(pet.id);
        }
        router();
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'card__delete-btn';
    deleteBtn.textContent = 'Видалити запис';
    deleteBtn.addEventListener('click', () => handleDeletePet(pet.id, true));

    actions.append(favBtn, deleteBtn);
    info.append(badge, title, speciesMeta, ageMeta, notesBox, actions);
    cardBody.append(img, info);
    section.append(header, cardBody);
    container.append(section);
}

// Захищено від XSS: параметр speciesName із URL виводиться через textContent
function renderSpeciesView(container, params) {
    container.innerHTML = '';

    const speciesName = params.species;
    const matchedPets = appState.animals.filter(
        pet => pet.species.toLowerCase() === speciesName.toLowerCase()
    );

    const header = document.createElement('div');
    header.className = 'view-header';

    const titleWrap = document.createElement('div');
    const title = document.createElement('h2');
    title.className = 'view-header__title';
    title.textContent = `Фільтр за видом: ${speciesName}`;

    const info = document.createElement('p');
    info.className = 'aquarium-section__info';
    info.append(document.createTextNode('Знайдено записів: '));
    const countStrong = document.createElement('strong');
    countStrong.textContent = String(matchedPets.length);
    info.append(countStrong);

    titleWrap.append(title, info);

    const backLink = document.createElement('a');
    backLink.href = '#/';
    backLink.className = 'spa-back-link';
    backLink.setAttribute('data-link', '');
    backLink.textContent = '← Усі тварини';

    header.append(titleWrap, backLink);

    const listSection = document.createElement('section');
    listSection.className = 'animals-section';

    const listContainer = document.createElement('div');
    listContainer.className = 'cards-grid';
    listContainer.id = 'species-pets-list';

    renderPets(matchedPets, listContainer);

    listSection.append(listContainer);
    container.append(header, listSection);
}

// Захищено від XSS: невідомий шлях invalidPath із URL виводиться через textContent
function renderNotFoundView(container, invalidPath) {
    container.innerHTML = '';

    const section = document.createElement('section');
    section.className = 'not-found-box';

    const codeP = document.createElement('p');
    codeP.className = 'not-found-box__code';
    codeP.textContent = '404';

    const heading = document.createElement('h2');
    heading.textContent = 'Сторінку не знайдено';

    const desc = document.createElement('p');
    desc.append(document.createTextNode('Маршрут '));
    const codeEl = document.createElement('code');
    codeEl.textContent = invalidPath;
    desc.append(codeEl, document.createTextNode(' не існує у цьому застосунку.'));

    const homeLink = document.createElement('a');
    homeLink.href = '#/';
    homeLink.className = 'spa-back-link';
    homeLink.setAttribute('data-link', '');
    homeLink.textContent = 'Повернутися на головну';

    section.append(codeP, heading, desc, homeLink);
    container.append(section);
}

// --- Таблиця маршрутів та клієнтський роутер SPA ---

const routes = [
    { pattern: '/', view: renderCatalogView },
    { pattern: '/pets/:id', view: renderPetDetailsView },
    { pattern: '/species/:species', view: renderSpeciesView }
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

function router() {
    const appContainer = document.getElementById('app');
    if (!appContainer) return;

    stopAquariumAnimation(aquariumState.statusText);

    const currentPath = getCurrentPath();
    updateActiveNavLinks(currentPath);

    const matched = matchRoute(currentPath);
    if (!matched) {
        renderNotFoundView(appContainer, currentPath);
        return;
    }

    matched.route.view(appContainer, matched.params);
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