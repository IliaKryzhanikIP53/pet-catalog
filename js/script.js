// Обрано фреймворк Vue 3 (через CDN) у поєднанні з localStorage, IndexedDB та анімацією на HTML5 Canvas API.

const DOG_API_URL = 'https://dog.ceo/api/breeds/image/random';
const LS_PETS_KEY = 'pets_catalog_v1';
const LS_MIGRATED_KEY = 'pets_migrated_to_idb_v1';

const DB_NAME = 'PetCatalogDB';
const DB_VERSION = 1;
const STORE_NAME = 'pets';

const { createApp } = Vue;

// Початковий набір даних каталогу відповідно до моделі варіанта: id, name, species, photoUrl, notes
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

// --- Робота з localStorage (синхронне сховище) ---

// Серіалізує та зберігає масив тварин у localStorage
function saveToLocalStorage(items) {
    try {
        localStorage.setItem(LS_PETS_KEY, JSON.stringify(items));
    } catch (error) {
        console.error('Помилка запису в localStorage:', error);
    }
}

// Зчитує та розбирає масив тварин із localStorage із захистом від пошкодженого JSON
function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(LS_PETS_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch (error) {
        console.error('Помилка читання або розбору JSON із localStorage:', error);
        return null;
    }
}

// --- Робота з IndexedDB (асинхронне сховище, база PetCatalogDB, store "pets", keyPath "id") ---

// Відкриває базу даних IndexedDB та створює object store "pets" при першому запуску або оновленні версії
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

        request.onsuccess = (event) => {
            resolve(event.target.result);
        };

        request.onerror = (event) => {
            reject(event.target.error || new Error('Не вдалося відкрити базу даних IndexedDB.'));
        };

        request.onblocked = () => {
            reject(new Error('Доступ до бази даних IndexedDB заблоковано іншою вкладкою.'));
        };
    });
}

// Додає новий запис про тварину до сховища "pets" у транзакції readwrite
async function addItem(item) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.add(item);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        tx.oncomplete = () => db.close();
    });
}

// Додає або оновлює запис про тварину за ключем id у сховищі "pets" (put)
async function updateItem(item) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.put(item);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        tx.oncomplete = () => db.close();
    });
}

