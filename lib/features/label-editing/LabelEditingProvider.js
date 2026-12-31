import {
  assign
} from 'min-dash';

import { getMid } from 'diagram-js/lib/layout/LayoutUtil';
import { getMenuPosition } from '../context-pad/ContextPadProvider';

import {
  getLabel
} from './LabelUtil';

import { logger } from "../../util/Logger";

import { isAny, getViewElement, NOTE, CONNECTION_LINE } from '../../util/ModelUtil';

import {
  getLabelMid,
  getLabelStyle,
  getNameLabel,
  isStrengthLabel,
  isLabelExternal,
  LABEL_WIDTH
} from '../../util/LabelUtil';
import { ARCHIMATE_NODE } from '../../metamodel/Concept';
import { getFigureTextBox, isFigureShown } from '../../util/FigureUtil';
import { hasFontStyle } from '../../util/StyleUtil';
import { getFontFamily, pointsToPixels } from '../../util/FontUtil';


export default function LabelEditingProvider(
    eventBus, archimateFactory, canvas, directEditing,
    modeling, resizeHandles, textRenderer, selection, injector, pathMap) {

  this._archimateFactory = archimateFactory;
  this._canvas = canvas;
  this._modeling = modeling;
  this._textRenderer = textRenderer;
  this._pathMap = pathMap;

  directEditing.registerProvider(this);

  // listen to dblclick on non-root elements
  eventBus.on('element.dblclick', function(event) {

    // the strength label of an Influence relationship: the Strength panel
    if (isStrengthLabel(event.element)) {
      var strengthPanel = injector.get('strengthPanel', false);

      if (strengthPanel) {
        strengthPanel.open(event.element.labelTarget, getMenuPosition(canvas, event.element));
      }

      return;
    }

    // the second click of a double-click deselects the element (diagram-js):
    // it stays selected, the right panel keeps showing it
    if (event.element !== canvas.getRootElement()) {
      selection.select(event.element);
    }

    activateDirectEdit(event.element, true);
  });

  // complete on followup canvas operation
  eventBus.on([
    'autoPlace.start',
    'canvas.viewbox.changing',
    'drag.init',
    'element.mousedown',
    'popupMenu.open'
  ], function(event) {

    if (directEditing.isActive()) {
      directEditing.complete();
    }
  });

  // cancel on command stack changes
  eventBus.on([ 'commandStack.changed' ], function(e) {
    if (directEditing.isActive()) {
      directEditing.cancel();
    }
  });


  eventBus.on('directEditing.activate', function(event) {
    resizeHandles.removeResizers();

    // the text box of diagram-js-direct-editing keeps the font weight, not the font style
    // nor the color: the edited text stays italic and keeps its color
    var element = event.active && event.active.element,
        labelTarget = element && (element.labelTarget || element),
        style = labelTarget && labelTarget.style || {},
        content = directEditing._textbox && directEditing._textbox.content;

    if (content) {
      content.style.fontStyle = hasFontStyle(style.fontStyle, 'italic') ? 'italic' : '';
      content.style.color = style.fontColor || '';

      // diagram-js-direct-editing centers a text, or leaves it at the top: a text at the bottom stays there
      if (style.textPosition === 'bottom') {
        assign(content.style, {
          position: 'absolute',
          top: 'auto',
          bottom: '0',
          transform: 'none'
        });
      }
    }
  });

  eventBus.on('create.end', 500, function(event) {

    var context = event.context,
        element = context.shape,
        canExecute = event.context.canExecute,
        isTouch = event.isTouch;

    // TODO(nikku): we need to find a way to support the
    // direct editing on mobile devices; right now this will
    // break for desworkflowediting on mobile devices
    // as it breaks the user interaction workflow

    // TODO(nre): we should temporarily focus the edited element
    // here and release the focused viewport after the direct edit
    // operation is finished
    if (isTouch) {
      return;
    }

    if (!canExecute) {
      return;
    }

    if (context.hints && context.hints.createElementsBehavior === false) {
      return;
    }

    activateDirectEdit(element);
  });

  eventBus.on('autoPlace.end', 500, function(event) {
    activateDirectEdit(event.shape);
  });


  function activateDirectEdit(element, force) {
    logger.log('activateDirectEdit(element, force)');
    logger.log({ element, force });

    if (force || isAny(element.businessObject, [ ARCHIMATE_NODE ])) {
      directEditing.activate(element);
      logger.log('directEditing activated');
    }
  }

}

LabelEditingProvider.$inject = [
  'eventBus',
  'archimateFactory',
  'canvas',
  'directEditing',
  'modeling',
  'resizeHandles',
  'textRenderer',
  'selection',
  'injector',
  'pathMap'
];


/**
 * Activate direct editing for activities and text annotations.
 *
 * @param  {djs.model.Base} element
 *
 * @return {Object} an object with properties bounds (position and size), text and options
 */
LabelEditingProvider.prototype.activate = function(element) {

  // a line (from a note) has no name; a strength is changed in the Strength panel
  if (element.businessObject && element.businessObject.type === CONNECTION_LINE || isStrengthLabel(element)) {
    return;
  }

  // text
  var text = getLabel(element);

  if (text === undefined) {
    console.warn('no label available for this element ' + element);
    return;
  }

  var context = {
    text: text
  };

  // bounds
  var bounds = this.getEditingBBox(element);

  assign(context, bounds);

  var options = {};

  var labelTarget = element.labelTarget || element;

  // the name of a relationship or of a junction: the box grows with the text
  if (isLabelExternal(labelTarget)) {
    assign(context, {
      options: { autoResize: true }
    });

    return context;
  }

  // edit cursor is center vertically if texAlign contains '-middle'
  // else cursor is on top
  if (isAny(getViewElement(element), [ ARCHIMATE_NODE ])) {
    var textPosition = element.style.textPosition;
    if (textPosition === 'middle' && !this._isTextOuter(element)) {
      assign(options, {
        centerVertically: true,
      });
    }
  }


  assign(context, {
    options: options
  });

  return context;
};


