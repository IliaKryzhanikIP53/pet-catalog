# Animal Catalog 
Educational project for the "Web Application Programming" course.

## Безпека клієнтського застосунку 

Під час аудиту безпеки SPA-застосунку виконано такі перевірки та виправлення:

1. **Усунення XSS-вразливостей:**
    - Виявлено пряму інтерполяцію користувацького поля `notes` (а також `name`, `species`, `id`) через `innerHTML` у функції перегляду картки тварини `renderPetDetailsView()`, а також підстановку параметрів URL-хешу (`speciesName`, `invalidPath`) через `innerHTML` у `renderSpeciesView()` та `renderNotFoundView()`.
    - Усі зазначені подання переписано на безпечне створення DOM-вузлів (`document.createElement`) із виведенням тексту через `textContent`, а для службових повідомлень додано функцію `escapeHtml()`.
2. **Валідація даних у `localStorage` та `IndexedDB`:**
    - Перевірено вміст `localStorage` (`pets_catalog_v1`, `pets_migrated_to_idb_v1`) та `IndexedDB` (`PetCatalogDB`): чутливих персональних даних, паролів чи токенів немає.
    - Додано функцію `isValidImageUrl()` / `sanitizePhotoUrl()`, яка перевіряє протокол (`https:`/`http:` або локальний шлях `assets/img/*`) та розширення файлу зображення перед збереженням `photoUrl` у сховище та перед підстановкою в `img.src`.
3. **Захист секретів і HTTPS:**
    - У коді відсутні захардкоджені ключі доступу чи паролі. Для публікації застосунку обрано розгортання з обов'язковим **HTTPS за замовчуванням** (GitHub Pages / Render).