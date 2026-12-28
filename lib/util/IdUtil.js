/**
 * Identifiers of new objects: `id-` and a UUID v4 in lower case. An identifier is an
 * xs:ID: it must not start with a digit, and a UUID may, hence the prefix. A UUID is
 * unique in a whole repository, which a short random id is not.
 *
 * @param {Ids} ids the identifiers of the model (moddle.ids): the new one is claimed there
 * @param {Object} element what gets the identifier
 *
 * @return {string} e.g. 'id-3f2b8c1e-4d5a-4b6c-8e7f-0a1b2c3d4e5f'
 */
export function newIdentifier(ids, element) {
  var id = 'id-' + crypto.randomUUID();

  ids.claim(id, element);

  return id;
}
