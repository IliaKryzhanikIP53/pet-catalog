// Обрано фреймворк Vue 3 (через CDN), оскільки він не потребує кроків збірки чи Babel-транспіляції у браузері та дозволяє декларативно керувати станом компонентів.

const DOG_API_URL = 'https://dog.ceo/api/breeds/image/random';
const { createApp } = Vue;

/*
// Ручний DOM-рендер із Практикуму №7 закоментовано, оскільки виведення карток перенесено у декларативний Vue-компонент PetCard:
function renderPets(animalArray) {
    listContainer.innerHTML = '';
    for (const animal of animalArray) {
        const article = document.createElement('article');
        // ... створення вкладених елементів через createElement та append
        listContainer.append(article);
    }
}
*/

// Компонент картки тварини: отримує дані через props і перемикає локальний стан isFavorite за кліком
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
            required: true
        },
        badgeText: {
            type: String,
            default: 'Середній'
        },
        badgeClass: {
            type: String,
            default: 'card__badge--medium'
        },
        image: {
            type: String,
            required: true
        },
        alt: {
            type: String,
            required: true
        },
        description: {
            type: String,
            required: true
        }
    },
    emits: ['toggle-favorite'],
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
                <img class="card__image" :src="image" :alt="alt">
            </div>
            <h3 class="card__title">{{ name }}</h3>
            <p class="card__species">{{ species }}</p>
            <p class="card__age">Вік: {{ ageYears }} р.</p>
            <p class="card__description">{{ description }}</p>
            <span class="card__favorite" :class="{ 'card__favorite--active': isFavorite }">
                {{ isFavorite ? '★ Обране' : '☆ В обране' }}
            </span>
        </article>
    `
};

// Кореневий застосунок Vue 3 із реактивним списком тварин, фільтрацією, формою додавання та запитом до Dog CEO API
createApp({
    components: {
        PetCard
    },
    data() {
        return {
            animals: [
                {
                    id: 1,
                    name: 'Британська короткошерста',
                    species: 'Кіт',
                    ageYears: 3,
                    anchorId: 'cats',
                    badgeText: 'Середній',
                    badgeClass: 'card__badge--medium',
                    image: 'assets/img/images.jpg',
                    alt: 'Британська короткошерста кішка',
                    description: 'Спокійна та лагідна порода котів із густою шерстю для затишного дому.'
                },
                {
                    id: 2,
                    name: 'Мейн-кун',
                    species: 'Кіт',
                    ageYears: 1,
                    badgeText: 'Великий',
                    badgeClass: 'card__badge--large',
                    image: 'assets/img/big%20cat.jpg',
                    alt: 'Кіт породи Мейн-кун',
                    description: 'Велика, пухнаста та товариська порода домашніх котів із грайливим характером.'
                },
                {
                    id: 3,
                    name: 'Золотистий ретривер',
                    species: 'Собака',
                    ageYears: 5,
                    anchorId: 'dogs',
                    badgeText: 'Великий',
                    badgeClass: 'card__badge--large',
                    image: 'assets/img/gold%20ret.jpg',
                    alt: 'Собака Золотистий ретривер',
                    description: 'Активний, відданий та розумний сімейний собака, що обожнює прогулянки.'
                },
                {
                    id: 4,
                    name: 'Французький бульдог',
                    species: 'Собака',
                    ageYears: 0.5,
                    badgeText: 'Середній',
                    badgeClass: 'card__badge--medium',
                    image: 'assets/img/french.jpg',
                    alt: 'Французький бульдог',
                    description: 'Компактний собака з веселим характером, що ідеально підходить для квартири.'
                },
                {
                    id: 5,
                    name: 'Золота рибка',
                    species: 'Риба',
                    ageYears: 2,
                    anchorId: 'fishes',
                    badgeText: 'Малий',
                    badgeClass: 'card__badge--small',
                    image: 'assets/img/Goldfish.jpg',
                    alt: 'Золота рибка',
                    description: 'Класична холодноводна рибка, яка потребує просторого акваріума та фільтрації.'
                },
                {
                    id: 6,
                    name: 'Рибка-півник',
                    species: 'Риба',
                    ageYears: 0.25,
                    badgeText: 'Малий',
                    badgeClass: 'card__badge--small',
                    image: 'assets/img/cock.jpg',
                    alt: 'Рибка-півник',
                    description: 'Яскрава тропічна бійцівська рибка з великими плавниками та легким доглядом.'
                }
            ],
            selectedSpecies: 'all',
            selectedSize: 'all',
            favoriteIds: [],
            isLoading: false,
            apiStatus: '',
            isApiError: false,
            ageError: '',
            newPet: {
                name: '',
                species: '',
                size: '',
                ageYears: '',
                description: ''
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
        // Оновлює реактивний список обраних ID після події $emit із дочірнього компонента PetCard
        handleToggleFavorite({ id, isFavorite }) {
            if (isFavorite) {
                if (!this.favoriteIds.includes(id)) {
                    this.favoriteIds = [...this.favoriteIds, id];
                }
            } else {
                this.favoriteIds = this.favoriteIds.filter(favId => favId !== id);
            }
        },
        // Завантажує випадкове фото собаки з Dog CEO API (https://dog.ceo/api/breeds/image/random)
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
                    image: data.message,
                    alt: `Фото собаки породи ${formattedBreed}`,
                    description: `Випадковий собака з каталогу порід (статус API: ${data.status}).`
                };

                const existingIndex = this.animals.findIndex(item => item.id === 'api-dog');
                if (existingIndex !== -1) {
                    this.animals.splice(existingIndex, 1, apiDogCard);
                } else {
                    this.animals.push(apiDogCard);
                }

                this.apiStatus = '';
            } catch (error) {
                console.error('Помилка під час запиту до Dog CEO API:', error);
                this.isApiError = true;
                this.apiStatus = 'Не вдалося завантажити дані з сервера. Перевірте підключення до інтернету та натисніть «Оновити».';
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
        handleAddPet() {
            const ageValue = Number(this.newPet.ageYears);

            this.animals.push({
                id: Date.now(),
                name: this.newPet.name,
                species: this.newPet.species,
                ageYears: ageValue,
                badgeText: this.newPet.size,
                badgeClass: this.getBadgeClassBySize(this.newPet.size),
                image: this.getDefaultImageBySpecies(this.newPet.species),
                alt: `${this.newPet.name} (${this.newPet.species})`,
                description: this.newPet.description
            });

            this.selectedSpecies = 'all';
            this.selectedSize = 'all';
            this.newPet = {
                name: '',
                species: '',
                size: '',
                ageYears: '',
                description: ''
            };
            this.ageError = '';
        }
    },
    mounted() {
        this.loadData();
    }
}).mount('#app');