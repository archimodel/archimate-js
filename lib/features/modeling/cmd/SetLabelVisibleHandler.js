import { forEach } from 'min-dash';

import { getNameLabel } from '../../../util/LabelUtil';

/**
 * Show or hide the label of connexions and junction nodes (am:showLabel, true by default).
 * A hidden label keeps its text and its place.
 */
export default function SetLabelVisibleHandler() {}

SetLabelVisibleHandler.prototype.execute = function(context) {
  context.oldValues = context.elements.map(function(element) {
    return element.businessObject.showLabel;
  });

  return update(context.elements, function() {
    return context.visible ? undefined : false;
  });
};

SetLabelVisibleHandler.prototype.revert = function(context) {
  return update(context.elements, function(element, index) {
    return context.oldValues[index];
  });
};

function update(elements, getValue) {
  var changed = [];

  forEach(elements, function(element, index) {
    var viewElement = element.businessObject,
        value = getValue(element, index),
        label = getNameLabel(element);

    if (value === false) {
      viewElement.showLabel = false;
    } else {
      delete viewElement.showLabel;
    }

    changed.push(element);

    if (label) {
      label.hidden = value === false;
      changed.push(label);
    }
  });

  return changed;
}
