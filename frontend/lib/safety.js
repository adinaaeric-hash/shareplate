// Food safety choices (the same lists the server accepts)
export const ALLERGENS = ['Nuts', 'Dairy', 'Gluten', 'Eggs', 'Soy', 'Seafood', 'Sesame'];
export const PACKAGING = ['Sealed packs', 'Covered trays', 'Open containers', 'Loose items'];

// "Nuts, Dairy" <-> ['Nuts', 'Dairy']
export const toList = (value) => (value || '').split(',').map((v) => v.trim()).filter(Boolean);
export const toText = (list) => list.join(', ');
