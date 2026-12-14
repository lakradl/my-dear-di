const prints = [
  [
    '01',
    1089,
    1444,
    'Lavender days',
    'A close portrait of Di wearing lavender with a white neckline and silver earrings.',
  ],
  [
    '02',
    1080,
    1148,
    'Dressed in sunshine',
    'Di seated outside in a golden sari and red blouse, resting her chin on her hand.',
  ],
  [
    '06',
    1080,
    1080,
    'Among the blossoms',
    'Di wearing a pale floral outfit beside a wooden railing and flowering branches.',
  ],
  [
    '03',
    540,
    675,
    'A touch of red',
    'A close portrait in red lace, with one hand brushing back her hair.',
  ],
  [
    '05',
    1080,
    1080,
    'Evening shimmer',
    'A portrait framed by dark hair, a sequined top and a pale blue scarf.',
  ],
  [
    '07',
    732,
    732,
    'That familiar smile',
    'Di smiling softly in a coral top, her dark hair loose over one shoulder.',
  ],
  [
    '08',
    1080,
    1080,
    'The golden sari',
    'A full-length portrait in a golden sari beside a sunlit wooden fence.',
  ],
  [
    '09',
    719,
    853,
    'By the roadside',
    'Di in a lime-green tunic and white trousers beside a striped roadside barrier.',
  ],
  [
    '10',
    1080,
    1440,
    'The green lane',
    'Di in a pink patterned outfit on a lane surrounded by green trees.',
  ],
  [
    '11',
    959,
    1199,
    'On the steps',
    'Di in a dark sari with a silver border, standing on terracotta steps.',
  ],
  ['12', 1080, 1080, 'A rosy moment', 'Di looking down in a bright pink top.'],
  [
    '13',
    1080,
    1080,
    'Soft blue',
    'A portrait in a pale blue button-down shirt against a soft gray background.',
  ],
  ['14', 1080, 1080, 'Under the gazebo', 'Di resting her cheek on her hand beneath a wooden gazebo.'],
  [
    '15',
    1080,
    1080,
    'Silver lining',
    'A close portrait with a silver earring, sequins and a blue scarf.',
  ],
  ['16', 720, 882, 'A quiet gaze', 'A softly lit close-up with dark hair and a pale floral sleeve.'],
  [
    '17',
    1080,
    1080,
    'The sunny seat',
    'Di sitting on a wooden bench outdoors in a yellow sari and red blouse.',
  ],
  ['18', 841, 841, 'In the leaves', 'A portrait in pink, framed by leaves and warm light.'],
  ['19', 918, 1148, 'A playful frame', 'A black-and-white portrait with a playful red horn filter.'],
  [
    '20',
    1080,
    1080,
    'The flower walk',
    'Di standing in a white floral tunic under a flowering wooden pergola.',
  ],
  ['21', 1080, 1080, 'A coral smile', 'A smiling portrait with loose hair and a soft coral top.'],
  ['23', 612, 612, 'Close to you', 'A close-up portrait with a small bindi and a red outfit.'],
  ['24', 1080, 1081, 'Pretty in pink', 'Di in a vivid pink blouse with her eyes turned downward.'],
  [
    '04',
    1080,
    1080,
    'A quiet afternoon',
    'Di leaning on a wooden railing in a pink and white top beneath a gazebo.',
  ],
  [
    '22',
    1080,
    1441,
    'Soft evening light',
    'Di wearing a mauve scarf on a leafy path in warm evening light.',
  ],
];

export const pad = (value) => String(value).padStart(2, '0');
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const wrap = (value, length) => ((value % length) + length) % length;
export const photos = prints.map(([file, width, height, title, alt], index) => ({
  src: `./images/${file}.webp`,
  preview: `./images/prints/${file}.webp`,
  width,
  height,
  title,
  alt,
  number: pad(index + 1),
}));
export const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
export const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
export const byId = (id) => document.getElementById(id);

export function makeImage(photo, loading = 'lazy', smallPrint = false) {
  const image = document.createElement('img');
  image.alt = photo.alt;
  image.width = photo.width;
  image.height = photo.height;
  image.loading = loading;
  image.decoding = 'async';
  image.draggable = false;
  image.src = smallPrint ? photo.preview : photo.src;
  return image;
}
