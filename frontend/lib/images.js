// Real photographs (not AI-generated) from Unsplash, free to use under the Unsplash licence.
// They are loaded from the Unsplash CDN, so nothing has to be stored in the project.
// To use your own photos instead, drop a file called <key>.jpg into frontend/public/images
// (for example public/images/bakery.jpg) - it is used automatically if the online photo cannot load.
const ids = {
  restaurant: '1758243488328-148e39e5e6b1', // restaurant dining room
  bakery: '1773780413018-5cefe827c029',     // bread in a bakery window
  bread: '1725297952102-ab28892a31ab',      // loaves of bread
  meal: '1706145779556-f2c642db2699',       // plate of rice and vegetables
  produce: '1567306295427-94503f8300d7',    // fresh produce crate
  volunteers: '1599059813005-11265ba4b4ce', // volunteers sorting food donations
  packing: '1628717341663-0007b0ee2597',    // packing food bags at a distribution table
  distribution: '1593113616828-6f22bca04804', // people packing food
  truck: '1593113598332-cd288d649433',      // loading produce boxes
  sharing: '1576867757603-05b134ebc379',    // people sharing a table of food
  friendsMeal: '1528605248644-14dd04022da1', // people eating and talking at a table
  breadHands: '1635627363517-4b7bcb883562', // hands holding a loaf of bread
  baker: '1699782936341-b73f30478271',      // a woman holding bread
  groceries: '1608686207856-001b95cf60ca',  // shopping bags full of groceries
  foodShelf: '1738618141234-1ee52c6475a7',  // shelves stocked with food
};

export function photoSources(key, width = 600) {
  const id = ids[key] || ids.packing;
  return [`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=70`, `/images/${key}.jpg`];
}

// Which photo goes with which food category
export function photoKeyForCategory(category = '') {
  const c = category.toLowerCase();
  if (c.includes('bak')) return 'bakery';
  if (c.includes('meal')) return 'meal';
  if (c.includes('fruit') || c.includes('veg') || c.includes('produce')) return 'produce';
  if (c.includes('dairy')) return 'distribution';
  return 'packing';
}

// Preset cover photos offered on the profile editor
export const COVER_CHOICES = [
  ['restaurant', 'Dining room'], ['bakery', 'Bakery'], ['meal', 'Kitchen'],
  ['volunteers', 'Volunteers'], ['distribution', 'Distribution'], ['truck', 'Delivery'],
];
export const coverUrl = (key, width = 1200) => photoSources(key, width)[0];
