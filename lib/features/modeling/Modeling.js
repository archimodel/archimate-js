import inherits from 'inherits-browser';

import BaseModeling from 'diagram-js/lib/features/modeling/Modeling';

import UpdatePropertiesHandler from './cmd/UpdatePropertiesHandler';
import UpdateCanvasRootHandler from './cmd/UpdateCanvasRootHandler';
import IdClaimHandler from './cmd/IdClaimHandler';
import SetColorHandler from './cmd/SetColorHandler';
import UpdateStyleHandler from './cmd/UpdateStyleHandler';
import ReplaceRelationshipRefHandler from './cmd/ReplaceRelationshipRefHandler';
import ReplaceElementRefHandler from './cmd/ReplaceElementRefHandler';
import UpdateLabelHandler from '../label-editing/cmd/UpdateLabelHandler';
import UpdateConceptPropertiesHandler from './cmd/UpdateConceptPropertiesHandler';
import CreatePropertyDefinitionHandler from './cmd/CreatePropertyDefinitionHandler';
import UpdatePropertyDefinitionHandler from './cmd/UpdatePropertyDefinitionHandler';
import UpdateConceptHandler from './cmd/UpdateConceptHandler';
import UpdateFromConceptHandler from './cmd/UpdateFromConceptHandler';
import InsertJunctionHandler from './cmd/InsertJunctionHandler';
import ReplaceJunctionTypeHandler from './cmd/ReplaceJunctionTypeHandler';
import UpdateRelationshipAttributeHandler from './cmd/UpdateRelationshipAttributeHandler';
import ReverseRelationshipHandler from './cmd/ReverseRelationshipHandler';
import ReplaceRelationshipTypeHandler from './cmd/ReplaceRelationshipTypeHandler';
import UpdateRelationshipEndsHandler from './cmd/UpdateRelationshipEndsHandler';
import SetLabelVisibleHandler from './cmd/SetLabelVisibleHandler';
import SetFigureHandler from './cmd/SetFigureHandler';
import ChangeSpecializationHandler from './cmd/ChangeSpecializationHandler';
import AddImageHandler from './cmd/AddImageHandler';
import RenameImageHandler from './cmd/RenameImageHandler';
import RemoveImageHandler from './cmd/RemoveImageHandler';
import MoveImageHandler from './cmd/MoveImageHandler';
import AddImageFolderHandler from './cmd/AddImageFolderHandler';
import RemoveImageFolderHandler from './cmd/RemoveImageFolderHandler';
import RemoveConceptsHandler from './cmd/RemoveConceptsHandler';
import RemoveElementsAndUnusedHandler from './cmd/RemoveElementsAndUnusedHandler';
import SetElementRefHandler from './cmd/SetElementRefHandler';
import SetUnusedConceptsHandler from './cmd/SetUnusedConceptsHandler';
import CreateRelationshipHandler from './cmd/CreateRelationshipHandler';

import { logger } from "../../util/Logger";
import { findImage } from '../../util/ImageUtil';
import { assign, forEach } from 'min-dash';


/**
 * Archimate modeling features activator
 *
 * @param {EventBus} eventBus
 * @param {ElementFactory} elementFactory
 * @param {CommandStack} commandStack
 * @param {ArchimateRules} archimateRules
 * @param {Canvas} canvas
 */
export default function Modeling(
    eventBus, elementFactory, commandStack,
    archimateRules, canvas){

  BaseModeling.call(this, eventBus, elementFactory, commandStack);

  this._archimateRules = archimateRules;
  this._canvas = canvas;

}

inherits(Modeling, BaseModeling);

Modeling.$inject = [
  'eventBus',
  'elementFactory',
  'commandStack',
  'archimateRules',
  'canvas',
];

