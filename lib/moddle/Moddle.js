import { isString, assign } from 'min-dash';

import { Moddle } from 'moddle';

import { Reader, Writer } from 'moddle-xml';
import { ARCHIMATE_MODEL } from '../metamodel/Concept';

/**
 * A sub class of {@link Moddle} with support for import and export of archimate-js xml files.
 *
 * @class ArchimateModdle
 *
 * @extends Moddle
 *
 * @param {Object|Array} packages to use for instantiating the model
 * @param {Object} [options] additional options to pass over
 */
export default function ArchimateModdle(packages, options) {
  Moddle.call(this, packages, options);

  defineAccessors(this);
}

ArchimateModdle.prototype = Object.create(Moddle.prototype);

var TYPED = [ 'archimate:Concept', 'archimate:ViewConceptType', 'archimate:ViewType' ];

/**
 * Accessors shared by the model objects (they are not serialized):
 *
 *   - `id`: alias of the `identifier` attribute, as diagram-js and moddle-xml
 *     (references, ids registry) expect an `id`
 *   - `type`: the ArchiMate type of a concept or a view object, read from its
 *     `xsi:type`, e.g. 'BusinessActor', 'Assignment', 'Element', 'Label', 'Relationship'.
 *     It is read-only: changing the type of an object means creating a new one.
 */
function defineAccessors(moddle) {
  var typeMap = moddle.registry.typeMap;

  Object.keys(typeMap).forEach(function(name) {
    var prototype = moddle.getType(name).prototype,
        descriptor = prototype.$descriptor;

    if (descriptor.propertiesByName && descriptor.propertiesByName.identifier) {
      Object.defineProperty(prototype, 'id', {
        configurable: true,
        get: function() {
          return this.identifier;
        },
        set: function(id) {
          this.identifier = id;
        }
      });
    }

    var typed = TYPED.some(function(base) {
      return descriptor.allTypes.some(function(type) {
        return type.name === base;
      });
    });

    if (typed) {
      var localName = descriptor.ns.localName;

      Object.defineProperty(prototype, 'type', {
        configurable: true,
        get: function() {
          return localName;
        }
      });
    }
  });
}

/**
 * The fromXML result.
 *
 * @typedef {Object} ParseResult
 *
 * @property {ModdleElement} rootElement
 * @property {Array<Object>} references
 * @property {Array<Error>} warnings
 * @property {Object} elementsById - a mapping containing each ID -> ModdleElement
 */

/**
 * The fromXML error.
 *
 * @typedef {Error} ParseError
 *
 * @property {Array<Error>} warnings
 */

/**
 * Instantiates an Archimate model tree from a given xml string.
 *
 * @param {String}   xmlStr
 * @param {String}   [typeName=ARCHIMATE_MODEL] name of the root element, typically 'Model'
 * @param {Object}   [options]  options to pass to the underlying reader
 *
 * @returns {Promise<ParseResult, ParseError>}
 */
ArchimateModdle.prototype.fromXML = function(xmlStr, typeName, options) {
  if (!isString(typeName)) {
    options = typeName;
    typeName = ARCHIMATE_MODEL;

  }

  var reader = new Reader(assign({ model: this, lax: true }, options));
  var rootHandler = reader.handler(typeName);

  return reader.fromXML(xmlStr, rootHandler);
};

/**
 * The toXML result.
 *
 * @typedef {Object} SerializationResult
 *
 * @property {String} xml
 */

/**
 * Serializes a Archimate object tree to XML.
 *
 * @param {String}   element    the root element, typically an instance of 'Model'
 * @param {Object}   [options]  to pass to the underlying writer
 *
 * @returns {Promise<SerializationResult, Error>}
 */
ArchimateModdle.prototype.toXML = function(element, options) {
  var writer = new Writer(options);

  return new Promise(function(resolve, reject) {
    try {
      var result = writer.toXML(element);

      return resolve({
        xml: result
      });
    } catch (err) {
      return reject(err);
    }
  });
};
