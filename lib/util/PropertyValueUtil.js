import { parseNumberFormat } from '../metamodel/PropertyTypes';

/**
 * The values of the properties. They are saved in one way, whatever their format, for the other
 * tools: 1200.5, true, 1200.50 EUR, 2026-12-30, 14:30. An empty value is always accepted.
 */

export const CURRENCIES = [
  { code: 'EUR', symbol: '€' },
  { code: 'USD', symbol: '$' },
  { code: 'GBP', symbol: '£' },
  { code: 'CHF', symbol: 'CHF' },
  { code: 'JPY', symbol: '¥' }
];

const SAVED_NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i,
      CURRENCY = /^(€|\$|£|¥|[a-z]{3})?\s*([^a-z€$£¥]+?)\s*(€|\$|£|¥|[a-z]{3})?$/i,
      MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];

const ERRORS = {
  integer: 'Enter a whole number.',
  real: 'Enter a number.',
  boolean: 'Yes or no is expected.',
  currency: 'Enter an amount, and a currency code of three letters.',
  date: 'Enter a date.',
  time: 'Enter a time.',
  url: 'Enter an address that starts with http:// or https://.'
};

/**
 * The value to save for a text typed by the user.
 *
 * @param {string} type
 * @param {string} [format]
 * @param {string} text
 *
 * @return {{ value?: string, error?: string }}
 */
export function parseValue(type, format, text) {
  if (type === 'string' || !text.trim()) {
    return { value: type === 'string' ? text : '' };
  }

  const value = parse(type, format, text.trim());

  return value === null ? { error: ERRORS[type] } : { value };
}

/**
 * A saved value, as the user reads it. The one that does not match the type is left as it is.
 *
 * @param {string} type
 * @param {string} [format]
 * @param {string} value
 *
 * @return {{ text: string, error?: string }}
 */
export function formatValue(type, format, value) {
  if (type === 'string') {
    return { text: value };
  }

  const formatted = value.trim() ? show(type, format, value.trim()) : value;

  return formatted === null ? { text: value, error: ERRORS[type] } : { text: formatted };
}

/**
 * The text of the field of a saved value.
 */
export function getFieldText(type, format, value) {
  if (type === 'real' && SAVED_NUMBER.test(value)) {
    return value.replace('.', parseNumberFormat(format).decimal);
  }

  return value;
}

/**
 * @param {string} value e.g. '1200.50 EUR', or '€ 1200' from another tool
 *
 * @return {{ amount: string, code: string|undefined }|null}
 */
export function parseCurrency(value, format) {
  const match = CURRENCY.exec(value.trim());

  if (!match || match[1] && match[3]) {
    return null;
  }

  const amount = parseNumber(match[2], format),
        symbol = match[1] || match[3],
        currency = CURRENCIES.find((other) => other.symbol === symbol);

  return amount === null ? null : { amount, code: currency ? currency.code : symbol && symbol.toUpperCase() };
}

export function getCurrencySymbol(code) {
  const currency = CURRENCIES.find((other) => other.code === code);

  return currency ? currency.symbol : code;
}

// the value of a property just added to an object
export function getInitialValue(type) {
  return type === 'boolean' ? 'false' : '';
}

export function isTrue(value) {
  return value === 'true' || value === '1';
}

function parse(type, format, text) {
  switch (type) {
  case 'integer': {
    const number = text.replace(/\s/g, '');

    return /^[+-]?\d+$/.test(number) ? number.replace('+', '') : null;
  }
  case 'real':
    return parseNumber(text, format);
  case 'currency': {
    const currency = parseCurrency(text, format);

    return currency && [ currency.amount, currency.code ].filter(Boolean).join(' ');
  }
  case 'boolean':
    return /^(true|false|1|0)$/.test(text) ? text : null;
  case 'date':
    return isDate(text) ? text : null;
  case 'time':
    return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?$/.test(text) ? text : null;
  case 'url':
    return isWebAddress(text) ? text : null;
  default:
    return text;
  }
}

function show(type, format, value) {
  if (type === 'real') {
    return SAVED_NUMBER.test(value) ? formatNumber(value, format) : null;
  }

  if (type === 'currency') {
    const currency = parseCurrency(value);

    return currency && [
      formatNumber(currency.amount, format),
      currency.code && getCurrencySymbol(currency.code)
    ].filter(Boolean).join('\u00a0');
  }

  if (type === 'date') {
    return isDate(value) ? formatDate(value, format) : null;
  }

  return parse(type, format, value);
}

// "1 200,50", "1200.5" or "1,200.50": the last separator is the decimal one, except in a format
// whose thousands are separated by commas
function parseNumber(text, format) {
  let number = text.replace(/\s/g, '');

  const isGrouped = parseNumberFormat(format).thousands === ',' && /^[+-]?\d{1,3}(,\d{3})+$/.test(number),
        decimalIndex = Math.max(number.lastIndexOf(','), number.lastIndexOf('.'));

  if (isGrouped) {
    number = number.replace(/,/g, '');
  } else if (number.includes(',') && number.includes('.')) {
    const integer = number.slice(0, decimalIndex);

    // the other separator, every three digits
    if (!/^[+-]?\d{1,3}([.,]\d{3})+$/.test(integer)) {
      return null;
    }

    number = integer.replace(/[.,]/g, '') + '.' + number.slice(decimalIndex + 1);
  } else {
    number = number.replace(',', '.');
  }

  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(number)) {
    return null;
  }

  return number.replace('+', '').replace(/\.$/, '').replace(/^(-?)\./, (match, sign) => sign + '0.');
}

function formatNumber(value, format) {
  const { thousands, decimal, decimals } = parseNumberFormat(format);

  if (/e/i.test(value)) {
    return value;
  }

  const [ integer, fraction ] = (decimals === null ? value : Number(value).toFixed(decimals)).split('.'),
        separator = thousands === ' ' ? '\u00a0' : thousands;

  return integer.replace(/\B(?=(\d{3})+$)/g, separator) + (fraction ? decimal + fraction : '');
}

function isDate(text) {
  const match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text);

  if (!match) {
    return false;
  }

  const date = new Date(text + 'T00:00:00Z');

  // not February 30
  return !isNaN(date) && date.toISOString().slice(0, 10) === text;
}

function formatDate(value, format) {
  const [ year, month, day ] = value.split('-');

  return {
    'DD/MM/YYYY': `${ day }/${ month }/${ year }`,
    'MM/DD/YYYY': `${ month }/${ day }/${ year }`,
    'D MMM YYYY': `${ Number(day) } ${ MONTHS[month - 1] } ${ year }`
  }[format] || value;
}

// a link is only made for a web address: never for javascript: or file:
function isWebAddress(text) {
  if (!/^https?:\/\/\S+$/i.test(text)) {
    return false;
  }

  try {
    return !!new URL(text).hostname;
  } catch (error) {
    return false;
  }
}