Modeling.prototype.getHandlers = function() {
  var handlers = BaseModeling.prototype.getHandlers.call(this);

  handlers['element.updateProperties'] = UpdatePropertiesHandler;
  handlers['canvas.updateRoot'] = UpdateCanvasRootHandler;
  handlers['id.updateClaim'] = IdClaimHandler;
  handlers['connection.replaceRelationshipRef'] = ReplaceRelationshipRefHandler;
  handlers['element.setColor'] = SetColorHandler;
  handlers['element.updateStyle'] = UpdateStyleHandler;
  handlers['shape.replaceElementRef'] = ReplaceElementRefHandler; 
  handlers['element.updateLabel'] = UpdateLabelHandler;
  handlers['concept.updateProperties'] = UpdateConceptPropertiesHandler;
  handlers['propertyDefinition.create'] = CreatePropertyDefinitionHandler;
  handlers['propertyDefinition.update'] = UpdatePropertyDefinitionHandler;
  handlers['concept.update'] = UpdateConceptHandler;
  handlers['element.updateFromConcept'] = UpdateFromConceptHandler;
  handlers['junction.insert'] = InsertJunctionHandler;
  handlers['junction.replaceType'] = ReplaceJunctionTypeHandler;
  handlers['relationship.updateAttribute'] = UpdateRelationshipAttributeHandler;
  handlers['relationship.reverse'] = ReverseRelationshipHandler;
  handlers['relationship.replaceType'] = ReplaceRelationshipTypeHandler;
  handlers['relationship.updateEnds'] = UpdateRelationshipEndsHandler;
  handlers['element.setLabelVisible'] = SetLabelVisibleHandler;
  handlers['shape.setFigure'] = SetFigureHandler;
  handlers['specialization.change'] = ChangeSpecializationHandler;
  handlers['image.add'] = AddImageHandler;
  handlers['image.rename'] = RenameImageHandler;
  handlers['image.remove'] = RemoveImageHandler;
  handlers['image.move'] = MoveImageHandler;
  handlers['image.addFolder'] = AddImageFolderHandler;
  handlers['image.removeFolder'] = RemoveImageFolderHandler;
  handlers['concepts.remove'] = RemoveConceptsHandler;
  handlers['elements.removeAndUnused'] = RemoveElementsAndUnusedHandler;
  handlers['shape.setElementRef'] = SetElementRefHandler;
  handlers['model.setUnusedConcepts'] = SetUnusedConceptsHandler;
  handlers['relationship.create'] = CreateRelationshipHandler;

  return handlers;
};
/*
Modeling.prototype.connect = function(source, target, attrs, hints) {
  logger.log({source, target, attrs, hints});

  var archimateRules = this._archimateRules;
  
  // canConnect returns the relationship type
  if (!attrs) {
    attrs = archimateRules.canConnect(source, target); // || { type: ARCHIMATE_RELATIONSHIP };
  }

  return this.createConnection(source, target, attrs, source.parent, hints);
};
*/
Modeling.prototype.replaceRelationshipRef = function(connection, newRelationshipRef, reverse) {

  var context = {
    connection: connection,
    newRelationshipRef: newRelationshipRef,
    reverse: !!reverse
  };
  this._commandStack.execute('connection.replaceRelationshipRef', context);
};

/**
 * Insert a junction at the end of a relationship A -> B: A -> junction -> B.
 *
 * @param {djs.model.Connection} connection
 * @param {string} [junctionType] 'OrJunction' (default) or 'AndJunction'
 *
 * @return {djs.model.Shape} the junction
 */
Modeling.prototype.insertJunction = function(connection, junctionType) {
  var context = {
    connection: connection,
    junctionType: junctionType
  };

  this._commandStack.execute('junction.insert', context);

  return context.junction;
};

/**
 * Change a junction from And to Or, or back.
 *
 * @param {djs.model.Shape} junction
 * @param {string} newType 'AndJunction' or 'OrJunction'
 */
Modeling.prototype.replaceJunctionType = function(junction, newType) {
  this._commandStack.execute('junction.replaceType', {
    shape: junction,
    newType: newType
  });
};

/**
 * Give a relationship another type, reversed or not: it keeps its identifier, name,
 * documentation and properties, in the model and in all the views.
 *
 * @param {djs.model.Connection} connection
 * @param {string} newType e.g. 'Serving'
 * @param {boolean} [reverse] A -> B becomes B -> A
 */
Modeling.prototype.replaceRelationshipType = function(connection, newType, reverse) {
  this._commandStack.execute('relationship.replaceType', {
    connection: connection,
    newType: newType,
    reverse: !!reverse
  });
};

/**
 * Update the source and the target of the relationship of a connection from its ends.
 *
 * @param {djs.model.Connection} connection
 */
Modeling.prototype.updateRelationshipEnds = function(connection) {
  this._commandStack.execute('relationship.updateEnds', { connection: connection });
};

