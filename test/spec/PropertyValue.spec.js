import { describe, it, expect } from 'vitest';

import { getPropertyFormat, getPropertyType, getTypeAttributes, isPropertyFormat } from '../../lib/metamodel/PropertyTypes';
import { formatValue, getFieldText, parseValue } from '../../lib/util/PropertyValueUtil';

// a non-breaking space is not seen in a test
const show = (type, format, value) => {
  const { text, error } = formatValue(type, format, value);

  return error ? 'error' : text.replace(/\u00a0/g, ' ');
};

const parse = (type, text, format) => {
  const { value, error } = parseValue(type, format, text);

  return error ? 'error' : value;
};

describe('values of the properties', () => {

  it('checks the text typed for each type', () => {
    expect([ ' a ', '' ].map(text => parse('string', text))).toEqual([ ' a ', '' ]);
    expect([ '12', '-3', '1 200', '+5', '1.5', 'a', ' ' ].map(text => parse('integer', text)))
      .toEqual([ '12', '-3', '1200', '5', 'error', 'error', '' ]);
    expect([ '1,5', '1 200.50', '1,200.50', '1.200,50', '.5', '-,5', '5.', '1,2,3', '1.2.3', '12,34.5', 'a', '1e3' ]
      .map(text => parse('real', text)))
      .toEqual([ '1.5', '1200.50', '1200.50', '1200.50', '0.5', '-0.5', '5', 'error', 'error', 'error', 'error', 'error' ]);
    expect([ '1200,5 EUR', '800 usd', '$ 12', '12 €', '12 EURO', '12 ?', 'EUR', '€ 12 $' ].map(text => parse('currency', text)))
      .toEqual([ '1200.5 EUR', '800 USD', '12 USD', '12 EUR', 'error', 'error', 'error', 'error' ]);
    expect([ '2026-12-30', '2026-02-30', '30/12/2026' ].map(text => parse('date', text)))
      .toEqual([ '2026-12-30', 'error', 'error' ]);
    expect([ '14:30', '14:30:10', '25:00' ].map(text => parse('time', text))).toEqual([ '14:30', '14:30:10', 'error' ]);
    expect([ 'https://a.b/c?d', ' http://a.b ', 'a.b', 'javascript:alert(1)', 'https://', 'https://a b' ].map(text => parse('url', text)))
      .toEqual([ 'https://a.b/c?d', 'http://a.b', 'error', 'error', 'error', 'error' ]);
  });

  it('reads a comma as the format writes it', () => {
    expect(parse('real', '1,200', '#,##0.#')).toBe('1200');
    expect(parse('real', '1,200', '0,#')).toBe('1.200');
    expect(getFieldText('real', '# ##0,00', '1200.5')).toBe('1200,5');
    expect(getFieldText('real', undefined, 'abc')).toBe('abc');
  });

  it('shows the values in their format', () => {
    expect([ '0.#', '0,#', '# ##0,00', '#,##0.', '#,##0.000' ].map(format => show('real', format, '1234567.891')))
      .toEqual([ '1234567.891', '1234567,891', '1 234 567,89', '1,234,568', '1,234,567.891' ]);
    expect(show('real', '# ##0,00', '-1234')).toBe('-1 234,00');
    expect(show('currency', '# ##0,00', '1200.5 EUR')).toBe('1 200,50 €');
    expect(show('currency', '#,##0.00', '800 CAD')).toBe('800.00 CAD');
    expect(show('currency', '0.#', '12')).toBe('12');
    expect([ 'YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY', 'D MMM YYYY' ].map(format => show('date', format, '2026-02-03')))
      .toEqual([ '2026-02-03', '03/02/2026', '02/03/2026', '3 Feb 2026' ]);
    expect([ 'real', 'integer', 'currency', 'date', 'time', 'url', 'boolean' ].map(type => show(type, getPropertyFormat({ type }), 'abc')))
      .toEqual(Array(7).fill('error'));
    expect(show('integer', undefined, '')).toBe('');
  });

  it('keeps the types that the exchange format does not have', () => {
    expect(getTypeAttributes('url')).toEqual({ type: 'string', dataType: 'url', format: undefined });
    expect(getTypeAttributes('real', '0,00')).toEqual({ type: 'number', dataType: undefined, format: '0,00' });
    expect(getTypeAttributes('date', 'YYYY-MM-DD').format).toBeUndefined();

    // a number of another tool is a real; the type may have been changed there
    expect(getPropertyType({ type: 'number' })).toBe('real');
    expect(getPropertyType({ type: 'number', dataType: 'integer' })).toBe('integer');
    expect(getPropertyType({ type: 'date', dataType: 'url' })).toBe('date');
    expect(getPropertyFormat({ type: 'date', format: '0.00' })).toBe('YYYY-MM-DD');
    expect(isPropertyFormat('real', '# ##0,00000')).toBe(false);
    expect(isPropertyFormat('string', '0.#')).toBe(false);
  });
});
