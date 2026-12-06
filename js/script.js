// Обрано фреймворк Vue 3 (через CDN) у поєднанні з localStorage та асинхронною IndexedDB (база PetCatalogDB, сховище "pets").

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

// Кореневий застосунок Vue 3 із синхронізацією даних між IndexedDB та localStorage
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
    }
}).mount('#app');