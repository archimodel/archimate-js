/**
 * @param {string} elementType ArchiMate element type, e.g. 'BusinessActor'
 * @param {Array<ModdleElement>} elements the elements of the model
 * @param {string} [excludedElementId]
 *
 * @return {Array<ModdleElement>} the elements of this type, sorted by name
 */
export function getExistingElements(elementType, elements, excludedElementId) {

  return (elements || []).filter(function(element) {
    return element.type === elementType && element.id !== excludedElementId;
  }).sort(function(a, b) {
    return (a.name || '').localeCompare(b.name || '');
  });
}
