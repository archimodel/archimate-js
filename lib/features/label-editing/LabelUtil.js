import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE } from '../../metamodel/Concept';
import { isAny, NOTE } from '../../util/ModelUtil';
import { isLabelExternal, isLabelShown } from '../../util/LabelUtil';
import { addSpecialization } from '../../util/SpecializationUtil';

/**
 * The text of a node or a connexion that double-click edits:
 * - 'text', the <label> of the node or the connexion: the text of a note,
 *   or the label that a node or a connexion shows in place of the name
 * - 'name', the <name> of its element or relationship
 *
 * @param {djs.model.Base} element a node or a connexion (or its label)
 *
 * @return {string} 'text' or 'name'
 */
export function getLabelAttr(element) {
  element = element.labelTarget || element;

  var viewElement = element.businessObject;

  if (!isAny(viewElement, [ ARCHIMATE_NODE, ARCHIMATE_CONNECTION ])) {
    return;
  }

  if (viewElement.type === NOTE || element.text) {
    return 'text';
  }

  return 'name';
}

/**
 * The text that a node or a connexion shows: its label, or the name of its
 * element or relationship.
 *
 * @param {djs.model.Base} element a node or a connexion (or its label)
 *
 * @return {string}
 */
export function getLabel(element) {
  element = element.labelTarget || element;

  var attr = getLabelAttr(element);

  if (attr) {
    return element[attr] || '';
  }
}

/**
 * All the text drawn for a node or a connexion: its specialization, then getLabel, the text that
 * double-click edits. Of a connexion or a junction with a hidden label (am:showLabel), only its
 * specialization; without one, the text of the hidden shape, which keeps its place.
 *
 * @param {djs.model.Base} element a node or a connexion (or its label)
 *
 * @return {string}
 */
export function getDrawnText(element) {
  element = element.labelTarget || element;

  var isLabelOff = isLabelExternal(element) && !isLabelShown(element);

  return isLabelOff && addSpecialization(element) || addSpecialization(element, getLabel(element));
}

/**
 * Whether the label shape of a connexion or a junction is hidden: its label is, and it has no
 * specialization to show.
 *
 * @param {djs.model.Base} element
 *
 * @return {boolean}
 */
export function isLabelShapeHidden(element) {
  return !isLabelShown(element) && !addSpecialization(element);
}

/**
 * Set the label of a node or a connexion, or the name of its element or relationship.
 *
 * @param {djs.model.Base} element a node or a connexion (or its label)
 * @param {string} text
 * @param {string} [attr] 'text' (the label) or 'name'; by default what getLabelAttr gives
 */
export function setLabel(element, text, attr) {
  element = element.labelTarget || element;
  attr = attr || getLabelAttr(element);

  var viewElement = element.businessObject;

  if (attr === 'text') {

    // the text of a note; an empty label of a node or a connexion is removed: it shows the name
    if (viewElement.type !== NOTE && !text) {
      text = undefined;
    }

    element.text = text;
    viewElement.label = text;

    return element;
  }

  element.name = text;

  if (isAny(viewElement, [ ARCHIMATE_NODE ])) {
    viewElement.elementRef.name = text;
  }

  // a new connection gets its relationship with its type
  if (isAny(viewElement, [ ARCHIMATE_CONNECTION ]) && viewElement.relationshipRef) {
    viewElement.relationshipRef.name = text;
  }

  return element;
}