// the name of a figure: under it or above it
LabelEditingProvider.prototype._isTextOuter = function(element) {
  return isFigureShown(element) && !!getFigureTextBox(this._pathMap, element).outer;
};


/**
 * Get the editing bounding box based on the element's size and position
 *
 * @param  {djs.model.Base} element
 *
 * @return {Object} an object containing information about position
 *                  and size (fixed or minimum and/or maximum)
 */
LabelEditingProvider.prototype.getEditingBBox = function(element) {
  logger.log('getEditingBBox(element)');
  logger.log(element);

  var canvas = this._canvas;

  // the name of a relationship or of a junction: on its label, or where its label will be
  var labelTarget = element.labelTarget || element;

  if (isLabelExternal(labelTarget)) {
    return this._getLabelEditingBBox(labelTarget);
  }

  // the text of a figure has its own place
  var textBox = isFigureShown(element) && getFigureTextBox(this._pathMap, element);

  var bbox = canvas.getAbsoluteBBox(textBox ? {
    x: element.x + textBox.x,
    y: element.y + textBox.y,
    width: textBox.width,
    height: textBox.height
  } : element);

  // default position
  var bounds = { x: bbox.x, y: bbox.y };

  var zoom = canvas.zoom();

  var defaultStyle = this._textRenderer.getDefaultStyle();

  // take zoom into account
  var defaultFontSize = defaultStyle.fontSize * zoom,
      defaultLineHeight = defaultStyle.lineHeight;

  var style = {
    fontFamily: this._textRenderer.getDefaultStyle().fontFamily,
    fontWeight: this._textRenderer.getDefaultStyle().fontWeight
  };


  if (isAny(element.businessObject, [ ARCHIMATE_NODE ])) {
    assign(bounds, {
      width: bbox.width,
      height: bbox.height
    });

    assign(style, {
      fontSize: defaultFontSize + 'px',
      lineHeight: defaultLineHeight,
      paddingTop: (4 * zoom) + 'px',
      paddingBottom: (5 * zoom) + 'px',
      paddingLeft: (4 * zoom) + 'px',
      paddingRight: (4 * zoom) + 'px'
    });
  }

  // the text being edited is bold as the drawn text (italic and color: see directEditing.activate)
  var fontStyle = element.style && element.style.fontStyle;
  if (hasFontStyle(fontStyle, 'bold')) {
    style.fontWeight = '700';
  }

  var textAlignment = element.style.textAlignment;
  if (textAlignment !== 'center') {
    assign(style, {
      textAlign: textAlignment,
    });
  }

  if (element.type === NOTE) {
    assign(bounds, {
      width: bbox.width,
      height: bbox.height,
      minWidth: 30 * zoom,
      minHeight: 10 * zoom
    });

    assign(style, {
      fontSize: defaultFontSize + 'px',
      lineHeight: defaultLineHeight,
      paddingTop: (4 * zoom) + 'px',
      paddingBottom: (5 * zoom) + 'px',
      paddingLeft: (4 * zoom) + 'px',
      paddingRight: (4 * zoom) + 'px'
    });
  }

  // the text being edited is in the font of the drawn text, at the zoom of the canvas
  if (isAny(element.businessObject, [ ARCHIMATE_NODE ]) && element.style) {
    assign(style, {
      fontFamily: getFontFamily(element.style.fontName),
      fontSize: pointsToPixels(element.style.fontSize) * zoom + 'px'
    });
  }

  // transparent edit box
  if (isAny(element.businessObject, [ ARCHIMATE_NODE ])) {
    assign(style, {
      backgroundColor: 'transparent'
    });
  }

  return { bounds: bounds, style: style };
};


/**
 * The editing box of the name of a relationship or of a junction: on its label, in its font,
 * white to hide the drawn name, a little larger than the name.
 *
 * @param {djs.model.Base} labelTarget
 */
LabelEditingProvider.prototype._getLabelEditingBBox = function(labelTarget) {
  var canvas = this._canvas,
      zoom = canvas.zoom(),
      label = getNameLabel(labelTarget),
      textStyle = getLabelStyle(labelTarget),
      padding = 2;

  // a hidden label (Show Label off) keeps its place
  var mid = label ? getMid(label) : getLabelMid(labelTarget),
      absoluteMid = canvas.getAbsoluteBBox({ x: mid.x, y: mid.y, width: 0, height: 0 });

  var fontSize = textStyle.fontSize * zoom,
      width = (Math.max(label ? label.width : 0, LABEL_WIDTH / 2) + 2 * padding) * zoom,
      height = (label ? label.height : textStyle.fontSize * textStyle.lineHeight) * zoom + 2 * padding * zoom;

  return {
    bounds: {
      x: absoluteMid.x - width / 2,
      y: absoluteMid.y - height / 2,
      width: width,
      height: height
    },
    style: {
      fontFamily: textStyle.fontFamily,
      fontWeight: textStyle.fontWeight,
      fontSize: fontSize + 'px',
      lineHeight: textStyle.lineHeight,
      paddingTop: padding * zoom + 'px',
      paddingBottom: padding * zoom + 'px',
      paddingLeft: padding * zoom + 'px',
      paddingRight: padding * zoom + 'px'
    }
  };
};


LabelEditingProvider.prototype.update = function(element, newLabel) {

  if (isEmptyText(newLabel)) {
    newLabel = null;
  }

  this._modeling.updateLabel(element, newLabel);
};



// helpers //////////////////////

function isEmptyText(label) {
  return !label || !label.trim();
}