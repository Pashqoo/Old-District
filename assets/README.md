# Автомобили

Для ВАЗ, ЗАЗ и ЗИЛ использованы локальные копии из проекта владельца. Авторы, ссылки и лицензия взяты из поля `asset.extras` исходных GLB и сохранены в подготовленных файлах.

- [VAZ 2101](https://sketchfab.com/3d-models/vaz-2101-95d34f63b5b14e2197fd41383776e031) — [Javkal](https://sketchfab.com/Javkal), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Исходный файл `vaz_2101.glb` весил 896 572 байта, [vaz.glb](vaz.glb) весит 754 608 байт. Положение деталей зафиксировано по скелету, скелет удалён.
- [Zaz](https://sketchfab.com/3d-models/zaz-0e8d8c14389c4a10b38a7a604f925d6b) — [blender aboba](https://sketchfab.com/faffdf), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Исходный файл весил 7 141 520 байт, [zaz.glb](zaz.glb) весит 1 538 188 байт. Удалены дубли и детали под днищем. Текстуры уменьшены до 1024 пикселей по длинной стороне или меньше и сохранены в WebP. В названиях материалов есть SnowdropEscape. Перед публичным распространением проверьте происхождение этих материалов отдельно.
- [ZIL_130_lowpoly](https://sketchfab.com/3d-models/zil-130-lowpoly-0deb9810bebe4991a36dd5436feca4f5) — [T 150](https://sketchfab.com/babicevstasik), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Исходный файл `zil_130_lowpoly.glb` весил 5 845 728 байт, [zil.glb](zil.glb) весит 2 251 636 байт. Текстуры уменьшены до 512 пикселей по длинной стороне или меньше и сохранены в WebP. Колёса выделены в отдельные группы.

- [УАЗ-452](uaz.glb) — оригинальная модель Old District, создана для игры по пропорциям реального микроавтобуса. Экспортирована сразу в GLB, 889 912 байт. У кузова и салона раздельные материалы, колёса закреплены на четырёх ступицах. Внешние модели и текстуры для УАЗа не использованы. Распространяется на условиях самого проекта.

- [Провинциальная маршрутка | Такси | Газель](https://sketchfab.com/3d-models/a89fcdd05e79470caf0c8b39dcf58fce) — [yakub (vyimer2008)](https://sketchfab.com/vyimer2008), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Копия исходной модели в Objaverse](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-084/a89fcdd05e79470caf0c8b39dcf58fce.glb) весит 4 055 352 байта. В [gazelle.glb](gazelle.glb) удалён участок дороги, выделены колёса, исправлена развёртка части надписей, скорректированы масштаб и материалы. В игре добавлены таблички маршрута № 7, свет и номера. Сохранены исходная текстура и метаданные авторства.

- [BMW E34 (Low-poly)](https://sketchfab.com/3d-models/low-poly-bmw-e34-free-download-1baa016f2c814cd7ace8ea86a927fa4a) — [KrStolorz](https://sketchfab.com/KrStolorz). Использована [архивная версия Objaverse](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-013/1baa016f2c814cd7ace8ea86a927fa4a.glb) с лицензией [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) в исходном GLB. На текущей странице Sketchfab условия отличаются. В [bmw.glb](bmw.glb) зафиксирована исходная поза кузова, изменены окраска и стёкла, выделены колёса, скорректированы масштаб и ориентация.
- [Иж Юпитер 5](https://sketchfab.com/3d-models/5-f8adcf0d024346e1b78796fdd9490d54) — [jorch960](https://sketchfab.com/jorch960), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Копия в Objaverse](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-146/f8adcf0d024346e1b78796fdd9490d54.glb). Для [izh.glb](izh.glb) упрощена геометрия, настроены материалы, масштаб, ориентация и высота колеса коляски.

- [Audi 80 III](https://sketchfab.com/3d-models/audi-80-iii-59c2a1dbf9384937948fc9227c9cf79b) — niev (Nieve5677), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Исходный GLB](https://vieksniai.com/world/car/audi80.glb) из [Viekšniai: The Game](https://vieksniai.com/) весит 2 676 560 байт. В [audi.glb](audi.glb) удалены дальняя копия кузова и исходные номера, изменены ориентация, центры вращения колёс и окраска. Для уменьшения размера координаты и нормали квантованы. Файл занимает 1 500 332 байта. В игре добавлены местные номера и управление светом штатных фар и фонарей.

Все восемь моделей подготовлены для Old District. Масштаб задан в метрах по длине из [описания машин](../world/quarter.ts), нос направлен вдоль −Z, центр основания находится в начале координат. У автомобилей четыре дочерних узла WheelFrontLeft, WheelFrontRight, WheelRearLeft и WheelRearRight вращаются вокруг центра ступицы. У мотоцикла три узла WheelFront, WheelRear и WheelSide. Высота ступицы над землёй равна радиусу качения.

[Клиент](../apps/web/vehicles.ts) создаёт дополнительные варианты окраски ВАЗ и ЗАЗ, а также знак такси на крыше ВАЗ. Для [служебных машин](../apps/web/service.ts) клиент меняет цвет кузова копии ВАЗ, рисует надписи и добавляет маячки к ВАЗ и УАЗ. [Окраска УАЗа](../apps/web/van.ts) и матовые стёкла скорой используют общую модель.

При распространении сохраняйте авторство, ссылки на оригиналы, лицензию и указание на изменения. В игре эти сведения доступны через кнопку «?» в разделе управления.

## Фототекстуры улиц

Материалы [Poly Haven](https://polyhaven.com/license) под [CC0](https://creativecommons.org/publicdomain/zero/1.0/) разрешают изменение и распространение, включая поставку с игрой. Указание авторов добровольное. Источники — карты цвета Diffuse 1K в JPEG. В игру включены локальные копии WebP.

- [Asphalt 04](https://polyhaven.com/a/asphalt_04) — Sergej Majboroda и Jenelle van Heerden. Асфальт, 880 083 → [51 402 байта](asphalt_04.webp), 512 × 512.
- [Concrete Pavement 02](https://polyhaven.com/a/concrete_pavement_02) — Charlotte Baglioni. Плиты тротуара, 1 052 909 → [140 458 байт](concrete_pavement_02.webp), 768 × 768.
- [Concrete Wall 006](https://polyhaven.com/a/concrete_wall_006) — Charlotte Baglioni и Dario Barresi. Фасады и ступени, 769 415 → [56 130 байт](concrete_wall_006.webp), 768 × 768.
- [Forest Leaves 02](https://polyhaven.com/a/forest_leaves_02) — Rob Tuytel. Осенний покров, 437 891 → [199 820 байт](forest_leaves_02.webp), 768 × 768.
- [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) — Rob Tuytel. Створки гаражей, 395 923 → [6 764 байта](blue_metal_plate.webp), 512 × 512.

## Звуки квартала

Записи с Freesound опубликованы под [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Их можно изменять и распространять с игрой, указание авторства добровольное. Размеры указаны для исходной MP3-копии высокого качества и файла в игре. Из записей вырезаны фрагменты, убран гул ниже 40 Гц, настроена громкость, концы сведены с перекрытием в одну секунду. Формат в игре — MP3, 32 кГц.

- [Night city rumble](https://freesound.org/people/TRP/sounds/572530/) — TRP, дальний транспорт, 4 619 136 → [265 293 байта](street.mp3), 22 с, стерео.
- [Steady rain in Zeist](https://freesound.org/people/hz37/sounds/393728/) — hz37, дождь, 1 847 328 → [281 277 байт](rain.mp3), 20 с, стерео.
- [Suburban Birds](https://freesound.org/people/gaetanh/sounds/393866/) — gaetanh, птицы, 774 942 → [224 685 байт](birds.mp3), 28 с, моно.
