import {
  assign
} from 'min-dash';

import { isJunction, JUNCTION_LABEL_WIDTH } from '../../util/JunctionUtil';

import {
  getLabel
} from './LabelUtil';

import { logger } from "../../util/Logger";

import { isAny, getViewElement, NOTE } from '../../util/ModelUtil';

import {
  getExternalLabelMid,
  isLabelExternal,
  hasExternalLabel,
  isLabel
} from '../../util/LabelUtil';
import { ARCHIMATE_NODE } from '../../metamodel/Concept';
import { hasFontStyle } from '../../util/StyleUtil';
import { getFontFamily, pointsToPixels } from '../../util/FontUtil';


export default function LabelEditingProvider(
    eventBus, archimateFactory, canvas, directEditing,
    modeling, resizeHandles, textRenderer) {

  this._archimateFactory = archimateFactory;
  this._canvas = canvas;
  this._modeling = modeling;
  this._textRenderer = textRenderer;

  directEditing.registerProvider(this);

  // listen to dblclick on non-root elements
  eventBus.on('element.dblclick', function(event) {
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
        style = element && element.style || {},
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
  'textRenderer'
];


/**
 * Activate direct editing for activities and text annotations.
 *
 * @param  {djs.model.Base} element
 *
 * @return {Object} an object with properties bounds (position and size), text and options
 */
LabelEditingProvider.prototype.activate = function(element) {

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

  // edit cursor is center vertically if texAlign contains '-middle'
  // else cursor is on top
  if (isAny(getViewElement(element), [ ARCHIMATE_NODE ])) {
    var textPosition = element.style.textPosition;
    if (textPosition === 'middle') {
      assign(options, {
        centerVertically: true,
      });
    }
  }

  // external labels
  if (isLabelExternal(element)) {
    assign(options, {
      autoResize: true
    });
  }


  assign(context, {
    options: options
  });

  return context;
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

  var target = element.label || element;

  var bbox = canvas.getAbsoluteBBox(target);

  var mid = {
    x: bbox.x + bbox.width / 2,
    y: bbox.y + bbox.height / 2
  };

  // default position
  var bounds = { x: bbox.x, y: bbox.y };

  var zoom = canvas.zoom();

  var defaultStyle = this._textRenderer.getDefaultStyle(),
      externalStyle = this._textRenderer.getExternalStyle();

  // take zoom into account
  var externalFontSize = externalStyle.fontSize * zoom,
      externalLineHeight = externalStyle.lineHeight,
      defaultFontSize = defaultStyle.fontSize * zoom,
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

  var width = 90 * zoom,
      paddingTop = 7 * zoom,
      paddingBottom = 4 * zoom;

  // external labels for events, data elements, gateways, groups and connections
  if (target.labelTarget) {
    assign(bounds, {
      width: width,
      height: bbox.height + paddingTop + paddingBottom,
      x: mid.x - width / 2,
      y: bbox.y - paddingTop
    });

    assign(style, {
      fontSize: externalFontSize + 'px',
      lineHeight: externalLineHeight,
      paddingTop: paddingTop + 'px',
      paddingBottom: paddingBottom + 'px'
    });
  }

  // external label not yet created
  if (isLabelExternal(target)
      && !hasExternalLabel(target)
      && !isLabel(target)) {
    
    var externalLabelMid = getExternalLabelMid(element);

    var absoluteBBox = canvas.getAbsoluteBBox({
      x: externalLabelMid.x,
      y: externalLabelMid.y,
      width: 0,
      height: 0
    });

    var height = externalFontSize + paddingTop + paddingBottom;

    assign(bounds, {
      width: width,
      height: height,
      x: absoluteBBox.x - width / 2,
      y: absoluteBBox.y - height / 2
    });

    assign(style, {
      fontSize: externalFontSize + 'px',
      lineHeight: externalLineHeight,
      paddingTop: paddingTop + 'px',
      paddingBottom: paddingBottom + 'px'
    });
  }

  // the name of a junction is under its circle
  if (isJunction(element)) {
    assign(bounds, {
      width: JUNCTION_LABEL_WIDTH * zoom,
      height: externalFontSize * externalLineHeight + paddingTop + paddingBottom,
      x: mid.x - JUNCTION_LABEL_WIDTH * zoom / 2,
      y: bbox.y + bbox.height
    });

    assign(style, {
      fontSize: externalFontSize + 'px',
      lineHeight: externalLineHeight,
      paddingTop: paddingTop + 'px',
      paddingBottom: paddingBottom + 'px'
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

  // transparent edit box, but on the white of the view under a junction: it hides the drawn name
  if (isAny(element.businessObject, [ ARCHIMATE_NODE ]) && !isJunction(element)) {
    assign(style, {
      backgroundColor: 'transparent'
    });
  }

  return { bounds: bounds, style: style };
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