/**
 * Reverse a relationship: A -> B becomes B -> A, with the same type and identifier.
 *
 * @param {djs.model.Connection} connection
 */
Modeling.prototype.reverseRelationship = function(connection) {
  this._commandStack.execute('relationship.reverse', { connection: connection });
};

/**
 * Change an attribute of the relationship of a connection, saved in the exchange format.
 *
 * @param {djs.model.Connection} connection
 * @param {string} attribute 'accessType' (Access), 'isDirected' (Association) or 'modifier' (Influence, the strength)
 * @param {string|boolean} [value] empty: the attribute is removed
 */
Modeling.prototype.updateRelationshipAttribute = function(connection, attribute, value) {
  this._commandStack.execute('relationship.updateAttribute', {
    connection: connection,
    attribute: attribute,
    value: value
  });
};

/**
 * Update the text that a node or a connexion shows: by default its label if it has one,
 * else the name of its element or relationship.
 *
 * @param {djs.model.Base} element
 * @param {string} newLabel
 * @param {Bounds} [newBounds]
 * @param {Object} [hints] attr: 'name' or 'text' (the label) to choose what changes
 */
Modeling.prototype.updateLabel = function(element, newLabel, newBounds, hints) {
  this._commandStack.execute('element.updateLabel', {
    element: element,
    newLabel: newLabel,
    newBounds: newBounds,
    attr: hints && hints.attr,
    hints: hints || {}
  });
};

/**
 * Remove elements and relationships from the model, with their relationships.
 *
 * @param {Array<ModdleElement>} concepts
 */
Modeling.prototype.removeConcepts = function(concepts) {
  this._commandStack.execute('concepts.remove', { concepts: concepts });
};

/**
 * Remove nodes and connexions; with hints.removeUnused, the elements and relationships
 * no view shows any more go too; hints.policy is saved in the model. The user's way:
 * unusedConcepts.removeElements, which asks.
 *
 * @param {Array<djs.model.Base>} elements
 * @param {{ removeUnused?: boolean, policy?: string }} [hints]
 */
Modeling.prototype.removeElementsAndUnused = function(elements, hints) {
  this._commandStack.execute('elements.removeAndUnused', {
    elements: elements,
    removeUnused: !!(hints && hints.removeUnused),
    policy: hints && hints.policy
  });
};

/**
 * Set Element Reference: the node shows another element, its connexions follow.
 * hints as removeElementsAndUnused. The user's way: unusedConcepts.setElementRef, which asks.
 *
 * @param {djs.model.Shape} shape
 * @param {ModdleElement} newElementRef
 * @param {{ removeUnused?: boolean, policy?: string }} [hints]
 */
Modeling.prototype.setElementRef = function(shape, newElementRef, hints) {
  this._commandStack.execute('shape.setElementRef', {
    shape: shape,
    newElementRef: newElementRef,
    removeUnused: !!(hints && hints.removeUnused),
    policy: hints && hints.policy
  });
};

/**
 * What to do with the elements and relationships no view shows any more (am:unusedConcepts):
 * 'remove', 'keep', or undefined: ask.
 *
 * @param {string} [policy]
 */
Modeling.prototype.setUnusedConceptsPolicy = function(policy) {
  this._commandStack.execute('model.setUnusedConcepts', { policy: policy });
};

/**
 * Add a relationship to the model, without a connexion (e.g. the one a nesting shows).
 *
 * @param {string} type
 * @param {ModdleElement} source element of the model
 * @param {ModdleElement} target element of the model
 */
Modeling.prototype.createRelationship = function(type, source, target) {
  var context = { type: type, source: source, target: target };

  this._commandStack.execute('relationship.create', context);

  return context.relationship;
};

/**
 * Show or hide the label of connexions and junction nodes (Show Label).
 *
 * @param {djs.model.Base|djs.model.Base[]} elements
 * @param {boolean} visible
 */
Modeling.prototype.setLabelVisible = function(elements, visible) {
  this._commandStack.execute('element.setLabelVisible', {
    elements: [].concat(elements),
    visible: visible
  });
};

