// Form checks. They follow the same rules as the server (backend/app/validators.py), so people see
// a clear message next to the box before anything is sent. The server still checks everything again.
//
// Every check returns '' when the value is fine, or a message. Checks that also tidy the value
// (phone numbers) return { value, error }.

export const CATEGORIES = ['Bakery', 'Meals', 'Fruits and Vegetables', 'Dairy', 'Dessert', 'Packaged Food', 'Other'];
export const DONOR_TYPES = [
  ['RESTAURANT', 'Restaurant'], ['BAKERY', 'Bakery'], ['CATERER', 'Caterer'], ['EVENT_ORGANIZER', 'Event organizer'],
  ['GROCERY', 'Grocery store'], ['HOTEL', 'Hotel'], ['INDIVIDUAL', 'Individual'], ['OTHER', 'Other'],
];

const TAG = /<\s*\/?\s*[A-Za-z!]/;
const tidy = (v) => (v ?? '').toString().replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- generic text
export function checkText(value, label, { required = true, min = 1, max = 250, multiline = false } = {}) {
  const raw = (value ?? '').toString();
  const v = multiline ? raw.trim() : tidy(raw);
  if (!v) return required ? `${label} is required.` : '';
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(v)) return `${label} contains characters that are not allowed.`;
  if (TAG.test(v)) return `${label} cannot contain HTML tags.`;
  if (v.length < min) return `${label} must be at least ${min} characters.`;
  if (v.length > max) return `${label} must be at most ${max} characters.`;
  return '';
}

