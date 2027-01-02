import {
  setLabel,
  getDrawnText,
  getLabelAttr,
  isLabelShapeHidden
} from '../LabelUtil';

import { addSpecialization } from '../../../util/SpecializationUtil';

import {
  getLabelMid,
  getLabelBounds,
  getNameLabel,
  isLabelExternal,
  hasExternalLabel,
  isLabel
} from '../../../util/LabelUtil';

import { getMid } from 'diagram-js/lib/layout/LayoutUtil';


var NULL_DIMENSIONS = {
  width: 0,
  height: 0
};

/**
 * A handler that updates the text of a node or a connexion: its label (ctx.attr 'text'),
 * or the name of its element or relationship (ctx.attr 'name'). By default, what it shows:
 * its label if it has one, else the name.
 */
export default function UpdateLabelHandler(modeling, textRenderer) {

  function getTarget(ctx) {
    return ctx.element.labelTarget || ctx.element;
  }

  function preExecute(ctx) {
    var element = getTarget(ctx),
        businessObject = element.businessObject;

    ctx.attr = ctx.attr || getLabelAttr(element);

    // create the label shape of a relationship or a junction when it gets a text to show
    if (isLabelExternal(element)
        && !hasExternalLabel(element)
        && !isEmptyText(getShownText(element, ctx.attr, ctx.newLabel))) {

      // at its saved middle or at its default place
      var text = getShownText(element, ctx.attr, ctx.newLabel),
          labelCenter = getLabelMid(element),
          bounds = getLabelBounds(textRenderer, element, labelCenter, text);

      // a label has no business object: it is the text of its node or connexion
      modeling.createLabel(element, labelCenter, {
        id: businessObject.id + '_label',
        hidden: isLabelShapeHidden(element),
        width: bounds.width,
        height: bounds.height
      });
    }
  }

  function execute(ctx) {
    var element = getTarget(ctx);

    ctx.oldLabel = element[ctx.attr];
    setLabel(element, ctx.newLabel, ctx.attr);

    // the specialization, or what shows the label, may have changed just before
    var label = getNameLabel(element);

    if (label) {
      ctx.oldHidden = label.hidden;
      label.hidden = isLabelShapeHidden(element);
    }

    return changed(element);
  }

  function revert(ctx) {
    var element = getTarget(ctx);

    setLabel(element, ctx.oldLabel, ctx.attr);

    var label = getNameLabel(element);

    if (label) {
      label.hidden = ctx.oldHidden;
    }

    return changed(element);
  }

  function changed(element) {
    var label = getNameLabel(element);

    return label ? [ label, element ] : [ element ];
  }

  function postExecute(ctx) {
    var element = getTarget(ctx),
        label = getNameLabel(element),
        newBounds = ctx.newBounds,
        hints = ctx.hints || {};

    // the text of a node is in the node
    if (!isLabel(label)) {
      return;
    }

    var text = getDrawnText(element);

    // nothing to show: no label shape
    if (isEmptyText(text)) {

      if (hints.removeShape !== false) {
        modeling.removeShape(label, { unsetLabel: false });
      }

      return;
    }

    // resize the label to its text, around its middle, _or_ to pre-defined bounds
    if (typeof newBounds === 'undefined') {
      newBounds = getLabelBounds(textRenderer, element, getMid(label), text);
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

/**
 * The text that a node or a connexion will show, its label or its name being changed.
 */
function getShownText(element, attr, newText) {
  return addSpecialization(element, attr === 'text' ? newText || element.name : element.text || newText);
}

function isEmptyText(label) {
  return !label || !label.trim();
}