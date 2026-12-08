import {
  setLabel,
  getLabel
} from '../LabelUtil';

import {
  getLabelMid,
  getLabelBounds,
  isLabelExternal,
  hasExternalLabel,
  isLabel
} from '../../../util/LabelUtil';

import { getMid } from 'diagram-js/lib/layout/LayoutUtil';

import { logger } from "../../../util/Logger";

var NULL_DIMENSIONS = {
  width: 0,
  height: 0
};

/**
 * A handler that updates the text of an element.
 */
export default function UpdateLabelHandler(modeling, textRenderer) {

  /**
   * Set the label and return the changed elements.
   *
   * Element parameter can be label itself or connection (i.e. sequence flow).
   *
   * @param {djs.model.Base} element
   * @param {String} text
   */
  function setText(element, text) {
    var labelTarget = element.labelTarget || element,
        label = labelTarget.label || element;

    // the name is the one of the element, also for its label
    setLabel(labelTarget, text);

    return [ label, labelTarget ];
  }

  function preExecute(ctx) {

    logger.log('preExecute');

    var element = ctx.element,
        businessObject = element.businessObject,
        newLabel = ctx.newLabel;

    if (!isLabel(element)
        && isLabelExternal(element)
        && !hasExternalLabel(element)
        && !isEmptyText(newLabel)) {

      // create the label, at its saved middle or at its default place
      var labelCenter = getLabelMid(element),
          bounds = getLabelBounds(textRenderer, element, labelCenter, newLabel);

      // a label has no business object: it is the name of its element
      modeling.createLabel(element, labelCenter, {
        id: businessObject.id + '_label',
        width: bounds.width,
        height: bounds.height
      });
    }
  }

  function execute(ctx) {
    logger.log('execute');
    ctx.oldLabel = getLabel(ctx.element);
    return setText(ctx.element, ctx.newLabel);
  }

  function revert(ctx) {
    logger.log('revert');
    return setText(ctx.element, ctx.oldLabel);
  }

  function postExecute(ctx) {
    logger.log('revert');
    var element = ctx.element,
        label = element.label || element,
        newLabel = ctx.newLabel,
        newBounds = ctx.newBounds,
        hints = ctx.hints || {};

    // ignore internal labels for elements
    if (!isLabel(label)) {
      return;
    }

    if (isLabel(label) && isEmptyText(newLabel)) {

      if (hints.removeShape !== false) {
        modeling.removeShape(label, { unsetLabel: false });
      }

      return;
    }

    var text = getLabel(label);

    // resize the label to its text, around its middle, _or_ to pre-defined bounds
    if (typeof newBounds === 'undefined') {
      newBounds = getLabelBounds(textRenderer, label.labelTarget, getMid(label), text);
    }

    // setting newBounds to false or _null_ will
    // disable the postExecute resize operation
    if (newBounds) {
      modeling.resizeShape(label, newBounds, NULL_DIMENSIONS);
    }
  }

  // API

  this.preExecute = preExecute;
  this.execute = execute;
  this.revert = revert;
  this.postExecute = postExecute;
}

UpdateLabelHandler.$inject = [
  'modeling',
  'textRenderer'
];


// helpers ///////////////////////

function isEmptyText(label) {
  return !label || !label.trim();
}