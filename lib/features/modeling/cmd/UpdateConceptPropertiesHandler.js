import {
  ARCHIMATE_PROPERTIES,
  ARCHIMATE_PROPERTY,
  ARCHIMATE_PROPERTY_DEFINITION,
  ARCHIMATE_PROPERTY_DEFINITIONS
} from '../../../metamodel/Concept';

import { applyLockedProperties, getLockedProperties } from '../../../util/SpecializationUtil';

/**
 * Replace the properties (name / value pairs) of a model, an element,
 * a relationship or a view.
 *
 * In the exchange format, a property refers to a property definition of the
 * model (<propertyDefinitions>) holding its name: properties with the same name
 * share their definition, a new name adds a definition.
 *
 * The values locked by the specialization of an element or a relationship do not change.
 *
 * Context:
 *   - concept: the moddle object holding the properties
 *   - properties: Array<{ name: string, value: string }>, properties without name are ignored
 */
export default function UpdateConceptPropertiesHandler(canvas, archimateFactory) {
  this._canvas = canvas;
  this._archimateFactory = archimateFactory;
}

UpdateConceptPropertiesHandler.$inject = [
  'canvas',
  'archimateFactory'
];

UpdateConceptPropertiesHandler.prototype.execute = function(context) {
  var archimateFactory = this._archimateFactory,
      concept = context.concept,
      model = context.model = context.model || this._canvas.getRootElement().modelRef;

  // what revert restores
  context.oldProperties = concept.properties;
  context.oldPropertyDefinitions = model.propertyDefinitions;
  context.oldDefinitionList = model.propertyDefinitions && model.propertyDefinitions.get('propertyDefinition').slice();

  var properties = applyLockedProperties(context.properties || [], getLockedProperties(concept)).filter(function(property) {
    return property.name && property.name.trim();
  });

  if (!properties.length) {
    delete concept.properties;

    return [];
  }

  var propertiesNode = archimateFactory.create(ARCHIMATE_PROPERTIES);
  propertiesNode.$parent = concept;

  properties.forEach(function(property) {
    var definition = getPropertyDefinition(model, property.name.trim(), archimateFactory);

    var propertyNode = archimateFactory.create(ARCHIMATE_PROPERTY, {
      propertyDefinitionRef: definition,
      value: property.value || ''
    });
    propertyNode.$parent = propertiesNode;

    propertiesNode.get('property').push(propertyNode);
  });

  concept.properties = propertiesNode;

  return [];
};

UpdateConceptPropertiesHandler.prototype.revert = function(context) {
  var concept = context.concept,
      model = context.model;

  if (context.oldProperties) {
    concept.properties = context.oldProperties;
  } else {
    delete concept.properties;
  }

  if (context.oldPropertyDefinitions) {
    model.propertyDefinitions = context.oldPropertyDefinitions;
    model.propertyDefinitions.propertyDefinition = context.oldDefinitionList;
  } else {
    delete model.propertyDefinitions;
  }

  return [];
};

// helpers //////////////////////

/**
 * The definition of the property with this name, created if the model has none.
 */
function getPropertyDefinition(model, name, archimateFactory) {
  if (!model.propertyDefinitions) {
    model.propertyDefinitions = archimateFactory.create(ARCHIMATE_PROPERTY_DEFINITIONS);
    model.propertyDefinitions.$parent = model;
  }

  var definitions = model.propertyDefinitions.get('propertyDefinition');

  var definition = definitions.find(function(definition) {
    return definition.name === name;
  });

  if (!definition) {
    definition = archimateFactory.create(ARCHIMATE_PROPERTY_DEFINITION, {
      name: name,
      type: 'string'
    });
    definition.$parent = model.propertyDefinitions;

    definitions.push(definition);
  }

  return definition;
}