/**
 * Draw a node as its icon, or as a box (am:figure).
 *
 * @param {djs.model.Shape} shape
 * @param {string} [figure] 'icon'; nothing: a box with the icon in its corner
 * @param {ModdleElement|null} [image] an image of the model (see addImage) in place of the icon of
 * the element; null: the icon of the element; undefined: no change
 */
Modeling.prototype.setFigure = function(shape, figure, image) {
  var context = { shape: shape, figure: figure };

  if (image !== undefined) {
    context.image = image;
  }

  if (!this._commandStack.canExecute('shape.setFigure', context)) {
    throw new Error('<' + shape.type + '> cannot have the figure <' + figure + '>');
  }

  this._commandStack.execute('shape.setFigure', context);
};

/**
 * Add an image to the library of the model (am:images). The same image is not added twice.
 *
 * @param {{ name: string, content: string, folder?: ModdleElement }} attributes see readImageFile
 * (ImageUtil); folder: the folder of the library that gets it
 *
 * @return {ModdleElement} the new image, or the one of the library with the same content
 */
Modeling.prototype.addImage = function(attributes) {
  var context = { name: attributes.name, content: attributes.content, folder: attributes.folder };

  if (!this._commandStack.canExecute('image.add', context)) {
    throw new Error('an image has a name and a content');
  }

  var image = findImage(this._canvas.getRootElement().modelRef, context.content);

  if (!image) {
    this._commandStack.execute('image.add', context);
    image = context.image;
  }

  return image;
};

/**
 * @param {ModdleElement} image an image, or a folder of images
 * @param {string} name not empty
 */
Modeling.prototype.renameImage = function(image, name) {
  this._commandStack.execute('image.rename', { image: image, name: name });
};

/**
 * Remove an image from the library: its nodes, in all the views, show the icon of their element again.
 *
 * @param {ModdleElement} image
 */
Modeling.prototype.removeImage = function(image) {
  this._commandStack.execute('image.remove', { image: image });
};

/**
 * Put an image, or a folder of images, in a folder of the library.
 *
 * @param {ModdleElement} object
 * @param {ModdleElement} [folder] nothing for the root
 */
Modeling.prototype.moveImage = function(object, folder) {
  var context = { object: object, folder: folder };

  if (!this._commandStack.canExecute('image.move', context)) {
    throw new Error('already in this folder, or a folder in itself');
  }

  this._commandStack.execute('image.move', context);
};

/**
 * Add a folder to the library of images.
 *
 * @param {string} name
 * @param {ModdleElement} [parent] the folder that holds it, nothing for the root
 *
 * @return {ModdleElement} the new folder
 */
Modeling.prototype.addImageFolder = function(name, parent) {
  var context = { name: name, parent: parent };

  this._commandStack.execute('image.addFolder', context);

  return context.folder;
};

/**
 * Remove a folder of the library: what it holds goes to the folder above it.
 *
 * @param {ModdleElement} folder
 */
Modeling.prototype.removeImageFolder = function(folder) {
  this._commandStack.execute('image.removeFolder', { folder: folder });
};

/**
 * Update the name of the element or relationship of a node or a connexion.
 *
 * @param {djs.model.Base} element
 * @param {string} name
 */
Modeling.prototype.updateName = function(element, name) {
  this.updateLabel(element, name, undefined, { attr: 'name' });
};

/**
 * Update the label of a node or a connexion: the text it shows in place of the name
 * of its element or relationship. An empty label shows the name again.
 *
 * @param {djs.model.Base} element
 * @param {string} label
 */
Modeling.prototype.updateViewLabel = function(element, label) {
  this.updateLabel(element, label, undefined, { attr: 'text' });
};

Modeling.prototype.updateProperties = function(element, properties) {
  this._commandStack.execute('element.updateProperties', {
    element: element,
    properties: properties
  });
};

/**
 * Replace the properties (name / value pairs) of a model, an element,
 * a relationship or a view, saved in the model as <properties> and <propertyDefinitions>.
 *
 * @param {ModdleElement} concept e.g. shape.businessObject.elementRef, connection.businessObject.relationshipRef, the model or a view
 * @param {Array<{ name: string, value: string }>} properties a name given several times has several values
 */
Modeling.prototype.updateConceptProperties = function(concept, properties) {
  this._commandStack.execute('concept.updateProperties', {
    concept: concept,
    properties: properties
  });
};

