const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_FILE = path.join(__dirname, 'data', 'pets.json');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const ALLOWED_SPECIES = ['Кіт', 'Собака', 'Риба'];
const ALLOWED_SIZES = ['Малий', 'Середній', 'Великий'];
const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|gif|webp|avif|svg)(\?.*)?$/i;

const LEGACY_PHOTO_MAP = {
    'assets/img/big%20cat.jpg': 'assets/img/big-cat.jpg',
    'assets/img/big cat.jpg': 'assets/img/big-cat.jpg',
    'assets/img/gold%20ret.jpg': 'assets/img/gold-ret.jpg',
    'assets/img/gold ret.jpg': 'assets/img/gold-ret.jpg'
};

app.disable('x-powered-by');

app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
        'Content-Security-Policy',
        [
            "default-src 'self'",
            "script-src 'self' https://cdn.jsdelivr.net",
            "style-src 'self'",
            "img-src 'self' https: http:",
            "connect-src 'self'",
            "font-src 'self'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'"
        ].join('; ')
    );
    next();
});

app.use(express.json());

app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({ error: 'Некоректний формат JSON у тілі запиту.' });
    }
    next(err);
});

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
    return Object.prototype.hasOwnProperty.call(LEGACY_PHOTO_MAP, trimmed)
        ? LEGACY_PHOTO_MAP[trimmed]
        : trimmed;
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

function validatePetPayload(body) {
    const errors = [];

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { valid: false, errors: ['Тіло запиту має бути JSON-об’єктом.'] };
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const species = typeof body.species === 'string' ? body.species.trim() : '';
    const size = typeof (body.size ?? body.badgeText) === 'string'
        ? (body.size ?? body.badgeText).trim()
        : '';
    const ageYears = Number(body.ageYears);
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const rawPhoto = typeof body.photoUrl === 'string' ? migrateLegacyPhotoUrl(body.photoUrl) : '';

    if (name.length === 0 || name.length > 100) {
        errors.push('Поле name є обов’язковим (від 1 до 100 символів).');
    }
    if (!ALLOWED_SPECIES.includes(species)) {
        errors.push(`Поле species має бути одним із: ${ALLOWED_SPECIES.join(', ')}.`);
    }
    if (!ALLOWED_SIZES.includes(size)) {
        errors.push(`Поле size має бути одним із: ${ALLOWED_SIZES.join(', ')}.`);
    }
    if (body.ageYears === '' || body.ageYears === null || body.ageYears === undefined || !Number.isFinite(ageYears) || ageYears < 0 || ageYears > 50) {
        errors.push('Поле ageYears має бути числом від 0 до 50.');
    }
    if (notes.length === 0 || notes.length > 500) {
        errors.push('Поле notes є обов’язковим (від 1 до 500 символів).');
    }
    if (rawPhoto !== '' && !isValidImageUrl(rawPhoto)) {
        errors.push('Поле photoUrl має бути валідним URL зображення (http/https або assets/img/*).');
    }

    if (errors.length > 0) {
        return { valid: false, errors };
    }

    return {
        valid: true,
        pet: {
            id: Date.now(),
            name,
            species,
            ageYears,
            badgeText: size,
            badgeClass: getBadgeClassBySize(size),
            photoUrl: rawPhoto || getDefaultImageBySpecies(species),
            notes
        }
    };
}

function readPetsData() {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
}

function writePetsData(pets) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(pets, null, 2), 'utf-8');
}

app.use(express.static(PUBLIC_DIR, { dotfiles: 'ignore' }));

app.get('/api/pets', (req, res) => {
    try {
        const pets = readPetsData();
        res.status(200).json(pets);
    } catch (error) {
        console.error('Помилка читання pets.json:', error);
        res.status(500).json({ error: 'Не вдалося зчитати каталог тварин на сервері.' });
    }
});

app.get('/api/pets/random', (req, res) => {
    try {
        const pets = readPetsData();
        if (!Array.isArray(pets) || pets.length === 0) {
            return res.status(404).json({ error: 'Каталог тварин порожній.' });
        }
        const randomIndex = Math.floor(Math.random() * pets.length);
        res.status(200).json(pets[randomIndex]);
    } catch (error) {
        console.error('Помилка вибору випадкової тварини:', error);
        res.status(500).json({ error: 'Помилка сервера під час вибору випадкової тварини.' });
    }
});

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
        res.status(500).json({ error: 'Внутрішня помилка сервера.' });
    }
});

app.post('/api/pets', (req, res) => {
    const validation = validatePetPayload(req.body);
    if (!validation.valid) {
        return res.status(400).json({
            error: 'Помилка валідації даних',
            details: validation.errors
        });
    }

    try {
        const pets = readPetsData();
        pets.push(validation.pet);
        writePetsData(pets);
        res.status(201).json(validation.pet);
    } catch (error) {
        console.error('Помилка збереження у pets.json:', error);
        res.status(500).json({ error: 'Не вдалося зберегти запис на сервері.' });
    }
});

app.delete('/api/pets/:id', (req, res) => {
    const targetId = String(req.params.id || '').trim();
    if (!targetId) {
        return res.status(400).json({ error: 'Некоректний ідентифікатор запису.' });
    }

    try {
        const pets = readPetsData();
        const index = pets.findIndex(item => String(item.id) === targetId);

        if (index === -1) {
            return res.status(404).json({
                error: 'Тварину не знайдено',
                message: `Запис із id "${targetId}" відсутній у локальному каталозі.`
            });
        }

        const [deletedPet] = pets.splice(index, 1);
        writePetsData(pets);
        res.status(200).json({ deleted: true, id: deletedPet.id });
    } catch (error) {
        console.error('Помилка видалення з pets.json:', error);
        res.status(500).json({ error: 'Не вдалося видалити запис на сервері.' });
    }
});

app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Ендпоінт API не знайдено', path: req.originalUrl });
});

app.listen(PORT, () => {
    console.log(`Сервер запущено: http://localhost:${PORT}`);
    console.log(`Статика роздається лише з: ${PUBLIC_DIR}`);
    console.log(`API каталогу: http://localhost:${PORT}/api/pets`);
});