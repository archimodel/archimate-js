import { ARCHIMATE_PROPERTY_DEFINITION, ARCHIMATE_PROPERTY_DEFINITIONS } from '../../../metamodel/Concept';
import { getTypeAttributes, isPropertyFormat, isPropertyType } from '../../../metamodel/PropertyTypes';
import { getConceptProperties, getPropertyNames } from '../../../util/ModelUtil';
import { getInitialValue } from '../../../util/PropertyValueUtil';

/**
 * Define a property in the model, and give it to an object.
 *
 * Context:
 *   - name, type, format (optional): see PropertyTypes
 *   - concept: the model, a view, an element or a relationship that gets the property, if any
 */
export default function CreatePropertyDefinitionHandler(canvas, archimateFactory, modeling) {
  this._canvas = canvas;
  this._archimateFactory = archimateFactory;
  this._modeling = modeling;
}

CreatePropertyDefinitionHandler.$inject = [ 'canvas', 'archimateFactory', 'modeling' ];

CreatePropertyDefinitionHandler.prototype.canExecute = function(context) {
  return !!context.name && isPropertyType(context.type) &&
    (!context.format || isPropertyFormat(context.type, context.format)) &&
    !getPropertyNames(this._canvas.getRootElement().modelRef).includes(context.name);
};

CreatePropertyDefinitionHandler.prototype.execute = function(context) {
  var model = context.model = context.model || this._canvas.getRootElement().modelRef,
      factory = this._archimateFactory,
      list = context.oldPropertyDefinitions = model.propertyDefinitions;

  context.oldList = list && list.get('propertyDefinition').slice();

  if (!list) {
    list = model.propertyDefinitions = factory.create(ARCHIMATE_PROPERTY_DEFINITIONS);
    list.$parent = model;
  }

  if (!context.definition) {
    var attributes = getTypeAttributes(context.type, context.format),
        definition = context.definition = factory.create(ARCHIMATE_PROPERTY_DEFINITION, {
          name: context.name,
          type: attributes.type
        });

    [ 'dataType', 'format' ].forEach(function(attribute) {
      if (attributes[attribute]) {
        definition[attribute] = attributes[attribute];
      }
    });
  }

  context.definition.$parent = list;
  list.get('propertyDefinition').push(context.definition);

  return [];
};

CreatePropertyDefinitionHandler.prototype.postExecute = function(context) {
  var concept = context.concept;

  if (concept) {
    this._modeling.updateConceptProperties(concept, getConceptProperties(concept).concat({
      name: context.name,
      value: getInitialValue(context.type)
    }));
  }
};

CreatePropertyDefinitionHandler.prototype.revert = function(context) {
  if (context.oldPropertyDefinitions) {
    context.model.propertyDefinitions = context.oldPropertyDefinitions;
    context.oldPropertyDefinitions.propertyDefinition = context.oldList;
  } else {
    delete context.model.propertyDefinitions;
  }

  return [];
};