/**
 * Define a property in the model.
 *
 * @param {{ name: string, type: string, format?: string }} definition see PropertyTypes
 * @param {ModdleElement} [concept] the model, a view, an element or a relationship that gets the property
 */
Modeling.prototype.createProperty = function(definition, concept) {
  var context = {
    name: (definition.name || '').trim(),
    type: definition.type,
    format: definition.format,
    concept: concept
  };

  if (!this._commandStack.canExecute('propertyDefinition.create', context)) {
    throw new Error('property <' + context.name + '> cannot be created');
  }

  this._commandStack.execute('propertyDefinition.create', context);
};

/**
 * Rename a property in the whole model: its values keep it, with its new name.
 *
 * @param {string} name
 * @param {string} newName not the name of another property
 */
Modeling.prototype.renameProperty = function(name, newName) {
  var context = { name: name, newName: (newName || '').trim() };

  if (!this._commandStack.canExecute('propertyDefinition.update', context)) {
    throw new Error('property <' + name + '> cannot be renamed <' + context.newName + '>: empty or already used');
  }

  this._commandStack.execute('propertyDefinition.update', context);
};

/**
 * Change the type of a property in the whole model. The values stay as they are. A property that
 * has several values on an object cannot become a boolean.
 *
 * @param {string} name
 * @param {string} type see PropertyTypes
 */
Modeling.prototype.updatePropertyType = function(name, type) {
  var context = { name: name, newType: type };

  if (!this._commandStack.canExecute('propertyDefinition.update', context)) {
    throw new Error('property <' + name + '> cannot have the type <' + type + '>');
  }

  this._commandStack.execute('propertyDefinition.update', context);
};

/**
 * Change how the values of a property are shown, in the whole model.
 *
 * @param {string} name
 * @param {string} format see PropertyTypes
 */
Modeling.prototype.updatePropertyFormat = function(name, format) {
  var context = { name: name, newFormat: format };

  if (!this._commandStack.canExecute('propertyDefinition.update', context)) {
    throw new Error('property <' + name + '> cannot have the format <' + format + '>');
  }

  this._commandStack.execute('propertyDefinition.update', context);
};

/**
 * Remove a property from the whole model, with all its values.
 *
 * @param {string} name
 */
Modeling.prototype.removeProperty = function(name) {
  this._commandStack.execute('propertyDefinition.update', { name: name, remove: true });
};

/**
 * Change attributes of the model, a view, an element or a relationship, drawn in the
 * current view or not, e.g. { name: 'Sales' } or { documentation: 'About sales' }.
 *
 * @param {ModdleElement} concept
 * @param {Object} attributes an empty value removes the attribute (a name stays, empty)
 */
Modeling.prototype.updateConcept = function(concept, attributes) {
  this._commandStack.execute('concept.update', {
    concept: concept,
    attributes: attributes
  });
};

/**
 * Draw a node or a connexion with the type of its element or relationship, see
 * SameConceptBehavior.
 *
 * @param {djs.model.Base} element
 */
Modeling.prototype.updateFromConcept = function(element) {
  this._commandStack.execute('element.updateFromConcept', element.waypoints ?
    { connection: element } :
    { shape: element });
};

Modeling.prototype.claimId = function(id, moddleElement) {
  this._commandStack.execute('id.updateClaim', {
    id: id,
    element: moddleElement,
    claiming: true
  });
};

Modeling.prototype.unclaimId = function(id, moddleElement) {
  this._commandStack.execute('id.updateClaim', {
    id: id,
    element: moddleElement
  });
};

Modeling.prototype.replaceElementRef = function(shape, newElementRef) {
  var context = {
    shape: shape,
    newElementRef: newElementRef
  };
  this._commandStack.execute('shape.replaceElementRef', context);
};

Modeling.prototype.updateStyle = function(elements, newStyle) {
  var targets = [];
  
  if (!elements.length) {
    elements = [elements];
  }

  forEach(elements, function(element) {
    targets.push({ element: element, oldStyle: assign({}, element.style)})
  });

  this._commandStack.execute('element.updateStyle', {
    targets: targets,
    newStyle: newStyle
  });
};

Modeling.prototype.setColor = function(elements, property) {
  if (!elements.length) {
    elements = [ elements ];
  }

  this._commandStack.execute('element.setColor', {
    elements: elements,
    property: property
  });
};
 