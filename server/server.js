const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Шлях до локального JSON-файлу з даними каталогу тварин
const DATA_FILE = path.join(__dirname, 'data', 'pets.json');

// Зчитує актуальний список тварин із JSON-файлу
function readPetsData() {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
}

app.use(express.json());

// Роздача статичних файлів клієнтської частини (index.html, css/, js/, assets/) із кореня проєкту
const clientDir = path.join(__dirname, '..');
app.use(express.static(clientDir));

// GET /api/pets — повертає весь локальний каталог тварин у форматі JSON
app.get('/api/pets', (req, res) => {
    try {
        const pets = readPetsData();
        res.status(200).json(pets);
    } catch (error) {
        console.error('Помилка читання pets.json:', error);
        res.status(500).json({ error: 'Не вдалося зчитати каталог тварин на сервері' });
    }
});

// GET /api/pets/random — повертає одну випадкову тварину зі списку (заміна Dog CEO API)
// Важливо: маршрут /random оголошено ДО /api/pets/:id, щоб Express не сприймав "random" як id
app.get('/api/pets/random', (req, res) => {
    try {
        const pets = readPetsData();
        if (!Array.isArray(pets) || pets.length === 0) {
            return res.status(404).json({ error: 'Каталог тварин порожній' });
        }

        const randomIndex = Math.floor(Math.random() * pets.length);
        res.status(200).json(pets[randomIndex]);
    } catch (error) {
        console.error('Помилка вибору випадкової тварини:', error);
        res.status(500).json({ error: 'Помилка сервера під час вибору випадкової тварини' });
    }
});

// GET /api/pets/:id — повертає конкретну тварину за id або статус 404 із JSON-повідомленням
app.get('/api/pets/:id', (req, res) => {
    try {
        const pets = readPetsData();
        const pet = pets.find(item => String(item.id) === String(req.params.id));

        if (!pet) {
            return res.status(404).json({
                error: 'Тварину не знайдено',
                message: `Запис із id "${req.params.id}" відсутній у локальному каталозі.`
            });
        }

        res.status(200).json(pet);
    } catch (error) {
        console.error('Помилка пошуку за id:', error);
        res.status(500).json({ error: 'Внутрішня помилка сервера' });
    }
});

// Обробка звернень до неіснуючих API-ендпоінтів (повертає 404 JSON замість порожньої відповіді)
app.use('/api', (req, res) => {
    res.status(404).json({
        error: 'Ендпоінт API не знайдено',
        path: req.originalUrl
    });
});

app.listen(PORT, () => {
    console.log(`Сервер запущено: http://localhost:${PORT}`);
    console.log(`Каталог API:       http://localhost:${PORT}/api/pets`);
    console.log(`Випадкова тварина: http://localhost:${PORT}/api/pets/random`);
});