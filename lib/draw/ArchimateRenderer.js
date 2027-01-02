import inherits from 'inherits-browser';

import {
  isObject,
  assign
} from 'min-dash';

import {
  query as domQuery
} from 'min-dom';

import {
  append as svgAppend,
  attr as svgAttr,
  create as svgCreate,
  classes as svgClasses
} from 'tiny-svg';

import BaseRenderer from 'diagram-js/lib/draw/BaseRenderer';

import {
  getDrawnText
} from '../features/label-editing/LabelUtil';

import {
  is,
  isAny,
  getPictoRef,
  getFigureRef,
  NOTE,
  NODE_CONTAINER,
} from '../util/ModelUtil';

import {
  ARCHIMATE_CONNECTION, ARCHIMATE_NODE,
  ASPECT_MOTIVATION, OTHER_GROUPING, RELATIONSHIP_JUNCTION_AND
} from '../metamodel/Concept';

import {
  getRectPath,
  getCirclePath,
  getCutCornerPath,
  getPictoOffset,
  PICTO_SIZE,
  COLOR_LAYER_MAP,
  BORDER_ASPECT_MAP,
  GROUPING_DASHARRAY,
  MOTIVATION_CORNER_CUT,
} from './ArchimateRendererUtil';

import Ids from 'ids';

var RENDERER_IDS = new Ids();

import { logger } from "../util/Logger";
import { isJunction } from '../util/JunctionUtil';
import { getLabelTextOptions, getStrength, isStrengthLabel } from '../util/LabelUtil';
import { hasFontStyle } from '../util/StyleUtil';
import { getFigureTextBox, getNodeImage, isFigureShown } from '../util/FigureUtil';
import { getImageUrl } from '../util/ImageUtil';
import { getSolidColor } from '../util/ColorUtil';
import { getFontFamily, pointsToPixels } from '../util/FontUtil';
import { createLine } from 'diagram-js/lib/util/RenderUtil';
import { RELATIONSHIP_ACCESS_READ, RELATIONSHIP_ACCESS_READWRITE, RELATIONSHIP_ACCESS_WRITE } from '../metamodel/Concept';

export const DEFAULT_NOTE_COLOR_RGBA = {r: '255', g: '255', b: '255', a: '100'};

const DEFAULT_STROKE_WIDTH = 1,
  DEFAULT_STROKE_COLOR = 'black',
  DEFAULT_FILL_COLOR = 'grey',
  DEFAULT_TEXT_COLOR = 'black',
  // the background of a label (the name of a relationship): the white of the view
  LABEL_BACKGROUND_COLOR = 'white',
  LABEL_BACKGROUND_PADDING = 2;