// Отримує всі записи зі сховища "pets" у транзакції readonly
async function getAllItems() {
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

// Видаляє запис про тварину за її унікальним id зі сховища "pets"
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

// Компонент картки тварини: рендерить дані з props, перемикає локальний прапорець isFavorite та підтримує видалення
const PetCard = {
    name: 'PetCard',
    props: {
        id: {
            type: [Number, String],
            required: true
        },
        anchorId: {
            type: String,
            default: ''
        },
        name: {
            type: String,
            required: true
        },
        species: {
            type: String,
            required: true
        },
        ageYears: {
            type: Number,
            default: 1
        },
        badgeText: {
            type: String,
            default: 'Середній'
        },
        badgeClass: {
            type: String,
            default: 'card__badge--medium'
        },
        photoUrl: {
            type: String,
            required: true
        },
        notes: {
            type: String,
            required: true
        }
    },
    emits: ['toggle-favorite', 'delete-pet'],
    data() {
        return {
            isFavorite: false
        };
    },
    computed: {
        ageCategoryClass() {
            return this.ageYears < 2 ? 'young' : 'adult';
        }
    },
    methods: {
        toggleFavorite() {
            this.isFavorite = !this.isFavorite;
            this.$emit('toggle-favorite', {
                id: this.id,
                isFavorite: this.isFavorite
            });
        },
        requestDelete() {
            this.$emit('delete-pet', this.id);
        },
        handleImageError(event) {
            event.target.src = 'assets/img/images.jpg';
        }
    },
    template: `
        <article
            class="card"
            :class="[ageCategoryClass, { 'card--favorite': isFavorite }]"
            :id="anchorId || null"
            :data-species="species"
            @click="toggleFavorite"
        >
            <div class="card__badge" :class="badgeClass">{{ badgeText }}</div>
            <div class="card__image-box">
                <img class="card__image" :src="photoUrl" :alt="name" @error="handleImageError">
            </div>
            <h3 class="card__title">{{ name }}</h3>
            <p class="card__species">{{ species }}</p>
            <p class="card__age">Вік: {{ ageYears }} р.</p>
            <p class="card__description">{{ notes }}</p>
            <div class="card__actions">
                <span class="card__favorite" :class="{ 'card__favorite--active': isFavorite }">
                    {{ isFavorite ? '★ Обране' : '☆ В обране' }}
                </span>
                <button type="button" class="card__delete-btn" @click.stop="requestDelete">
                    Видалити
                </button>
            </div>
        </article>
    `
};

// Кореневий застосунок Vue 3 із синхронізацією даних між IndexedDB, localStorage та анімацією Canvas
createApp({
    components: {
        PetCard
    },
    data() {
        return {
            animals: [],
            selectedSpecies: 'all',
            selectedSize: 'all',
            favoriteIds: [],
            isLoading: false,
            apiStatus: '',
            isApiError: false,
            storageError: '',
            isIdbAvailable: true,
            ageError: '',
            isAnimating: true,
            isManualPause: false,
            aquariumStatus: 'Анімація активна',
            newPet: {
                name: '',
                species: '',
                size: '',
                ageYears: '',
                photoUrl: '',
                notes: ''
            }
        };
    },
    created() {
        // Нереактивні поля для продуктивного циклу requestAnimationFrame без зайвого навантаження на Vue
        this.animationFrameId = null;
        this.fishList = [];
        this.bubbles = [];
        this.foodPellet = null;
        this.aquariumObserver = null;
    },
    watch: {
        // Автоматично синхронізує кількість і склад рибок на Canvas при будь-якій зміні списку тварин
        animals: {
            handler() {
                this.syncFishWithCatalog();
            },
            deep: true
        }
    },
    computed: {
        filteredAnimals() {
            return this.animals.filter(animal => {
                const matchesSpecies = this.selectedSpecies === 'all' || animal.species === this.selectedSpecies;
                const matchesSize = this.selectedSize === 'all' || animal.badgeText === this.selectedSize;
                return matchesSpecies && matchesSize;
            });
        }
    },
    methods: {
        extractBreedFromUrl(imageUrl) {
            const parts = imageUrl.split('/breeds/');
            if (parts.length < 2) return 'Випадкова порода';
            return parts[1].split('/')[0].replaceAll('-', ' ');
        },
        getDefaultImageBySpecies(species) {
            if (species === 'Кіт') return 'assets/img/images.jpg';
            if (species === 'Собака') return 'assets/img/gold%20ret.jpg';
            return 'assets/img/Goldfish.jpg';
        },
        getBadgeClassBySize(size) {
            if (size === 'Малий') return 'card__badge--small';
            if (size === 'Великий') return 'card__badge--large';
            return 'card__badge--medium';
        },
        // Повертає колір рибки на Canvas залежно від виду тварини в каталозі
        getFishColorBySpecies(species) {
            if (species === 'Риба') return '#ff8c00';
            if (species === 'Кіт') return '#e07a5f';
            if (species === 'Собака') return '#2a9d8f';
            return '#3a86ff';
        },
        // Ініціалізує 2D-контекст Canvas, бульбашки, спостерігач видимості та запускає цикл анімації
        initAquarium() {
            const canvas = this.$refs.aquariumCanvas;
            if (!canvas) return;

            this.bubbles = Array.from({ length: 14 }, () => ({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                radius: 2 + Math.random() * 3.5,
                speedY: 0.4 + Math.random() * 0.7
            }));

            this.syncFishWithCatalog();
            this.setupAquariumVisibilityControl();
            this.startAnimationLoop();
        },
        // Формує масив рибок для Canvas на основі реального масиву this.animals із каталогу
        syncFishWithCatalog() {
            const canvas = this.$refs.aquariumCanvas;
            const width = canvas ? canvas.width : 760;
            const height = canvas ? canvas.height : 190;

            const existingById = new Map(this.fishList.map(fish => [fish.id, fish]));

            this.fishList = this.animals.map((pet, index) => {
                const existing = existingById.get(pet.id);
                if (existing) {
                    return {
                        ...existing,
                        name: pet.name,
                        color: this.getFishColorBySpecies(pet.species)
                    };
                }

                const laneStep = (height - 65) / Math.max(this.animals.length, 1);
                const baseY = 38 + ((index * laneStep) % (height - 70));

                return {
                    id: pet.id,
                    name: pet.name,
                    color: this.getFishColorBySpecies(pet.species),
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

            if (!this.isAnimating && canvas) {
                this.renderAquariumFrame();
            }
        },
        // Оновлює координати рибок по синусоїді та перемальовує один кадр на Canvas
        renderAquariumFrame() {
            const canvas = this.$refs.aquariumCanvas;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const { width, height } = canvas;

            ctx.clearRect(0, 0, width, height);

            // Піщане дно та декоративні водорості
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

            // Бульбашки повітря
            ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
            for (const bubble of this.bubbles) {
                bubble.y -= bubble.speedY;
                if (bubble.y < 8) {
                    bubble.y = height - 20;
                    bubble.x = Math.random() * width;
                }
                ctx.beginPath();
                ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
                ctx.fill();
            }

            // Якщо користувач клікнув по акваріуму — малюємо гранулу корму
            if (this.foodPellet) {
                this.foodPellet.y = Math.min(this.foodPellet.y + 0.35, height - 22);
                this.foodPellet.ttl -= 1;

                ctx.fillStyle = '#bc4749';
                ctx.beginPath();
                ctx.arc(this.foodPellet.x, this.foodPellet.y, 4.5, 0, Math.PI * 2);
                ctx.fill();

                if (this.foodPellet.ttl <= 0) {
                    this.foodPellet = null;
                }
            }

            if (this.fishList.length === 0) {
                ctx.fillStyle = '#1b4332';
                ctx.font = '600 15px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('Акваріум порожній — додайте тварину до каталогу', width / 2, height / 2);
                return;
            }

            // Оновлення позиції кожної рибки по синусоїді та її відмальовування
            for (const fish of this.fishList) {
                if (this.foodPellet) {
                    const dx = this.foodPellet.x - fish.x;
                    if (Math.abs(dx) > 6) {
                        fish.direction = dx > 0 ? 1 : -1;
                    }
                    fish.x += fish.speed * 1.45 * fish.direction;
                    fish.baseY += (this.foodPellet.y - fish.baseY) * 0.025;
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

                this.drawFish(ctx, fish);
            }
        },
        // Малює окрему рибку з підписом назви тварини з каталогу
        drawFish(ctx, fish) {
            ctx.save();
            ctx.translate(fish.x, fish.y);

            // Назва запису з каталогу над рибкою
            ctx.fillStyle = '#1b4332';
            ctx.font = '600 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(fish.name, 0, -fish.size * 0.7 - 6);

            ctx.scale(fish.direction, 1);

            const tailSwing = Math.sin(fish.tailPhase) * 3.5;

            // Хвіст рибки
            ctx.fillStyle = fish.color;
            ctx.beginPath();
            ctx.moveTo(-fish.size + 2, 0);
            ctx.lineTo(-fish.size - 10, -7 + tailSwing);
            ctx.lineTo(-fish.size - 10, 7 + tailSwing);
            ctx.closePath();
            ctx.fill();

            // Тіло рибки
            ctx.beginPath();
            ctx.ellipse(0, 0, fish.size, fish.size * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();

            // Око рибки
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(fish.size * 0.48, -fish.size * 0.14, 2.7, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#1d1d1d';
            ctx.beginPath();
            ctx.arc(fish.size * 0.53, -fish.size * 0.14, 1.3, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        },
        // Головний цикл анімації на основі requestAnimationFrame
        animateAquarium() {
            if (!this.isAnimating) return;
            this.renderAquariumFrame();
            this.animationFrameId = requestAnimationFrame(() => this.animateAquarium());
        },
        // Запускає цикл анімації, якщо він ще не активний
        startAnimationLoop() {
            if (this.animationFrameId !== null) return;
            this.isAnimating = true;
            this.aquariumStatus = 'Анімація активна';
            this.animateAquarium();
        },
        // Коректно зупиняє цикл через cancelAnimationFrame
        stopAnimationLoop(statusText = 'На паузі') {
            if (this.animationFrameId !== null) {
                cancelAnimationFrame(this.animationFrameId);
                this.animationFrameId = null;
            }
            this.isAnimating = false;
            this.aquariumStatus = statusText;
        },
        // Кнопка Старт / Пауза для керування анімацією користувачем
        toggleAnimation() {
            if (this.isAnimating) {
                this.isManualPause = true;
                this.stopAnimationLoop('Пауза (користувач)');
            } else {
                this.isManualPause = false;
                this.startAnimationLoop();
            }
        },
        // Інтерактивна взаємодія мишею: клік по Canvas додає корм у точку кліку
        handleCanvasClick(event) {
            const canvas = this.$refs.aquariumCanvas;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            const scaleY = canvas.height / rect.height;

            this.foodPellet = {
                x: (event.clientX - rect.left) * scaleX,
                y: (event.clientY - rect.top) * scaleY,
                ttl: 260
            };

            if (!this.isAnimating && !this.isManualPause) {
                this.startAnimationLoop();
            } else if (!this.isAnimating) {
                this.renderAquariumFrame();
            }
        },
        // Зупиняє анімацію при виході Canvas за межі екрана або приховуванні вкладки браузера
        setupAquariumVisibilityControl() {
            const canvas = this.$refs.aquariumCanvas;
            if (!canvas || !('IntersectionObserver' in window)) return;

            this.aquariumObserver = new IntersectionObserver(
                (entries) => {
                    const entry = entries[0];
                    if (!entry.isIntersecting) {
                        this.stopAnimationLoop('Пауза (поза екраном)');
                    } else if (!this.isManualPause) {
                        this.startAnimationLoop();
                    }
                },
                { threshold: 0.1 }
            );
            this.aquariumObserver.observe(canvas);

            this.handleVisibilityChange = () => {
                if (document.hidden) {
                    this.stopAnimationLoop('Пауза (вкладка прихована)');
                } else if (!this.isManualPause) {
                    this.startAnimationLoop();
                }
            };
            document.addEventListener('visibilitychange', this.handleVisibilityChange);
        },
        // Ініціалізує сховища, виконує одноразову міграцію з localStorage в IndexedDB і завантажує список
        async initStorage() {
            let lsItems = loadFromLocalStorage();
            if (!lsItems) {
                lsItems = [...DEFAULT_ANIMALS];
                saveToLocalStorage(lsItems);
            }

            try {
                let dbItems = await getAllItems();
                const alreadyMigrated = localStorage.getItem(LS_MIGRATED_KEY) === 'true';

                // Одноразова міграція даних із localStorage у порожнє сховище IndexedDB "pets"
                if (dbItems.length === 0 && !alreadyMigrated && lsItems.length > 0) {
                    for (const item of lsItems) {
                        await addItem({ ...item });
                    }
                    localStorage.setItem(LS_MIGRATED_KEY, 'true');
                    dbItems = await getAllItems();
                }

                this.animals = dbItems;
                saveToLocalStorage(this.animals);
            } catch (error) {
                console.error('Помилка ініціалізації IndexedDB:', error);
                this.isIdbAvailable = false;
                this.storageError = 'IndexedDB недоступна у цьому режимі браузера. Дані тимчасово зберігаються лише в localStorage.';
                this.animals = lsItems;
            }
        },
        handleToggleFavorite({ id, isFavorite }) {
            if (isFavorite) {
                if (!this.favoriteIds.includes(id)) {
                    this.favoriteIds = [...this.favoriteIds, id];
                }
            } else {
                this.favoriteIds = this.favoriteIds.filter(favId => favId !== id);
            }
        },
        // Завантажує випадкове фото собаки з Dog CEO API та зберігає запис у сховищах
        async loadData() {
            this.isLoading = true;
            this.isApiError = false;
            this.apiStatus = 'Завантаження фото собаки з API...';

            try {
                const response = await fetch(DOG_API_URL);

                if (!response.ok) {
                    throw new Error(`Помилка HTTP: статус ${response.status}`);
                }

                const data = await response.json();

                if (data.status !== 'success') {
                    throw new Error('Сервіс Dog CEO повернув статус помилки');
                }

                const breedName = this.extractBreedFromUrl(data.message);
                const formattedBreed = breedName.charAt(0).toUpperCase() + breedName.slice(1);
                const randomAge = Math.floor(Math.random() * 10) + 1;

                const apiDogCard = {
                    id: 'api-dog',
                    name: formattedBreed,
                    species: 'Собака',
                    ageYears: randomAge,
                    badgeText: 'Середній',
                    badgeClass: 'card__badge--medium',
                    photoUrl: data.message,
                    notes: `Випадковий собака з каталогу порід (статус API: ${data.status}).`
                };

                if (this.isIdbAvailable) {
                    await updateItem(apiDogCard);
                    this.animals = await getAllItems();
                } else {
                    const idx = this.animals.findIndex(item => item.id === 'api-dog');
                    if (idx !== -1) {
                        this.animals.splice(idx, 1, apiDogCard);
                    } else {
                        this.animals.push(apiDogCard);
                    }
                }

                saveToLocalStorage(this.animals);
                this.apiStatus = '';
            } catch (error) {
                console.error('Помилка під час запиту до Dog CEO API:', error);
                this.isApiError = true;
                this.apiStatus = 'Не вдалося завантажити дані з сервера. Перевірте підключення до інтернету та спробуйте ще раз.';
            } finally {
                this.isLoading = false;
            }
        },
        validateAge() {
            const ageInputEl = this.$refs.ageInput;
            const ageValue = Number(this.newPet.ageYears);

            if (this.newPet.ageYears === '' || this.newPet.ageYears === null) {
                ageInputEl.setCustomValidity('');
                this.ageError = '';
            } else if (ageValue < 0) {
                const message = 'Вік тварини не може бути від’ємним.';
                ageInputEl.setCustomValidity(message);
                this.ageError = message;
            } else if (ageValue > 50) {
                const message = 'Вік тварини не може перевищувати 50 років.';
                ageInputEl.setCustomValidity(message);
                this.ageError = message;
            } else {
                ageInputEl.setCustomValidity('');
                this.ageError = '';
            }
        },
        // Додає нову тварину з URL-фото в IndexedDB та localStorage і оновлює список
        async handleAddPet() {
            const ageValue = Number(this.newPet.ageYears);
            const resolvedPhotoUrl = this.newPet.photoUrl || this.getDefaultImageBySpecies(this.newPet.species);

            const createdPet = {
                id: Date.now(),
                name: this.newPet.name,
                species: this.newPet.species,
                ageYears: ageValue,
                badgeText: this.newPet.size,
                badgeClass: this.getBadgeClassBySize(this.newPet.size),
                photoUrl: resolvedPhotoUrl,
                notes: this.newPet.notes
            };

            try {
                if (this.isIdbAvailable) {
                    await addItem(createdPet);
                    this.animals = await getAllItems();
                } else {
                    this.animals.push(createdPet);
                }
                saveToLocalStorage(this.animals);
            } catch (error) {
                console.error('Помилка додавання тварини до сховища:', error);
                this.storageError = 'Не вдалося зберегти новий запис у базу даних.';
            }

            this.selectedSpecies = 'all';
            this.selectedSize = 'all';
            this.newPet = {
                name: '',
                species: '',
                size: '',
                ageYears: '',
                photoUrl: '',
                notes: ''
            };
            this.ageError = '';
        },
        // Видаляє запис про тварину за id із IndexedDB та localStorage і оновлює інтерфейс
        async handleDeletePet(petId) {
            try {
                if (this.isIdbAvailable) {
                    await deleteItem(petId);
                    this.animals = await getAllItems();
                } else {
                    this.animals = this.animals.filter(pet => pet.id !== petId);
                }

                this.favoriteIds = this.favoriteIds.filter(favId => favId !== petId);
                saveToLocalStorage(this.animals);
            } catch (error) {
                console.error('Помилка видалення запису зі сховища:', error);
                this.storageError = 'Не вдалося видалити запис із бази даних.';
            }
        }
    },
    async mounted() {
        await this.initStorage();
        this.initAquarium();
    },
    beforeUnmount() {
        this.stopAnimationLoop();
        if (this.aquariumObserver) {
            this.aquariumObserver.disconnect();
        }
        if (this.handleVisibilityChange) {
            document.removeEventListener('visibilitychange', this.handleVisibilityChange);
        }
    }
}).mount('#app');