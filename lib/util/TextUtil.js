/**
 * A text to compare, without case nor accents.
 *
 * @param {string} text
 *
 * @return {string}
 */
export function normalize(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