export default function ArchimateRenderer(
    config, eventBus, styles, pathMap,
    canvas, textRenderer, priority) {

  BaseRenderer.call(this, eventBus, priority);

  var self = this;

  var computeStyle = styles.computeStyle;

  // markers //////////

  var markers = {};

  var rendererId = RENDERER_IDS.next();

  // the arrows of a relationship grow with its line, moderately:
  // x1 at 1 px, x1.5 at 3 px, x2 at 5 px
  function getMarkerFactor(lineWidth) {
    return 1 + (Math.max(lineWidth || DEFAULT_STROKE_WIDTH, 1) - 1) / 4;
  }

  function marker(type, color, lineWidth) {
    var factor = getMarkerFactor(lineWidth);

    // a valid CSS id: diagram-js looks markers up with querySelector('marker#' + id)
    // when it previews a moved connection; no # of the color, no . of the factor
    var id = (type + '-' + color + '-' + factor + '-' + rendererId).replace(/[^\w-]/g, '_');

    if (!markers[id]) {
      createMarker(id, type, color);

      // the marker is drawn in pixels (markerUnits userSpaceOnUse): scale it
      var created = markers[id];
      svgAttr(created, {
        markerWidth: parseFloat(svgAttr(created, 'markerWidth')) * factor,
        markerHeight: parseFloat(svgAttr(created, 'markerHeight')) * factor
      });
    }

    return 'url(#' + id + ')';
  }

  function addMarker(id, options) {
    var attrs = assign({
      strokeWidth: DEFAULT_STROKE_WIDTH,
      strokeLinecap: 'round',
      strokeDasharray: 'none'
    }, options.attrs);

    var ref = options.ref || { x: 0, y: 0 };

    var scale = options.scale || 1;

    // fix for safari / chrome / firefox bug not correctly
    // resetting stroke dash array
    if (attrs.strokeDasharray === 'none') {
      attrs.strokeDasharray = [ 10000, 1 ];
    }

    var marker = svgCreate('marker');

    svgAttr(options.element, attrs);

    svgAppend(marker, options.element);

    svgAttr(marker, {
      id: id,
      viewBox: '0 0 20 20',
      refX: ref.x,
      refY: ref.y,
      markerWidth: 20 * scale,
      markerHeight: 20 * scale,
      // sized in pixels, not in line widths: marker() makes them grow moderately with the line
      markerUnits: 'userSpaceOnUse',
      orient: 'auto'
    });

    var defs = domQuery('defs', canvas._svg);

    if (!defs) {
      defs = svgCreate('defs');
      svgAppend(canvas._svg, defs);
    }

    svgAppend(defs, marker);

    markers[id] = marker;
  }

  function createMarker(id, type, color) {

    if (type === 'diamond-filled-start') {
      var associationStart = svgCreate('path');
      svgAttr(associationStart, { d: 'M 10 5 L 0 10 L 10 15 L 20 10 Z' });

      addMarker(id, {
        element: associationStart,
        attrs: {
          fill: color,
          stroke: color,
          strokeWidth: 1.5
        },
        ref: { x: -1, y: 10 },
        scale: 0.9
      });
    } else if (type === 'diamond-blank-start') {
      associationStart = svgCreate('path');
      svgAttr(associationStart, { d: 'M 10 5 L 0 10 L 10 15 L 20 10 Z' }); //M 11 5 L 1 10 L 11 15 L 21 10 Z

      addMarker(id, {
        element: associationStart,
        attrs: {
          fill: 'white',
          stroke: color,
          strokeWidth: 1.5
        },
        ref: { x: -1, y: 10 },
        scale: 0.9
      });
    } else if (type === 'opened-start') {
      associationStart = svgCreate('path');
      svgAttr(associationStart, { d: 'M 11 5 L 1 10 L 11 15' });

      addMarker(id, {
        element: associationStart,
        attrs: {
          fill: 'none',
          stroke: color,
          strokeWidth: 1.5
        },
        ref: { x: 0, y: 10 },
        scale: 0.9
      });
    } else if (type === 'opened-end') {
      var openedEnd = svgCreate('path');
      svgAttr(openedEnd, { d: 'M 1 5 L 11 10 L 1 15' });

      addMarker(id, {
        element: openedEnd,
        attrs: {
          fill: 'none',
          stroke: color,
          strokeWidth: 1.5
        },
        ref: { x: 12, y: 10 },
        scale: 0.9
      });
    } else if (type === 'half-opened-end') {
      openedEnd = svgCreate('path');
      svgAttr(openedEnd, { d: 'M 1 5 L 11 10' });

      addMarker(id, {
        element: openedEnd,
        attrs: {
          fill: 'none',
          stroke: color,
          strokeWidth: 1.5
        },
        ref: { x: 12, y: 10 },
        scale: 0.9
      });
    } else if (type === 'closed-filled-end') {
      var closedFilledEnd = svgCreate('path');
      svgAttr(closedFilledEnd, { d: 'M 1 5 L 11 10 L 1 15 Z' }); // larger arrowhead { d: 'M 1 3 L 11 10 L 1 17' });

      addMarker(id, {
        element: closedFilledEnd,
        attrs: {
          fill: color,
          stroke: 'none'
        },
        ref: { x: 11, y: 10 },
        scale: 1
      });
    } else if (type === 'closed-blank-end') {
      var closedBlankEnd = svgCreate('path');
      svgAttr(closedBlankEnd, { d: 'M 1 5 L 11 10 L 1 15 Z' });

      addMarker(id, {
        element: closedBlankEnd,
        attrs: {
          fill: 'white',
          stroke: color,
        },
        ref: { x: 11, y: 10 },
        scale: 1
      });
    } else if (type === 'dot-start') {
      var dotEnd = svgCreate('circle');
      svgAttr(dotEnd, { cx: 3, cy: 3, r: 3 });

      addMarker(id, {
        element: dotEnd,
        attrs: {
          fill: color,
          stroke: 'none'
        },
        ref: { x: 0, y: 3 },
        scale: 1
      });
    }
  }

  function drawCircle(parentGfx, width, height, offset, attrs) {

    if (isObject(offset)) {
      attrs = offset;
      offset = 0;
    }

    offset = offset || 0;

    attrs = computeStyle(attrs, {
      stroke: DEFAULT_STROKE_COLOR,
      strokeWidth: DEFAULT_STROKE_WIDTH,
      fill: DEFAULT_FILL_COLOR
    });

    if (attrs.fill === 'none') {
      delete attrs.fillOpacity;
    }

    var cx = width / 2,
        cy = height / 2;

    var circle = svgCreate('circle');
    svgAttr(circle, {
      cx: cx,
      cy: cy,
      r: Math.round((width + height) / 4 - offset)
    });
    svgAttr(circle, attrs);

    svgAppend(parentGfx, circle);

    return circle;
  }

  function drawRect(parentGfx, width, height, r, offset, attrs) {

    if (isObject(offset)) {
      attrs = offset;
      offset = 0;
    }

    offset = offset || 0;

    attrs = computeStyle(attrs, {
      stroke: DEFAULT_STROKE_COLOR,
      strokeWidth: DEFAULT_STROKE_WIDTH,
      fill: DEFAULT_FILL_COLOR
    });

    var rect = svgCreate('rect');
    svgAttr(rect, {
      x: offset,
      y: offset,
      width: width - offset * 2,
      height: height - offset * 2,
      rx: r,
      ry: r
    });
    svgAttr(rect, attrs);

    svgAppend(parentGfx, rect);

    return rect;
  }

  function drawLine(p, waypoints, attrs) {

    var newAttrs = computeStyle(attrs, [ 'no-fill' ], {
      stroke: DEFAULT_STROKE_COLOR,
      strokeWidth: DEFAULT_STROKE_WIDTH,
      fill: DEFAULT_FILL_COLOR
    });

    var line = createLine(waypoints, newAttrs);

    svgAppend(p, line);

    return line;
  }

  function drawPath(parentGfx, d, attrs) {
    attrs = computeStyle(attrs, [ 'no-fill' ], {
      strokeWidth: DEFAULT_STROKE_WIDTH,
      stroke: DEFAULT_STROKE_COLOR
    });

    var path = svgCreate('path');
    svgAttr(path, { d: d });
    svgAttr(path, attrs);

    svgAppend(parentGfx, path);

    return path;
  }


  function renderLabel(parentGfx, label, options) {

    options = assign({
      size: {
        width: 100
      }
    }, options);

    var text = textRenderer.createText(label || '', options);

    svgClasses(text).add('djs-label');

    svgAppend(parentGfx, text);

    return text;
  }

  // the width of the lines of a shape or a connection (lineWidth of the exchange format)
  function getLineWidth(element) {
    return element.style && element.style.lineWidth || DEFAULT_STROKE_WIDTH;
  }

  // textBox: the place of the text in the element (see getFigureTextBox), the whole element by default
  function renderEmbeddedLabel(parentGfx, element, align, fontStyle, textBox) {
    var box = textBox || { x: 0, y: 0, width: element.width, height: element.height };

    // diagram-js lays a text out at the top or in the middle only:
    // a text at the bottom is laid out at the top, then moved down
    var atBottom = box.outer ? box.outer === 'above' : /-bottom$/.test(align),
        atTop = atBottom || !!box.outer;

    var options = {
      box: box,
      align: atTop ? align.replace(/-\w+$/, '-top') : align,
      padding: textBox ? 2 : 5,
      style: {
        fill: element.style && element.style.fontColor || DEFAULT_TEXT_COLOR,

        // the font of the model (size in points), or the default font when the computer does not have it
        fontFamily: getFontFamily(element.style && element.style.fontName),
        fontSize: pointsToPixels(element.style && element.style.fontSize),
        fontWeight: hasFontStyle(fontStyle, 'bold') ? '700' : '500',
        fontStyle: hasFontStyle(fontStyle, 'italic') ? 'italic' : 'normal'
      },
    };

    var label = getDrawnText(element),
        text = renderLabel(parentGfx, label, options);

    var x = box.x,
        y = box.y;

    if (atBottom) {
      var shift = box.height - textRenderer.getDimensions(label || '', options).height;

      // a text above a figure goes up as it grows
      if (shift > 0 || box.outer) {
        y += shift;
      }
    }

    if (x || y) {
      svgAttr(text, { transform: 'translate(' + x + ', ' + y + ')' });
    }

    return text;
  }

  function renderExternalLabel(parentGfx, element) {

    var box = {
      width: 90,
      height: 30,
      x: element.width / 2 + element.x,
      y: element.height / 2 + element.y
    };

    return renderLabel(parentGfx, getDrawnText(element), {
      box: box,
      fitBox: true,
      style: assign(
        {},
        textRenderer.getExternalStyle(),
        {
          fill: DEFAULT_TEXT_COLOR
        }
      )
    });
  }

  function renderArchimateConnection(parentGfx, connection, attrs) {
    attrs = assign({
          stroke: connection.style.lineColor,
          strokeWidth: getLineWidth(connection),
          strokeLinecap: 'none', //'round',
          strokeLinejoin: 'round',
          fill: 'none'
        }, attrs);

    return drawLine(parentGfx, connection.waypoints, attrs);
  }


  // as large as possible in the middle of the bounds
  function drawImage(parentGfx, image, bounds) {
    var gfx = svgCreate('image', assign({ href: getImageUrl(image) }, bounds));

    svgAppend(parentGfx, gfx);

    return gfx;
  }

  function renderFigureLabel(parentGfx, shape) {
    renderEmbeddedLabel(parentGfx, shape, shape.style.textAlignment + '-' + shape.style.textPosition,
      shape.style.fontStyle, getFigureTextBox(pathMap, shape));
  }

  // the icon of the element, or the image of the node, in place of the box
  function renderFigure(parentGfx, shape) {
    var image = getNodeImage(shape);

    if (image) {
      var gfx = drawImage(parentGfx, image, { x: 0, y: 0, width: shape.width, height: shape.height });

      renderFigureLabel(parentGfx, shape);

      return gfx;
    }

    var lineWidth = getLineWidth(shape),
        solidColor = getSolidColor(shape.style.lineColor);

    var paths = pathMap.getFigureParts(getPictoRef(shape.type), {
      x: 0, y: 0, width: shape.width, height: shape.height
    }).map(function(part) {
      var attrs = {
        fill: part.fill === 'stroke' ? solidColor : part.fill || shape.style.fillColor,
        stroke: part.stroke || (part.width ? solidColor : shape.style.lineColor),
        strokeWidth: Math.max(part.width || 0, lineWidth),
        strokeLinejoin: part.width ? 'miter' : 'round'
      };

      if (part.dash) {
        attrs.strokeDasharray = part.dash;
      }

      return drawPath(parentGfx, part.d, attrs);
    });

    renderFigureLabel(parentGfx, shape);

    return paths[0];
  }

  function renderArchimateShape(parentGfx, shape) {
    logger.log({ parentGfx, shape });

    if (isFigureShown(shape)) {
      return renderFigure(parentGfx, shape);
    }

    var elementType = shape.type,
      defaultColorLayer = COLOR_LAYER_MAP.get(shape.layer),
      borderRadius = BORDER_ASPECT_MAP.get(shape.aspect);

    var attrs = {
      fill: shape.style.fillColor,
      stroke: shape.style.lineColor,
      strokeWidth: getLineWidth(shape)
    };

    if (elementType === OTHER_GROUPING) {
      attrs.strokeDasharray = GROUPING_DASHARRAY;
    }

    var figure;

    if (shape.aspect === ASPECT_MOTIVATION) {
      figure = drawPath(parentGfx, getCutCornerPath({
        x: 0, y: 0, width: shape.width, height: shape.height
      }, MOTIVATION_CORNER_CUT), assign({ strokeWidth: DEFAULT_STROKE_WIDTH }, attrs));
    } else {
      figure = drawRect(parentGfx, shape.width, shape.height, borderRadius, attrs);
    }

    var align = shape.style.textAlignment+'-'+shape.style.textPosition, // || 'center-middle',
      fontStyle = shape.style.fontStyle;

    renderEmbeddedLabel(parentGfx, shape, align, fontStyle);

    var pictoRef = getPictoRef(elementType),
      pictoOffset = getPictoOffset(shape.aspect),
      image = getNodeImage(shape);

    if (image) {
      drawImage(parentGfx, image, { x: shape.width - pictoOffset, y: 2, width: PICTO_SIZE, height: PICTO_SIZE });

      return figure;
    }

    pathMap.getParts(pictoRef).forEach(function(part) {
      var pathData = pathMap.getScaledPath(pictoRef, {
        part: part,
        xScaleFactor: 1,
        yScaleFactor: 1,
        containerWidth: shape.width,
        containerHeight: shape.height,
        position: {
          mx: ((shape.width - pictoOffset) / shape.width),
          my: (2 / shape.height)
        }
      });

      var fill = shape.style.fillColor;

      if (part.fill === 'stroke') {
        fill = DEFAULT_STROKE_COLOR;
      } else if (part.fill === 'none') {
        fill = 'none';
      }

      var attrs = {
        strokeWidth: part.width || 0.8,
        fill: fill,
        stroke: part.stroke || DEFAULT_STROKE_COLOR
      };

      if (part.dash) {
        attrs.strokeDasharray = part.dash;
      }

      drawPath(parentGfx, pathData, attrs);
    });

    return figure;
  }

  this.handlers = {
    [ARCHIMATE_NODE]: function(parentGfx, shape) {

      // <node xsi:type="Container">: a visual group
      if (shape.type === NODE_CONTAINER) {
        return self.handlers['archimate:Container'](parentGfx, shape);
      }

      if (isJunction(shape)) {
        return self.handlers['archimate:Junction'](parentGfx, shape);
      }

      if (shape.type === NOTE) {
        logger.log(shape);

        var figureRef = getFigureRef(NOTE);
  
        var pathData = pathMap.getScaledPath(figureRef, {
          xScaleFactor: 1,
          yScaleFactor: 1,
          containerWidth: shape.width,
          containerHeight: shape.height,
          position: {
            mx: 0.0,
            my: 0.0
          }
        });
  
        var figure = drawPath(parentGfx, pathData, {
          strokeWidth: getLineWidth(shape),
          fill: shape.style.fillColor,
          stroke: shape.style.lineColor
        });
  
        var align = shape.style.textAlignment+'-'+shape.style.textPosition, // || 'left-top',
        fontStyle = shape.style.fontStyle;
  
        renderEmbeddedLabel(parentGfx, shape, align, fontStyle);
    
        return figure;

      } else {

        return renderArchimateShape(parentGfx, shape);
      }
    },

    'archimate:Container': function(parentGfx, element) {
      logger.log(element);

      var figure = drawRect(parentGfx, element.width, element.height, 0, {
        stroke: 'black',
        strokeWidth: getLineWidth(element),
        strokeDasharray: '3,3',
        fill: 'none',
        pointerEvents: 'none'
      });

      var align = element.style.textAlignment+'-'+element.style.textPosition, // || 'center-middle',
      fontStyle = element.style.fontStyle;

      renderEmbeddedLabel(parentGfx, element, align, fontStyle);

      return figure;
    },

    // a junction: a circle, filled for And, empty for Or; no name
    'archimate:Junction': function(parentGfx, shape) {
      var lineColor = shape.style.lineColor || DEFAULT_STROKE_COLOR;

      // its name is a label of its own: see 'label'
      return drawCircle(parentGfx, shape.width, shape.height, getLineWidth(shape) / 2, {
        stroke: lineColor,
        strokeWidth: getLineWidth(shape),
        fill: shape.type === RELATIONSHIP_JUNCTION_AND ? lineColor : 'white'
      });
    },

    // the name of a relationship or of a junction, in the font of its element
    'label': function(parentGfx, element) {
      var labelTarget = element.labelTarget;

      if (!labelTarget) {
        return renderExternalLabel(parentGfx, element);
      }

      // a white background: the label hides the line of its relationship under it
      var background = svgCreate('rect', {
        x: -LABEL_BACKGROUND_PADDING,
        y: -LABEL_BACKGROUND_PADDING,
        width: element.width + 2 * LABEL_BACKGROUND_PADDING,
        height: element.height + 2 * LABEL_BACKGROUND_PADDING,
        rx: 2,
        ry: 2
      });

      svgAttr(background, {
        fill: LABEL_BACKGROUND_COLOR,
        stroke: 'none'
      });

      svgClasses(background).add('ajs-label-background');
      svgAppend(parentGfx, background);

      // the label of the connexion or the junction node, or the strength of an Influence relationship
      var text = isStrengthLabel(element) ? getStrength(labelTarget) : getDrawnText(labelTarget);

      return renderLabel(parentGfx, text, getLabelTextOptions(labelTarget, element.width));
    },

    'Line': function(parentGfx, connection) {
      var attrs = {
            strokeDasharray: '9,3,3,3',//'20,5,5,5,5,5',
            // stroke: toRgbaString(BLACK_SHADOW_RGBA)
          };

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Access': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            strokeDasharray: '2, 2',
          };

      if (connection.typeOption === RELATIONSHIP_ACCESS_WRITE || 
          connection.typeOption === RELATIONSHIP_ACCESS_READWRITE) {
        attrs.markerEnd = marker('opened-end', color, getLineWidth(connection));
      }

      if (connection.typeOption === RELATIONSHIP_ACCESS_READ || 
          connection.typeOption === RELATIONSHIP_ACCESS_READWRITE) {
        attrs.markerStart = marker('opened-start', color, getLineWidth(connection));
      }

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Aggregation': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            markerStart: marker('diamond-blank-start', color, getLineWidth(connection))
          };

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Assignment': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            markerStart: marker('dot-start', color, getLineWidth(connection)),
            markerEnd: marker('closed-filled-end', color, getLineWidth(connection))
          };

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Association': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {};

      if (connection.typeOption) {
        attrs.markerEnd = marker('half-opened-end', color, getLineWidth(connection));
      }

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Composition': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            markerStart: marker('diamond-filled-start', color, getLineWidth(connection))
          };

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Flow': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            strokeDasharray: '6, 3',
            markerEnd: marker('closed-filled-end', color, getLineWidth(connection))
          };

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Influence': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            strokeDasharray: '6, 3',
            markerEnd: marker('opened-end', color, getLineWidth(connection))
          };

      // TODO vbo add modifier management
      // connection.typeOption
      
      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Realization': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            strokeDasharray: '2, 2',
            markerEnd: marker('closed-blank-end', color, getLineWidth(connection))
          };

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Serving': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            markerEnd: marker('opened-end', color, getLineWidth(connection))
          };

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Specialization': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            markerEnd: marker('closed-blank-end', color, getLineWidth(connection))
          };

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

    'Triggering': function(parentGfx, connection) {
      var color = connection.style.lineColor;
      var attrs = {
            markerEnd: marker('closed-filled-end', color, getLineWidth(connection))
          };

      return renderArchimateConnection(parentGfx, connection, attrs);
    },

  };

  this._getFigureOutline = function(shape) {
    return pathMap.getFigureOutline(getPictoRef(shape.type), shape);
  };

  // extension API, use at your own risk
  this._drawPath = drawPath;

}


