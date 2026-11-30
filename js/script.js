console.log('script.js підключено');

const DOG_API_URL = 'https://dog.ceo/api/breeds/image/random';

const animals = [
    {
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
        name: 'Рибка-півник',
        species: 'Риба',
        ageYears: 0.25,
        badgeText: 'Малий',
        badgeClass: 'card__badge--small',
        image: 'assets/img/cock.jpg',
        alt: 'Рибка-півник',
        description: 'Яскрава тропічна бійцівська рибка з великими плавниками та легким доглядом.'
    }
];

const listContainer = document.querySelector('#pets-list');
const petsCount = document.querySelector('#pets-count');

const staticExampleCard = document.querySelector('#pets-list .card');
if (staticExampleCard) {
    staticExampleCard.remove();
}

// Динамічно створює картки тварин із атрибутами та умовними класами і оновлює лічильник
function renderPets(animalArray) {
    listContainer.innerHTML = '';

    for (const animal of animalArray) {
        const article = document.createElement('article');
        article.classList.add('card');

        const ageClass = animal.ageYears < 2 ? 'young' : 'adult';
        article.classList.add(ageClass);
        article.dataset.species = animal.species;

        if (animal.anchorId) {
            article.id = animal.anchorId;
        }

        const badge = document.createElement('div');
        badge.classList.add('card__badge', animal.badgeClass);
        badge.textContent = animal.badgeText;

        const imageBox = document.createElement('div');
        imageBox.classList.add('card__image-box');

        const img = document.createElement('img');
        img.classList.add('card__image');
        img.src = animal.image;
        img.alt = animal.alt;
        imageBox.append(img);

        const title = document.createElement('h3');
        title.classList.add('card__title');
        title.textContent = animal.name;

        const species = document.createElement('p');
        species.classList.add('card__species');
        species.textContent = animal.species;

        const age = document.createElement('p');
        age.classList.add('card__age');
        age.textContent = `Вік: ${animal.ageYears} р.`;

        const description = document.createElement('p');
        description.classList.add('card__description');
        description.textContent = animal.description;

        article.append(badge, imageBox, title, species, age, description);
        listContainer.append(article);
    }

    if (petsCount) {
        petsCount.textContent = `Кількість тварин у каталозі: ${animalArray.length}`;
    }
}

renderPets(animals);

const refreshDogBtn = document.querySelector('#refresh-dog-btn');
const apiStatus = document.querySelector('#api-status');
const speciesFilter = document.querySelector('#species-filter');

// Виділяє назву породи з URL зображення Dog CEO API
function extractBreedFromUrl(imageUrl) {
    const parts = imageUrl.split('/breeds/');
    if (parts.length < 2) return 'Випадкова порода';
    return parts[1].split('/')[0].replaceAll('-', ' ');
}

// Завантажує випадкове фото собаки з Dog CEO API (https://dog.ceo/api/breeds/image/random) та оновлює каталог
async function loadData() {
    refreshDogBtn.disabled = true;
    apiStatus.classList.remove('api-status--error');
    apiStatus.textContent = 'Завантаження фото собаки з API...';

    try {
        const response = await fetch(DOG_API_URL);

        if (!response.ok) {
            throw new Error(`Помилка HTTP: статус ${response.status}`);
        }

        const data = await response.json();
        console.log(data);

        if (data.status !== 'success') {
            throw new Error('Сервіс Dog CEO повернув статус помилки');
        }

        const breedName = extractBreedFromUrl(data.message);
        const formattedBreed = breedName.charAt(0).toUpperCase() + breedName.slice(1);
        const randomAge = Math.floor(Math.random() * 10) + 1;

        const apiDogCard = {
            name: formattedBreed,
            species: 'Собака',
            ageYears: randomAge,
            badgeText: 'Середній',
            badgeClass: 'card__badge--medium',
            image: data.message,
            alt: `Фото собаки породи ${formattedBreed}`,
            description: `Випадковий собака з каталогу порід (статус API: ${data.status}).`,
            isFromApi: true
        };

        const existingApiIndex = animals.findIndex(item => item.isFromApi);
        if (existingApiIndex !== -1) {
            animals[existingApiIndex] = apiDogCard;
        } else {
            animals.push(apiDogCard);
        }

        if (speciesFilter.value === 'all') {
            renderPets(animals);
        } else {
            renderPets(animals.filter(animal => animal.species === speciesFilter.value));
        }

        apiStatus.textContent = '';
    } catch (error) {
        console.error('Помилка під час запиту до Dog CEO API:', error);
        apiStatus.classList.add('api-status--error');
        apiStatus.textContent = 'Не вдалося завантажити дані з сервера. Перевірте підключення до інтернету та натисніть «Оновити».';
    } finally {
        refreshDogBtn.disabled = false;
    }
}

