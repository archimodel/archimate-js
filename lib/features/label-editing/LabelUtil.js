import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE } from '../../metamodel/Concept';
import { isAny, NOTE } from '../../util/ModelUtil';

function getLabelAttr(element) {
  if (isAny(element, [ ARCHIMATE_NODE, ARCHIMATE_CONNECTION ])) {
    if (element.type === NOTE) {
      return 'text';
    } else {
      return 'name';
    }
  }
}

export function getLabel(element) {
  // a label shows the name of its element
  element = element.labelTarget || element;

  var attr = getLabelAttr(element.businessObject);

  if (attr) {
    return element[attr] || '';
  }

}

export function setLabel(element, text) {
  // a label shows the name of its element
  element = element.labelTarget || element;

  if (isAny(element.businessObject, [ ARCHIMATE_NODE ])) {
    if (element.businessObject.type === NOTE) {
      element.text = text;
      element.businessObject.label = text;
    } else {
      element.name = text;
      element.businessObject.elementRef.name = text;

    }
  }

  if (isAny(element.businessObject, [ ARCHIMATE_CONNECTION ])) {
    element.name = text;

    // a new connection gets its relationship with its type
    if (element.businessObject.relationshipRef) {
      element.businessObject.relationshipRef.name = text;
    }

  }
  
  return element;
}