inherits(ArchimateRenderer, BaseRenderer);

ArchimateRenderer.$inject = [
  'config.archimateRenderer',
  'eventBus',
  'styles',
  'pathMap',
  'canvas',
  'textRenderer'
];


ArchimateRenderer.prototype.canRender = function(element) {

  // a label: the name of a relationship or of a junction
  return !!element.labelTarget || isAny(element.businessObject, [ARCHIMATE_NODE, ARCHIMATE_CONNECTION]);
};

ArchimateRenderer.prototype.drawConnection = function(parentGfx, element) {
  var type = element.type;
  var h = this.handlers[type];

  if (!h) {
    return BaseRenderer.prototype.drawConnection.apply(this, [ parentGfx, element ]);
  } else {
    return h(parentGfx, element);
  }
};

ArchimateRenderer.prototype.drawShape = function(parentGfx, element) {
  var type;

  if (element.labelTarget) {
    type = 'label';
  } else if (is(element.businessObject, ARCHIMATE_NODE)) {
    type = ARCHIMATE_NODE;
  } else {
    type = element.type;
  }

  var h = this.handlers[type];
  return h(parentGfx, element);
};

ArchimateRenderer.prototype.getShapePath = function(element) {

  if (isJunction(element)) {
    return getCirclePath(element);
  }

  if (isFigureShown(element)) {
    return !getNodeImage(element) && this._getFigureOutline(element) || getRectPath(element);
  }

  if (element.aspect === ASPECT_MOTIVATION) {
    return getCutCornerPath(element, MOTIVATION_CORNER_CUT);
  }

  return getRectPath(element);
};