export function checkName(value, label = 'Name', { max = 100 } = {}) {
  const problem = checkText(value, label, { min: 2, max });
  if (problem) return problem;
  const v = tidy(value);
  if ((v.match(/\p{L}/gu) || []).length < 2) return `${label} must contain at least 2 letters.`;
  if (!/^[\p{L}\p{N} .'’&,()\-/]+$/u.test(v)) return `${label} can only contain letters, numbers, spaces and . ' - & , ( ) /`;
  return '';
}

export function checkAddress(value, label = 'Address', { required = false } = {}) {
  const v = tidy(value);
  if (!v) return required ? `${label} is required.` : '';
  const problem = checkText(v, label, { min: 5, max: 250 });
  if (problem) return problem;
  if (!/\p{L}/u.test(v)) return `${label} must include a street, area or city name.`;
  return '';
}

export function checkReason(value, { required = true, min = 5 } = {}) {
  const v = tidy(value);
  if (!v) return required ? 'Please write a reason.' : '';
  return checkText(v, 'Reason', { min, max: 250 });
}

export function checkRegistrationNo(value, { required = false } = {}) {
  const v = tidy(value);
  if (!v) return required ? 'Registration number is required.' : '';
  if (v.length < 3) return 'Registration number must be at least 3 characters.';
  if (v.length > 50) return 'Registration number must be at most 50 characters.';
  if (!/^[A-Za-z0-9][A-Za-z0-9 ./-]*$/.test(v)) return 'Registration number can only contain letters, numbers, spaces and - / .';
  return '';
}

export function checkUrl(value, label = 'Website', max = 150) {
  const v = tidy(value);
  if (!v) return '';
  if (v.length > max) return `${label} must be at most ${max} characters.`;
  let url;
  try { url = new URL(v); } catch (e) { return `${label} must start with http:// or https://`; }
  if (!/^https?:$/.test(url.protocol) || /\s/.test(v)) return `${label} must start with http:// or https://`;
  if (!url.hostname.includes('.') || url.hostname.endsWith('.') || url.hostname.includes('..')) return `${label} does not look like a real web address.`;
  return '';
}

// ---------------------------------------------------------------- email
const TYPOS = {
  'gail.com': 'gmail.com', 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com', 'gmil.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
};

export function checkEmail(value, { hints = true } = {}) {
  const v = (value ?? '').toString().trim().toLowerCase();
  if (!v) return 'Email address is required.';
  const nice = 'Please enter a valid email address, like name@example.com.';
  if (v.length > 254 || (v.match(/@/g) || []).length !== 1 || /\s/.test(v)) return nice;
  const [local, domain] = v.split('@');
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')
      || !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return nice;
  const parts = domain.split('.');
  if (parts.length < 2 || !parts.every((p) => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(p))) return nice;
  if (!/^[A-Za-z]{2,}$/.test(parts[parts.length - 1])) return nice;
  if (hints && TYPOS[domain]) return `Did you mean ${local}@${TYPOS[domain]}? Please check the spelling of your email.`;
  return '';
}

// ---------------------------------------------------------------- phone
// Accepts 0300 1234567, +92 300 1234567, 051 1234567 and other countries (+44 ...). Returns { value, error }.
export function checkPhone(raw, { required = true } = {}) {
  const input = (raw ?? '').toString().trim();
  const bad = (error) => ({ error, value: input });
  if (!input) return required ? bad('Phone number is required.') : { value: '', error: '' };
  if (!/^[+\d\s\-().]+$/.test(input)) return bad('Phone number can only contain digits, spaces and + - ( ).');
  if (input.slice(1).includes('+')) return bad('The + sign can only be at the start of a phone number.');
  let plus = input.startsWith('+');
  let digits = input.replace(/\D/g, '');
  if (!plus && digits.startsWith('00')) { digits = digits.slice(2); plus = true; }
  if (new Set(digits).size === 1) return bad('That phone number does not look real. Please check it.');

  let national;
  if (plus) {
    if (digits.startsWith('92')) national = digits.slice(2);
    else {
      if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) return bad('Please enter a full international number, like +44 20 7946 0958.');
      return { value: `+${digits}`, error: '' };
    }
  } else if (digits.startsWith('0')) national = digits.slice(1);
  else if (digits.startsWith('92') && digits.length === 12) national = digits.slice(2);
  else return bad('Phone number must start with 0 (for example 0300 1234567) or with +92.');

  if (national.startsWith('0')) national = national.slice(1);
  if (!national) return bad('Please enter the full phone number.');
  if (national[0] === '3') {
    if (national.length !== 10) return bad('A mobile number has 11 digits, like 0300 1234567.');
    if (!'01234'.includes(national[1])) return bad('Mobile numbers start with 0300 to 0349. Please check the number.');
    if (new Set(national.slice(3)).size === 1) return bad('That phone number does not look real. Please check it.');
    return { value: `0${national.slice(0, 3)}-${national.slice(3)}`, error: '' };
  }
  if (![9, 10].includes(national.length) || national[0] === '0') {
    return bad('Please include the area code for a landline, like 051 1234567, or enter a mobile number like 0300 1234567.');
  }
  return { value: `0${national}`, error: '' };
}
export const phoneError = (value, opts) => checkPhone(value, opts).error;
// keeps only the characters a phone number can have while the person types
export const sanitizePhone = (v) => (v || '').replace(/[^\d+\s\-().]/g, '').slice(0, 20);

// ---------------------------------------------------------------- password
const COMMON = new Set(['password', 'password1', 'password12', 'password123', 'passw0rd', 'p@ssw0rd', 'p@ssword1',
  '12345678', '123456789', '1234567890', '123123123', '11111111', '00000000', 'qwerty123', 'qwertyui', 'qwertyuiop',
  'iloveyou', 'iloveyou1', 'abc12345', 'abcd1234', 'admin123', 'administrator', 'welcome1', 'welcome123', 'letmein1',
  'letmein123', 'monkey123', 'dragon123', 'football1', 'pakistan1', 'pakistan123', 'shareplate', 'shareplate1',
  'shareplate123']);

export function checkPassword(value, { label = 'Password', email = '', name = '' } = {}) {
  const v = value ?? '';
  if (!v) return `${label} is required.`;
  if (v.length < 8) return `${label} must be at least 8 characters.`;
  if (new TextEncoder().encode(v).length > 72) return `${label} is too long (maximum 72 characters).`;
  if (!v.trim()) return `${label} cannot be only spaces.`;
  if (!/\p{L}/u.test(v) || !/\p{N}/u.test(v)) return `${label} must include at least one letter and one number.`;
  const lower = v.toLowerCase();
  if (COMMON.has(lower)) return 'That password is too common. Please choose a harder one.';
  if (new Set(lower).size < 3) return 'That password is too simple. Please mix more characters.';
  const mail = (email || '').trim().toLowerCase();
  const local = mail.split('@')[0];
  if (mail && (lower === mail || (local.length >= 4 && lower.includes(local)))) return 'Your password should not contain your email address.';
  const squashed = (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (squashed.length >= 4 && lower.replace(/[^a-z0-9]/g, '').includes(squashed)) return 'Your password should not contain your name.';
  return '';
}

// 0-4 for the strength bar next to a new password
export function passwordStrength(value) {
  const v = value || '';
  if (!v) return { score: 0, label: '' };
  let score = 0;
  if (v.length >= 8) score += 1;
  if (v.length >= 12) score += 1;
  if (/\p{Ll}/u.test(v) && /\p{Lu}/u.test(v)) score += 1;
  if (/\p{N}/u.test(v) && /\p{L}/u.test(v)) score += 1;
  if (/[^\p{L}\p{N}\s]/u.test(v)) score += 1;
  if (v.length < 8 || COMMON.has(v.toLowerCase())) score = Math.min(score, 1);
  score = Math.min(score, 4);
  return { score, label: ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][score] };
}

// ---------------------------------------------------------------- numbers and places
export function checkInt(value, label, { min = 1, max = 100000, required = false } = {}) {
  const v = (value ?? '').toString().trim();
  if (!v) return required ? `${label} is required.` : '';
  if (!/^\d+$/.test(v)) return `${label} must be a whole number.`;
  const n = Number(v);
  if (n < min || n > max) return `${label} must be between ${min} and ${max}.`;
  return '';
}

// keeps digits only (for whole-number boxes) and for decimal boxes digits, one minus and a dot
export const sanitizeInt = (v) => (v || '').replace(/\D/g, '').slice(0, 7);
export const sanitizeDecimal = (v) => (v || '').replace(/[^\d.-]/g, '').slice(0, 12);
// stops e, +, - and . being typed into a whole-number box
export const blockNonInteger = (e) => { if (['e', 'E', '+', '-', '.', ','].includes(e.key)) e.preventDefault(); };

// returns { latitude: '', longitude: '' } messages
export function checkCoordinates(latitude, longitude) {
  const out = { latitude: '', longitude: '' };
  const parse = (raw, label, lo, hi) => {
    const v = (raw ?? '').toString().trim();
    if (!v) return { empty: true };
    if (!/^-?\d+(\.\d+)?$/.test(v)) return { error: `${label} must be a number, like 33.7215.` };
    const n = Number(v);
    if (n < lo || n > hi) return { error: `${label} must be between ${lo} and ${hi}.` };
    return {};
  };
  const lat = parse(latitude, 'Latitude', -90, 90);
  const lon = parse(longitude, 'Longitude', -180, 180);
  if (lat.error) out.latitude = lat.error;
  if (lon.error) out.longitude = lon.error;
  if (!lat.error && !lon.error) {
    if (lat.empty && !lon.empty) out.latitude = 'Please give both latitude and longitude, or leave both empty.';
    if (lon.empty && !lat.empty) out.longitude = 'Please give both latitude and longitude, or leave both empty.';
  }
  return out;
}

// ---------------------------------------------------------------- listing times
const MAX_SHELF_HOURS = 72;
const MAX_AGE_HOURS = 48;
const MIN_PICKUP_MINUTES = 15;
const SKEW_MINUTES = 30;
const MIN = 60000;
const HOUR = 3600000;

// `prepared` and `expires` are the values of datetime-local boxes. Returns { prepared_at, expires_at } messages.
export function checkListingTimes(prepared, expires, { creating = true } = {}) {
  const out = { prepared_at: '', expires_at: '' };
  if (!prepared) out.prepared_at = 'Prepared time is required.';
  if (!expires) out.expires_at = 'Expiry time is required.';
  if (!prepared || !expires) return out;
  const p = new Date(prepared).getTime();
  const e = new Date(expires).getTime();
  const now = Date.now();
  if (Number.isNaN(p)) out.prepared_at = 'Please enter a valid prepared time.';
  if (Number.isNaN(e)) out.expires_at = 'Please enter a valid expiry time.';
  if (out.prepared_at || out.expires_at) return out;
  if (p > now + SKEW_MINUTES * MIN) out.prepared_at = 'Prepared time cannot be in the future.';
  else if (creating && p < now - MAX_AGE_HOURS * HOUR) out.prepared_at = `Food prepared more than ${MAX_AGE_HOURS} hours ago cannot be shared.`;
  if (e <= p) out.expires_at = 'Expiry time must be later than preparation time.';
  else if (e - p > MAX_SHELF_HOURS * HOUR) out.expires_at = `Food can be listed for at most ${MAX_SHELF_HOURS} hours after it was prepared.`;
  else if (e <= now) out.expires_at = 'Expiry time is already in the past.';
  else if (creating && e < now + MIN_PICKUP_MINUTES * MIN) out.expires_at = `Expiry time must be at least ${MIN_PICKUP_MINUTES} minutes from now so an NGO can collect the food.`;
  return out;
}

// value for the min/max of a datetime-local box, in the browser's own time
export function localStamp(date) {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
}

// ---------------------------------------------------------------- helpers for the forms
export const firstError = (errors) => Object.keys(errors).find((k) => errors[k]);
export const clean = (errors) => Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
