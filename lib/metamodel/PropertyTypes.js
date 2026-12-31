/**
 * The types of a property: the basic types of ArchiMate 3.2 (14.1), and Time, that only the
 * exchange format has.
 *
 * `exchangeType`: the type in the exchange format, that has no integer nor URL. Then the type
 * itself is saved next to it (am:dataType); other tools read a number or a text.
 */
export const PROPERTY_TYPES = [
  { type: 'string', label: 'String', exchangeType: 'string' },
  { type: 'integer', label: 'Integer', exchangeType: 'number' },
  { type: 'real', label: 'Real', exchangeType: 'number' },
  { type: 'boolean', label: 'Boolean', exchangeType: 'boolean' },
  { type: 'currency', label: 'Currency', exchangeType: 'currency' },
  { type: 'date', label: 'Date', exchangeType: 'date' },
  { type: 'time', label: 'Time', exchangeType: 'time' },
  { type: 'url', label: 'URL', exchangeType: 'string' }
];

export const DEFAULT_PROPERTY_TYPE = 'string';

/**
 * How the values are shown (am:format), not how they are saved.
 *
 * A number: the thousands separator, the decimal separator, then the decimals: "#" for the ones
 * of the value, or a "0" for each one, e.g. "# ##0,00" for 1 234,50.
 */
export const DATE_FORMATS = [ 'YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY', 'D MMM YYYY' ];

export const NUMBER_STYLES = [ '0.', '0,', '# ##0,', '#,##0.' ];

export const MAX_DECIMALS = 4;

const NUMBER_FORMAT = /^((?:#[ ,]##)?0[.,])(#|0{0,4})$/;

const DEFAULT_FORMATS = {
  real: '0.#',
  currency: '# ##0,00',
  date: 'YYYY-MM-DD'
};

// what an exchange type means without am:dataType
const DEFAULT_TYPES = { number: 'real' };

/**
 * @param {ModdleElement} [definition] <propertyDefinition>
 *
 * @return {string} one of PROPERTY_TYPES
 */
export function getPropertyType(definition) {
  const exchangeType = definition && definition.type || DEFAULT_PROPERTY_TYPE,
        saved = definition && find(definition.dataType);

  // the exchange type may have been changed by another tool
  if (saved && saved.exchangeType === exchangeType) {
    return saved.type;
  }

  return DEFAULT_TYPES[exchangeType] || exchangeType;
}

/**
 * @param {ModdleElement} [definition] <propertyDefinition>
 *
 * @return {string|undefined} none for a type without format
 */
export function getPropertyFormat(definition) {
  const type = getPropertyType(definition),
        format = definition && definition.format;

  return isPropertyFormat(type, format) ? format : DEFAULT_FORMATS[type];
}

/**
 * The attributes of a <propertyDefinition> of this type.
 *
 * @param {string} type one of PROPERTY_TYPES
 * @param {string} [format] by default, the one of the type
 *
 * @return {{ type: string, dataType: string|undefined, format: string|undefined }}
 */
export function getTypeAttributes(type, format) {
  const { exchangeType } = find(type);

  return {
    type: exchangeType,
    dataType: getPropertyType({ type: exchangeType }) === type ? undefined : type,
    format: format === DEFAULT_FORMATS[type] ? undefined : format
  };
}

export function isPropertyType(type) {
  return !!find(type);
}

/**
 * @param {string} type
 * @param {string} format
 *
 * @return {boolean} whether the values of this type can have this format
 */
export function isPropertyFormat(type, format) {
  if (type === 'date') {
    return DATE_FORMATS.includes(format);
  }

  return hasNumberFormat(type) && NUMBER_FORMAT.test(format);
}

export function hasNumberFormat(type) {
  return type === 'real' || type === 'currency';
}

/**
 * @param {string} [format] by default, the number as it is saved
 *
 * @return {{ style: string, thousands: string, decimal: string, decimals: number|null }}
 *   decimals: null for the ones of the value
 */
export function parseNumberFormat(format = '0.#') {
  const [ , style, decimals ] = NUMBER_FORMAT.exec(format);

  return {
    style,
    thousands: style.length > 2 ? style[1] : '',
    decimal: style.slice(-1),
    decimals: decimals === '#' ? null : decimals.length
  };
}

export function createNumberFormat(style, decimals) {
  return style + (decimals === null ? '#' : '0'.repeat(decimals));
}

function find(type) {
  return PROPERTY_TYPES.find((propertyType) => propertyType.type === type);
}
