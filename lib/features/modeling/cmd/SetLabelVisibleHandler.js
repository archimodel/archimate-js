import { forEach } from 'min-dash';

/**
 * Show or hide the label of connexions and junction nodes (am:showLabel, true by default).
 * A hidden label keeps its text and its place. The specialization has its own visibility
 * (am:showSpecialization).
 */
export default function SetLabelVisibleHandler(modeling) {
  this._modeling = modeling;
}

SetLabelVisibleHandler.$inject = [ 'modeling' ];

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

// the label shape is hidden, or only has the specialization: see UpdateLabelHandler
SetLabelVisibleHandler.prototype.postExecute = function(context) {
  var modeling = this._modeling;

  forEach(context.elements, function(element) {
    modeling.updateName(element, element.name);
  });
};

function update(elements, getValue) {
  forEach(elements, function(element, index) {
    if (getValue(element, index) === false) {
      element.businessObject.showLabel = false;
    } else {
      delete element.businessObject.showLabel;
    }
  });

  return elements.slice();
}