refreshDogBtn.addEventListener('click', loadData);
loadData();

const addPetForm = document.querySelector('#add-pet-form');
const nameInput = document.querySelector('#pet-name');
const speciesSelect = document.querySelector('#pet-species');
const sizeSelect = document.querySelector('#pet-size');
const ageInput = document.querySelector('#pet-age');
const descriptionInput = document.querySelector('#pet-description');
const ageError = document.querySelector('#age-error');

// Повертає стандартне фото для нового запису відповідно до виду тварини
function getDefaultImageBySpecies(species) {
    if (species === 'Кіт') return 'assets/img/images.jpg';
    if (species === 'Собака') return 'assets/img/gold%20ret.jpg';
    return 'assets/img/Goldfish.jpg';
}

// Повертає CSS-клас бейджа відповідно до вибраного розміру тварини
function getBadgeClassBySize(size) {
    if (size === 'Малий') return 'card__badge--small';
    if (size === 'Великий') return 'card__badge--large';
    return 'card__badge--medium';
}

// Валідує поле віку під час введення: забороняє від'ємні значення та вік понад 50 років
ageInput.addEventListener('input', () => {
    const ageValue = Number(ageInput.value);

    if (ageInput.value === '') {
        ageInput.setCustomValidity('');
        ageError.textContent = '';
    } else if (ageValue < 0) {
        const message = 'Вік тварини не може бути від’ємним.';
        ageInput.setCustomValidity(message);
        ageError.textContent = message;
    } else if (ageValue > 50) {
        const message = 'Вік тварини не може перевищувати 50 років.';
        ageInput.setCustomValidity(message);
        ageError.textContent = message;
    } else {
        ageInput.setCustomValidity('');
        ageError.textContent = '';
    }
});

// Обробляє надсилання форми, додає нову тварину в масив і перемальовує список без перезавантаження
addPetForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const nameValue = nameInput.value.trim();
    const speciesValue = speciesSelect.value;
    const sizeValue = sizeSelect.value;
    const ageValue = Number(ageInput.value);
    const descriptionValue = descriptionInput.value.trim();

    const newPet = {
        name: nameValue,
        species: speciesValue,
        ageYears: ageValue,
        badgeText: sizeValue,
        badgeClass: getBadgeClassBySize(sizeValue),
        image: getDefaultImageBySpecies(speciesValue),
        alt: `${nameValue} (${speciesValue})`,
        description: descriptionValue
    };

    animals.push(newPet);
    speciesFilter.value = 'all';
    renderPets(animals);

    addPetForm.reset();
    ageError.textContent = '';
});

// Фільтрує список карток на сторінці при зміні виду тварини у випадаючому списку
speciesFilter.addEventListener('change', () => {
    const selectedSpecies = speciesFilter.value;

    if (selectedSpecies === 'all') {
        renderPets(animals);
    } else {
        const filteredAnimals = animals.filter(animal => animal.species === selectedSpecies);
        renderPets(filteredAnimals);
    }
});

// Фільтрує масив тварин за видом та класифікує їх за віком («молода» або «доросла»)
function filterAndClassifyAnimals(animalArray, targetSpecies) {
    console.log(`--- Тварини виду: ${targetSpecies} ---`);

    for (const animal of animalArray) {
        if (animal.species === targetSpecies) {
            const ageCategory = animal.ageYears < 2 ? 'молода' : 'доросла';
            console.log(`Ім'я/Порода: ${animal.name}, Вік: ${animal.ageYears} р. (${ageCategory})`);
        }
    }
}

filterAndClassifyAnimals(animals, 'Кіт');
filterAndClassifyAnimals(animals, 'Собака');
filterAndClassifyAnimals(animals, 'Риба');

// Переводить вік тварини з років у місяці
const ageInMonths = years => years * 12;

console.log('--- Вік тварин у місяцях ---');
for (const animal of animals) {
    console.log(`${animal.name}: ${ageInMonths(animal.ageYears)} міс.`);
}