import { evaluate } from 'mathjs/number';
import { assign } from 'min-dash';

/**
 * Map containing SVG paths needed by Renderer.
 */
export default function PathMap() {

  /**
   * Contains a map of path elements
   *
   * <h1>Path definition</h1>
   * A parameterized path is defined like this:
   * <pre>
   * 'GATEWAY_PARALLEL': {
   *   d: 'm {mx},{my} {e.x0},0 0,{e.x1} {e.x1},0 0,{e.y0} -{e.x1},0 0,{e.y1} ' +
          '-{e.x0},0 0,-{e.y1} -{e.x1},0 0,-{e.y0} {e.x1},0 z',
   *   height: 17.5,
   *   width:  17.5,
   *   heightElements: [2.5, 7.5],
   *   widthElements: [2.5, 7.5]
   * }
   * </pre>
   * <p>It's important to specify a correct <b>height and width</b> for the path as the scaling
   * is based on the ratio between the specified height and width in this object and the
   * height and width that is set as scale target (/!\ x,y coordinates will be scaled with
   * individual ratios).</p>
   * <p>The '<b>heightElements</b>' and '<b>widthElements</b>' array must contain the values that will be scaled.
   * The scaling is based on the computed ratios.
   * Coordinates on the y axis should be in the <b>heightElement</b>'s array, they will be scaled using
   * the computed ratio coefficient.
   * In the parameterized path the scaled values can be accessed through the 'e' object in {} brackets.
   *   <ul>
   *    <li>The values for the y axis can be accessed in the path string using {e.y0}, {e.y1}, ....</li>
   *    <li>The values for the x axis can be accessed in the path string using {e.x0}, {e.x1}, ....</li>
   *   </ul>
   *   The numbers x0, x1 respectively y0, y1, ... map to the corresponding array index.
   * </p>
   *
   * <p>A pictogram has a '<b>figure</b>': how the element is drawn in place of the box.
   *   <ul>
   *    <li>x, y, width, height: the bounds of its drawing, without the width of its lines</li>
   *    <li>parts: a drawing of its own, close to the pictogram (else the pictogram itself)</li>
   *    <li>text: the place of the name in it: the figure is stretched to the bounds of the node (else
   *    it keeps its proportions, and the name follows the text position of the node)</li>
   *    <li>keep: what is not stretched, from each side: a band, a corner, a tab. grow: the
   *    left and right ends follow the 'height' of the node, a round end stays round, or its
   *    'scale', a point leaves its room to the name in a narrow node</li>
   *    <li>heightShare: the height of the figure at first, for a box of height 1 (1 by default)</li>
   *    <li>outline: the connexions stop on the drawing (else on the rectangle around it, for a
   *    drawing that is open or has thin ends)</li>
   *   </ul>
   * </p>
   */
  this.pathMap = {

    'PICTO_ACTOR': {
      figure: { x: 5.5, y: 0.5, width: 8, height: 17.5 },
      d: 'm {mx},{my} m 5.5 9.5 h 8 m -4 3.5 l 4 5 m -4 -5 l -4 5 m 4 -11.5 v 6.5 m 0 -12.5 a 0.5 0.5 90 0 0 0 6 a 0.5 0.5 90 0 0 0 -6 z',
      height: 18,
      width: 8,
      heightElements: [],
      widthElements: []
    },

    'PICTO_ROLE': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 15, right: 30, grow: 'scale' },
        text: { x: 6, y: 0, width: 84, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 15 0 l 90 0 a 15 27.5 0 0 1 0 55 l -90 0 a 15 27.5 0 0 1 0 -55 z' },
          { d: 'm {mx},{my} m 105 55 a 15 27.5 0 0 1 0 -55', fill: 'none' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 4.5 4 l 9 0 a 4 5 0 0 1 0 10 l -9 0 a 4 5 0 0 1 0 -10 z' },
        { d: 'm {mx},{my} m 13.5 14 a 4 5 0 0 1 0 -10', fill: 'none' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },
 
    'PICTO_CONTRACT': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { top: 12, bottom: 12 },
        text: { x: 0, y: 12, width: 120, height: 31 },
        parts: [
          { d: 'm {mx},{my} m 0 0 l 120 0 l 0 55 l -120 0 z' },
          { d: 'm {mx},{my} m 0 12 l 120 0 m -120 31 l 120 0', fill: 'none' }
        ]
      },
      d: 'm {mx},{my} m 1.5 2.5 l 15 0 l 0 13 l -15 0 z m 0 4 l 15 0 m -15 5 l 15 0',
      height: 13,
      width: 15,
      heightElements: [],
      widthElements: []
    },

    'PICTO_REPRESENTATION': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { top: 12, bottom: 26 },
        text: { x: 0, y: 12, width: 120, height: 33 },
        parts: [
          { d: 'm {mx},{my} m 0 0 l 120 0 l 0 49 c -60 -20 -60 20 -120 0 z' },
          { d: 'm {mx},{my} m 0 12 l 120 0', fill: 'none' }
        ]
      },
      d: 'm {mx},{my} m 1.5 2.5 l 15 0 l 0 11.5 c -7.5 -5 -7.5 5 -15 0 z m 0 4 l 15 0',
      height: 13,
      width: 15,
      heightElements: [],
      widthElements: []
    },

    'PICTO_PRODUCT': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { top: 12 },
        text: { x: 0, y: 12, width: 120, height: 43 },
        parts: [
          { d: 'm {mx},{my} m 0 0 l 120 0 l 0 55 l -120 0 z' },
          { d: 'm {mx},{my} m 0 12 l 64 0 l 0 -12', fill: 'none' }
        ]
      },
      d: 'm {mx},{my} m 1.5 2.5 l 15 0 l 0 13 l -15 0 z m 0 4 l 8 0 m 0 -4 l 0 4',
      height: 13,
      width: 15,
      heightElements: [],
      widthElements: []
    },

    'PICTO_COMPONENT': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 18, top: 44 },
        text: { x: 18, y: 0, width: 102, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 9 0 l 111 0 l 0 55 l -111 0 l 0 -11 l -9 0 l 0 -11 l 9 0 l 0 -11 l -9 0 l 0 -11 l 9 0 z' },
          { d: 'm {mx},{my} m 9 11 l 9 0 l 0 11 l -9 0 m 0 11 l 9 0 l 0 11 l -9 0', fill: 'none' }
        ]
      },
      d: 'm {mx},{my} m 4.5 4.5 l 0 -3 l 12 0 l 0 15 l -12 0 l 0 -3 m -3 -3 l 6 0 l 0 3 l -6 0 z m 3 0 l 0 -3 m -3 -3 l 6 0 l 0 3 l -6 0 z',
      height: 15,
      width: 15,
      heightElements: [],
      widthElements: []
    },

    'PICTO_COLLABORATION': {
      figure: { x: 0.5, y: 3.5, width: 17, height: 11, outline: true },
      d:'m {mx},{my} m 0.5 9 a 1 1 90 0 0 11 0 a 1 1 90 0 0 -11 0 m 17 0 a 1 1 90 0 0 -11 0 a 1 1 90 0 0 11 0',
      height: 11,
      width: 17,
      heightElements: [],
      widthElements: []
    },

    'PICTO_EVENT': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 16, right: 27.5, grow: 'height' },
        text: { x: 13, y: 0, width: 105, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 0 0 l 92.5 0 a 27.5 27.5 0 0 1 0 55 l -92.5 0 l 16 -27.5 z' }
        ]
      },
      d:'m {mx},{my} m 0.5 3.5 l 12 0 c 6.5 0 6.5 11 0 11 l -12 0 l 3.5 -5.5 z',
      height: 11,
      width: 17,
      heightElements: [],
      widthElements: []
    },

    'PICTO_FUNCTION': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { top: 12, bottom: 12 },
        text: { x: 6, y: 7, width: 108, height: 36 },
        parts: [
          { d: 'm {mx},{my} m 60 0 l 60 12 l 0 43 l -60 -12 l -60 12 l 0 -43 z' }
        ]
      },
      d:'m {mx},{my} m 9 2 l -6.5 5.5 l 0 8.5 l 6.5 -5.5 l 6.5 5.5 l 0 -8.5 z',
      height: 14,
      width: 13,
      heightElements: [],
      widthElements: []
    },

    'PICTO_PROCESS': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { right: 32, grow: 'scale' },
        text: { x: 0, y: 8, width: 108, height: 39 },
        parts: [
          { d: 'm {mx},{my} m 0 8 l 88 0 l 0 -8 l 32 27.5 l -32 27.5 l 0 -8 l -88 0 z' }
        ]
      },
      d: 'm {mx},{my} m 0.5 6.5 l 9 0 l 0 -4 l 8 6.5 l -8 6.5 l 0 -4 l -9 0 z',
      height: 13,
      width: 17,
      heightElements: [],
      widthElements: []
    },

    'PICTO_INTERFACE': {
      figure: { x: 0.5, y: 4.5, width: 17, height: 10 },
      d:'m {mx},{my} m 7.5 9.5 h -7 m 17 0 a 5 5 90 0 0 -10 0 a 5 5 90 0 0 10 0 z',
      height: 10,
      width: 17,
      heightElements: [],
      widthElements: []
    },

    'PICTO_SERVICE': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 27.5, right: 27.5, grow: 'height' },
        text: { x: 10, y: 0, width: 100, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 27.5 0 l 65 0 a 27.5 27.5 0 0 1 0 55 l -65 0 a 27.5 27.5 0 0 1 0 -55 z' }
        ]
      },
      d:'m {mx},{my} m 5 4.5 l 8 0 a 1 1 90 0 1 0 9 l -8 0 a 1 1 90 0 1 0 -9',
      height: 9,
      width: 17,
      heightElements: [],
      widthElements: []
    },

    'PICTO_INTERACTION': {
      figure: { x: 1.5, y: 2, width: 15, height: 14 },
      d:'m {mx},{my} m 10.5 2 q 6 0 6 7 q 0 7 -6 7 z m -3 14 q -6 0 -6 -7 q 0 -7 6 -7 z',
      height: 14,
      width: 15,
      heightElements: [],
      widthElements: []
    },

    'PICTO_OBJECT': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { top: 12 },
        text: { x: 0, y: 12, width: 120, height: 43 },
        parts: [
          { d: 'm {mx},{my} m 0 0 l 120 0 l 0 55 l -120 0 z' },
          { d: 'm {mx},{my} m 0 12 l 120 0', fill: 'none' }
        ]
      },
      d:'m {mx},{my} m 1.5 2.5 l 15 0 l 0 13 l -15 0 z m 0 4 l 15 0',
      height: 13,
      width: 15,
      heightElements: [],
      widthElements: []
    },

    'PICTO_CAPABILITY': {
      figure: { x: 1.5, y: 1.5, width: 15, height: 15, outline: true },
      d:'m {mx},{my} m 16.5 1.5 l -5 0 l 0 5 l -5 0 l 0 5 l -5 0 l 0 5 l 15 0 z m -10 10 l 10 0 m -5 -5 l 0 10 m -5 -5 l 0 5 m 5 -10 l 5 0',
      height: 15,
      width: 15,
      heightElements: [],
      widthElements: []
    },

    'PICTO_RESOURCE': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 30, right: 20, top: 8, bottom: 8 },
        text: { x: 32, y: 0, width: 76, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 8 0 l 92 0 a 8 8 0 0 1 8 8 l 0 9 l 8 0 a 4 4 0 0 1 4 4 l 0 13 a 4 4 0 0 1 -4 4 l -8 0 l 0 9 a 8 8 0 0 1 -8 8 l -92 0 a 8 8 0 0 1 -8 -8 l 0 -39 a 8 8 0 0 1 8 -8 z' },
          { d: 'm {mx},{my} m 108 17 l 0 21 m -96 -26 l 0 31 m 9 -31 l 0 31 m 9 -31 l 0 31', fill: 'none' }
        ]
      },
      d:'m {mx},{my} m 15.5 7 l 0 -2 l -1.5 -1.5 l -12 0 l -1.5 1.5 l 0 8 l 1.5 1.5 l 12 0 l 1.5 -1.5 l 0 -2 l 1.5 0 l 0.5 -0.5 l 0 -3 l -0.5 -0.5 z m -8 -2 l 0 8 m -4 -8 l 0 8 m 2 0 l 0 -8 m 10 2 l 0 4',
      height: 11,
      width: 17,
      heightElements: [],
      widthElements: []
    },

    'PICTO_VALUE_STREAM': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 22, right: 22, grow: 'scale' },
        text: { x: 22, y: 0, width: 84, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 0 0 l 98 0 l 22 27.5 l -22 27.5 l -98 0 l 22 -27.5 z' }
        ]
      },
      d:'m {mx},{my} m 17 9 l -5 -6.5 l -11 0 l 5 6.5 l -5 6.5 l 11 0 z',
      height: 13,
      width: 16,
      heightElements: [],
      widthElements: []
    },

    'PICTO_COURSE_OF_ACTION': {
      figure: { x: 2.78, y: 0.5, width: 14.72, height: 17 },
      parts: [
        { d: 'm {mx},{my} m 6.5 6 a 1 1 90 0 0 11 0 a 1 1 90 0 0 -11 0 m 2.5 0 a 1 1 90 0 0 6 0 a 1 1 90 0 0 -6 0 m 2.5 0.5 a 1 1 90 0 0 1 0 a 1 1 90 0 0 0 -1 a 1 1 90 0 0 -1 0 a 1 1 90 0 0 0 1' },
        { d: 'm {mx},{my} m 8 10 l -0.5 4 l -3.5 -3.5 z', fill: 'stroke' },
        { d: 'm {mx},{my} m 5.5 11.5 q -3.5 2.5 -2.5 6 l 1 0 q -1 -3.5 2.5 -5 z', fill: 'stroke' }
      ],
      height: 15,
      width: 15,
      heightElements: [],
      widthElements: []
    },

    'PICTO_ARTIFACT': {
      figure: { x: 3.5, y: 1.5, width: 11, height: 15, outline: true },
      d:'m {mx},{my} m 3.5 1.5 l 6 0 l 5 5 l 0 10 l -11 0 l 0 -15 m 11 5 l -5 0 l 0 -5',
      height: 15,
      width: 11,
      heightElements: [],
      widthElements: []
    },

    'PICTO_NODE': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 12, right: 12, top: 12, bottom: 12 },
        text: { x: 0, y: 12, width: 108, height: 43 },
        parts: [
          { d: 'm {mx},{my} m 0 12 l 12 -12 l 108 0 l 0 43 l -12 12 l -108 0 z' },
          { d: 'm {mx},{my} m 0 12 l 108 0 l 0 43 m 0 -43 l 12 -12', fill: 'none' }
        ]
      },
      d:'m {mx},{my} m 1.5 5.5 l 11 0 l 0 11 l -11 0 l 0 -11 l 4 -4 l 11 0 l 0 11 l -4 4 m 0 -11 l 4 -4',
      height: 15,
      width: 15,
      heightElements: [],
      widthElements: []
    },

    'PICTO_SYSTEM_SOFTWARE': {
      figure: { x: 2.5, y: 2.5, width: 13, height: 13, outline: true },
      d:'m {mx},{my} m 2.5 10 a 1 1 90 0 0 11 0 a 1 1 90 0 0 -11 0 m 7.29 -7.5 a 5.5 5.5 90 0 0 -4.544 2.7392 a 5.5 5.5 90 0 1 8.254 4.7608 a 5.5 5.5 90 0 1 -0.7353 2.7473 a 5.5 5.5 90 0 0 2.7353 -4.7473 a 5.5 5.5 90 0 0 -5.71 -5.5',
      height: 13,
      width: 13,
      heightElements: [],
      widthElements: []
    },

    'PICTO_PATH': {
      // as long as a default node: the heads of the pictogram, and a longer line
      figure: {
        x: 0, y: 0, width: 120, height: 55,
        parts: [
          { d: 'm {mx},{my} m 27.5 0 l -27.5 27.5 l 27.5 27.5 m 65 -55 l 27.5 27.5 l -27.5 27.5', fill: 'none', width: 2 },
          { d: 'm {mx},{my} m 11 27.5 l 14 0 m 7 0 l 14 0 m 7 0 l 14 0 m 7 0 l 14 0 m 7 0 l 14 0', fill: 'none', width: 2 }
        ]
      },
      // lines only: enlarged, the open arrows are not filled
      parts: [
        { d: 'm {mx},{my} m 6 3.5 l -5 5.1 m 0 -0.2 l 5 5.099 m 6 -10 l 5 5.101 m 0 -0.2 l -5 5.099 m -9 -5 l 3 0 m 1.5 0 l 3 0 m 1.5 0 l 3 0', fill: 'none' }
      ],
      height: 10,
      width: 16,
      heightElements: [],
      widthElements: []
    },

    'PICTO_COMMUNICATION_NETWORK': {
      figure: { x: 1, y: 2, width: 16, height: 14 },
      d:'m {mx},{my} m 1 13.5 a 1 1 90 0 0 5 0 a 1 1 90 0 0 -5 0 m 2 -9 a 1 1 90 0 0 5 0 a 1 1 90 0 0 -5 0 m 14 0 a 1 1 90 0 0 -5 0 a 1 1 90 0 0 5 0 m -7 9 a 1 1 90 0 0 5 0 a 1 1 90 0 0 -5 0 m -2 -9 l 4 0 m -6 9 l 4 0 m -6.5 -2.5 l 2 -4 m 7 4 l 2 -4',
      height: 13,
      width: 13,
      heightElements: [],
      widthElements: []
    },

    'PICTO_DEVICE': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 14, right: 14, top: 6, bottom: 17 },
        text: { x: 0, y: 0, width: 120, height: 44 },
        parts: [
          { d: 'm {mx},{my} m 14 44 l -14 11 l 120 0 l -14 -11 z' },
          { d: 'm {mx},{my} m 6 0 l 108 0 a 6 6 0 0 1 6 6 l 0 32 a 6 6 0 0 1 -6 6 l -108 0 a 6 6 0 0 1 -6 -6 l 0 -32 a 6 6 0 0 1 6 -6 z' }
        ]
      },
      d:'m {mx},{my} m 5 11.5 l -3.5 4 l 15 0 l -3.5 -4 m -11.5 -2 l 0 -5 a 2 2 90 0 1 2 -2 l 11 0 a 2 2 90 0 1 2 2 l 0 5 a 2 2 90 0 1 -2 2 l -11 0 a 2 2 90 0 1 -2 -2',
      height: 13,
      width: 13,
      heightElements: [],
      widthElements: []
    },

    // ArchiMate 3.2 pictograms of the physical, motivation, implementation & migration and other elements
    // parts are drawn in order; fill: 'shape' (color of the element, default), 'stroke' (solid) or 'none' (transparent)
    'PICTO_EQUIPMENT': {
      figure: { x: 0.83, y: 0.55, width: 16.62, height: 16.62 },
      parts: [
        { d: 'm {mx},{my} m 8.56 8.31 l 1.54 -1.23 l 0.82 0.82 l -1.23 1.54 l 0.52 1.26 l 1.96 0.22 l 0 1.16 l -1.96 0.22 l -0.52 1.26 l 1.23 1.54 l -0.82 0.82 l -1.54 -1.23 l -1.26 0.52 l -0.22 1.96 l -1.16 0 l -0.22 -1.96 l -1.26 -0.52 l -1.54 1.23 l -0.82 -0.82 l 1.23 -1.54 l -0.52 -1.26 l -1.96 -0.22 l 0 -1.16 l 1.96 -0.22 l 0.52 -1.26 l -1.23 -1.54 l 0.82 -0.82 l 1.54 1.23 l 1.26 -0.52 l 0.22 -1.96 l 1.16 0 l 0.22 1.96 z m -3.76 3.19 a 1.7 1.7 0 1 0 3.4 0 a 1.7 1.7 0 1 0 -3.4 0 z', width: 0.6 },
        { d: 'm {mx},{my} m 10.8 6.33 l -1.92 0.4 l -0.31 -1.17 l 1.87 -0.61 l 0.32 -1.19 l -1.31 -1.47 l 0.86 -0.86 l 1.47 1.31 l 1.19 -0.32 l 0.61 -1.87 l 1.17 0.31 l -0.4 1.92 l 0.87 0.87 l 1.92 -0.4 l 0.31 1.17 l -1.87 0.61 l -0.32 1.19 l 1.31 1.47 l -0.86 0.86 l -1.47 -1.31 l -1.19 0.32 l -0.61 1.87 l -1.17 -0.31 l 0.4 -1.92 z m 1.1 -1.33 a 1.1 1.1 0 1 0 2.2 0 a 1.1 1.1 0 1 0 -2.2 0 z', width: 0.6 }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_FACILITY': {
      figure: { x: 0.5, y: 1, width: 16.5, height: 16, outline: true },
      parts: [
        { d: 'm {mx},{my} m 0.5 17 l 0 -16 l 3 0 l 0 9 l 4.5 -3.5 l 0 3.5 l 4.5 -3.5 l 0 3.5 l 4.5 -3.5 l 0 10.5 z' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_DISTRIBUTION_NETWORK': {
      // as long as a default node: the heads of the pictogram, and a longer body
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        parts: [
          { d: 'm {mx},{my} m 0 27.5 l 12.7 -12.7 l 94.6 0 l 12.7 12.7 l -12.7 12.7 l -94.6 0 z', stroke: 'none' },
          { d: 'm {mx},{my} m 12.7 14.8 l 94.6 0 m -94.6 25.4 l 94.6 0', fill: 'none' },
          { d: 'm {mx},{my} m 27.5 0 l -27.5 27.5 l 27.5 27.5 m 65 -55 l 27.5 27.5 l -27.5 27.5', fill: 'none' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 0.5 9 l 3 -3 l 11 0 l 3 3 l -3 3 l -11 0 z', stroke: 'none' },
        { d: 'm {mx},{my} m 3.5 6 l 11 0 m -11 6 l 11 0 m -7.5 -9.5 l -6.5 6.5 l 6.5 6.5 m 4 -13 l 6.5 6.5 l -6.5 6.5', fill: 'none' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_MATERIAL': {
      figure: { x: 0.5, y: 1.64, width: 17, height: 14.72, outline: true },
      parts: [
        { d: 'm {mx},{my} m 17.5 9 l -4.25 7.36 l -8.5 0 l -4.25 -7.36 l 4.25 -7.36 l 8.5 0 z' },
        { d: 'm {mx},{my} m 2.7 9 l 3.15 -5.46 m 6.3 0 l 3.15 5.46 m -3.15 5.46 l -6.3 0', fill: 'none' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_STAKHOLDER': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 15, right: 30, grow: 'scale' },
        text: { x: 6, y: 0, width: 84, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 15 0 l 90 0 a 15 27.5 0 0 1 0 55 l -90 0 a 15 27.5 0 0 1 0 -55 z' },
          { d: 'm {mx},{my} m 105 55 a 15 27.5 0 0 1 0 -55', fill: 'none' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 4.5 4 l 9 0 a 4 5 0 0 1 0 10 l -9 0 a 4 5 0 0 1 0 -10 z' },
        { d: 'm {mx},{my} m 13.5 14 a 4 5 0 0 1 0 -10', fill: 'none' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_DRIVER': {
      figure: { x: 0.5, y: 0.5, width: 17, height: 17 },
      parts: [
        { d: 'm {mx},{my} m 2.5 9 a 6.5 6.5 0 1 0 13 0 a 6.5 6.5 0 1 0 -13 0 z' },
        { d: 'm {mx},{my} m 9 9 l 8.5 0 m -8.5 0 l 6.01 6.01 m -6.01 -6.01 l 0 8.5 m 0 -8.5 l -6.01 6.01 m 6.01 -6.01 l -8.5 0 m 8.5 0 l -6.01 -6.01 m 6.01 6.01 l 0 -8.5 m 0 8.5 l 6.01 -6.01', fill: 'none' },
        { d: 'm {mx},{my} m 7.6 9 a 1.4 1.4 0 1 0 2.8 0 a 1.4 1.4 0 1 0 -2.8 0 z', fill: 'stroke' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_ASSESSMENT': {
      figure: { x: 1.5, y: 1.5, width: 15, height: 15 },
      parts: [
        { d: 'm {mx},{my} m 6.5 6.5 a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0 z' },
        { d: 'm {mx},{my} m 8 10 l -6.5 6.5', fill: 'none', width: 1.8 }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_GOAL': {
      // one more circle than the pictogram, and an empty center
      figure: {
        x: 1.5, y: 1.5, width: 15, height: 15, outline: true,
        parts: [
          { d: 'm {mx},{my} m 1.5 9 a 7.5 7.5 0 1 0 15 0 a 7.5 7.5 0 1 0 -15 0 z' },
          { d: 'm {mx},{my} m 3.4 9 a 5.6 5.6 0 1 0 11.2 0 a 5.6 5.6 0 1 0 -11.2 0 z' },
          { d: 'm {mx},{my} m 5.3 9 a 3.7 3.7 0 1 0 7.4 0 a 3.7 3.7 0 1 0 -7.4 0 z' },
          { d: 'm {mx},{my} m 7.2 9 a 1.8 1.8 0 1 0 3.6 0 a 1.8 1.8 0 1 0 -3.6 0 z' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 1.5 9 a 7.5 7.5 0 1 0 15 0 a 7.5 7.5 0 1 0 -15 0 z' },
        { d: 'm {mx},{my} m 4.3 9 a 4.7 4.7 0 1 0 9.4 0 a 4.7 4.7 0 1 0 -9.4 0 z' },
        { d: 'm {mx},{my} m 7.2 9 a 1.8 1.8 0 1 0 3.6 0 a 1.8 1.8 0 1 0 -3.6 0 z', fill: 'stroke' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_OUTCOME': {
      // one more circle than the pictogram, an empty center, and a head to the arrow
      figure: {
        x: 0.5, y: 0.4, width: 17.1, height: 17.1,
        parts: [
          { d: 'm {mx},{my} m 0.5 10.2 a 7.3 7.3 0 1 0 14.6 0 a 7.3 7.3 0 1 0 -14.6 0 z' },
          { d: 'm {mx},{my} m 2.3 10.2 a 5.5 5.5 0 1 0 11 0 a 5.5 5.5 0 1 0 -11 0 z' },
          { d: 'm {mx},{my} m 4.15 10.2 a 3.65 3.65 0 1 0 7.3 0 a 3.65 3.65 0 1 0 -7.3 0 z' },
          { d: 'm {mx},{my} m 6 10.2 a 1.8 1.8 0 1 0 3.6 0 a 1.8 1.8 0 1 0 -3.6 0 z' },
          { d: 'm {mx},{my} m 9.36 8.64 l 6.24 -6.24', fill: 'none' },
          // a little beyond the center: the head looks centered
          { d: 'm {mx},{my} m 7.1 10.9 l 1.34 -3.18 l 1.84 1.84 z', fill: 'stroke', stroke: 'none' },
          { d: 'm {mx},{my} m 14.2 3.8 l 0 -1.8 l 1.6 -1.6 l 0.2 1.6 l 1.6 0.2 l -1.6 1.6 z', fill: 'stroke', stroke: 'none' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 0.5 10.2 a 7.3 7.3 0 1 0 14.6 0 a 7.3 7.3 0 1 0 -14.6 0 z' },
        { d: 'm {mx},{my} m 3.3 10.2 a 4.5 4.5 0 1 0 9 0 a 4.5 4.5 0 1 0 -9 0 z' },
        { d: 'm {mx},{my} m 6 10.2 a 1.8 1.8 0 1 0 3.6 0 a 1.8 1.8 0 1 0 -3.6 0 z', fill: 'stroke' },
        { d: 'm {mx},{my} m 7.8 10.2 l 7.8 -7.8', fill: 'none' },
        { d: 'm {mx},{my} m 14.2 3.8 l 0 -1.8 l 1.6 -1.6 l 0.2 1.6 l 1.6 0.2 l -1.6 1.6 z', fill: 'stroke', stroke: 'none' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_PRINCIPLE': {
      figure: { x: 3, y: 1.5, width: 12, height: 15, outline: true },
      parts: [
        { d: 'm {mx},{my} m 3 1.5 l 12 0 l 0 15 l -12 0 z' },
        { d: 'm {mx},{my} m 7.9 3.5 l 2.2 0 l -0.5 7 l -1.2 0 z', fill: 'stroke' },
        { d: 'm {mx},{my} m 8 13.3 a 1 1 0 1 0 2 0 a 1 1 0 1 0 -2 0 z', fill: 'stroke' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_REQUIREMENT': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 20, right: 20, grow: 'scale' },
        text: { x: 12, y: 0, width: 96, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 20 0 l 100 0 l -20 55 l -100 0 z' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 5 3 l 12.5 0 l -4.5 12 l -12.5 0 z' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_CONSTRAINT': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { left: 32, right: 20, grow: 'scale' },
        text: { x: 22, y: 0, width: 86, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 20 0 l 100 0 l -20 55 l -100 0 z' },
          { d: 'm {mx},{my} m 32 0 l -20 55', fill: 'none' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 5 3 l 12.5 0 l -4.5 12 l -12.5 0 z' },
        { d: 'm {mx},{my} m 8.5 3 l -4.5 12', fill: 'none' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_MEANING': {
      figure: {
        x: 0.42, y: 3.4, width: 17.12, height: 12.92, outline: true,
        text: { x: 2.6, y: 5.6, width: 12.8, height: 8.6 }
      },
      parts: [
        { d: 'm {mx},{my} m 4.2 15.5 a 3.6 3.6 0 0 1 -1 -7.1 a 4 4 0 0 1 5.8 -4.2 a 3.9 3.9 0 0 1 6.2 2.4 a 3.9 3.9 0 0 1 -0.8 7.4 a 3.2 3.2 0 0 1 -4.8 1 a 4 4 0 0 1 -5.4 0.5 z' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_VALUE': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        text: { x: 12, y: 0, width: 96, height: 55 },
        parts: [
          { d: 'm {mx},{my} m 0 27.5 a 60 27.5 0 1 0 120 0 a 60 27.5 0 1 0 -120 0 z' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 0.5 9 a 8.5 6 0 1 0 17 0 a 8.5 6 0 1 0 -17 0 z' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_WORK_PACKAGE': {
      figure: { x: 3.5, y: 3.2, width: 14, height: 14.3 },
      parts: [
        { d: 'm {mx},{my} m 14.5 8.7 a 5.5 5.5 0 1 0 -5.5 5.5 l 4 0', fill: 'none', width: 1.2 },
        { d: 'm {mx},{my} m 12.8 10.9 l 4.7 3.3 l -4.7 3.3 z', fill: 'stroke', stroke: 'none' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_DELIVRABLE': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { bottom: 37 },
        text: { x: 0, y: 0, width: 120, height: 44 },
        parts: [
          { d: 'm {mx},{my} m 0 0 l 120 0 l 0 46.5 c -40 -28 -78 29 -120 0 z' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 0.5 2 l 17 0 l 0 12.5 c -5.5 -4 -11 4.5 -17 0 z' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_PLATEAU': {
      // the bars are nearer than in the pictogram, and as thick: 10.4 high instead of 14
      figure: {
        x: 0, y: 0, width: 17, height: 10.4, heightShare: 10.4 / 14,
        parts: [
          { d: 'm {mx},{my} m 5 0 l 12 0 l 0 2.4 l -12 0 z', fill: 'stroke' },
          { d: 'm {mx},{my} m 2.5 4 l 12 0 l 0 2.4 l -12 0 z', fill: 'stroke' },
          { d: 'm {mx},{my} m 0 8 l 12 0 l 0 2.4 l -12 0 z', fill: 'stroke' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 5.5 2 l 12 0 l 0 2.4 l -12 0 z', fill: 'stroke' },
        { d: 'm {mx},{my} m 3 7.8 l 12 0 l 0 2.4 l -12 0 z', fill: 'stroke' },
        { d: 'm {mx},{my} m 0.5 13.6 l 12 0 l 0 2.4 l -12 0 z', fill: 'stroke' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_GAP': {
      figure: { x: 0.5, y: 3.5, width: 17, height: 11 },
      parts: [
        { d: 'm {mx},{my} m 3.5 9 a 5.5 5.5 0 1 0 11 0 a 5.5 5.5 0 1 0 -11 0 z' },
        { d: 'm {mx},{my} m 0.5 7.2 l 17 0 m -17 3.6 l 17 0', fill: 'none' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_GROUPING': {
      figure: {
        x: 0, y: 0, width: 120, height: 55, outline: true,
        keep: { top: 20 },
        text: { x: 0, y: 0, width: 80, height: 20 },
        parts: [
          { d: 'm {mx},{my} m 0 0 l 80 0 l 0 20 l 40 0 l 0 35 l -120 0 z', dash: '6 3' },
          { d: 'm {mx},{my} m 0 20 l 80 0', fill: 'none', dash: '6 3' }
        ]
      },
      parts: [
        { d: 'm {mx},{my} m 0.5 5.5 l 17 0 l 0 11 l -17 0 z m 0 0 l 0 -4 l 9 0 l 0 4', fill: 'none', dash: '2 1.5' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'PICTO_LOCATION': {
      figure: { x: 3.6, y: 1.43, width: 10.8, height: 15.07, outline: true },
      parts: [
        { d: 'm {mx},{my} m 9 16.5 l -4.3 -6.4 a 5.4 5.4 0 1 1 8.6 0 z' }
      ],
      height: 18,
      width: 18,
      heightElements: [],
      widthElements: []
    },

    'FIGURE_OBJECT': {
      d: 'm {mx},{my} ' +
         'l 0,{e.y0} ' +
         'c {e.x0},{e.y1} {e.x1},-{e.y2} {e.x2},-{e.y3} ' +
         'c {e.x3},-{e.y4} {e.x4},{e.y5} {e.x5},{e.y6} ' +
         'l 0,-{e.y7}z',
      width:  98, //100
      height: 63,  //65
      widthElements: [ 29.8, 48.4, 67.2, 12.2, 19.8, 30.8 ],
      heightElements: [ 55.3, 19.7, 4.2, 6.7, 2.3, 1.6, 6.2, 54.6 ]
    },

    'FIGURE_NOTE': {
      d: 'm {mx},{my} ' +
         'h {e.x0} ' +
         'v {{e.y0}-15} ' +
         'l -15,15 ' +
         'h -{{e.x0}-15} ' + 
         'v -{e.y0} z',
      width:  100,
      height: 70,
      widthElements: [ 100 ],
      heightElements: [ 70 ]
    },

  };

  this.getRawPath = function getRawPath(pathRef) {
    return this.pathMap[pathRef].d;
  };

  /**
   * The parts of a path, in drawing order (a simple path has one part).
   *
   * @return {Array<{ d: string, fill: string, stroke: string, width: number, dash: string }>}
   */
  this.getParts = function getParts(pathRef) {
    var rawPath = this.pathMap[pathRef];

    return rawPath ? rawPath.parts || [ { d: rawPath.d } ] : [];
  };

  /**
   * The proportions of a figure: width / height.
   *
   * @return {number|undefined} nothing: a figure with the name in it follows any size
   */
  this.getFigureRatio = function getFigureRatio(pictoRef) {
    var figure = this.pathMap[pictoRef].figure;

    return figure.text ? undefined : figure.width / figure.height;
  };

  /**
   * The height of a figure when it takes the place of a box of height 1.
   */
  this.getFigureHeightShare = function getFigureHeightShare(pictoRef) {
    return this.pathMap[pictoRef].figure.heightShare || 1;
  };

  /**
   * The parts of a figure, stretched to the bounds, or as large as possible in their middle when it
   * keeps its proportions. A thick line grows with it; without width, a
   * line has the width of the node.
   *
   * @param {string} pictoRef e.g. 'PICTO_ACTOR'
   * @param {Bounds} bounds
   *
   * @return {Array<{ d: string, fill: string, stroke: string, width: number, dash: string }>}
   */
  this.getFigureParts = function getFigureParts(pictoRef, bounds) {
    var figure = this.pathMap[pictoRef].figure,
        axes = getAxes(figure, bounds),
        scale = Math.min(bounds.width / figure.width, bounds.height / figure.height);

    return (figure.parts || this.getParts(pictoRef)).map(function(part) {
      return assign({}, part, {
        d: stretchPath(part.d.replace('m {mx},{my}', ''), axes),
        width: part.width > PICTO_LINE_WIDTH ? part.width * scale : undefined
      });
    });
  };

  /**
   * The place of the name in a figure.
   *
   * @return {Bounds|undefined} nothing: the name is outside of the figure
   */
  this.getFigureTextBox = function getFigureTextBox(pictoRef, bounds) {
    var figure = this.pathMap[pictoRef].figure,
        text = figure.text;

    if (!text) {
      return;
    }

    var axes = getAxes(figure, bounds),
        x = axes.x.map(text.x),
        y = axes.y.map(text.y);

    return {
      x: x,
      y: y,
      width: axes.x.map(text.x + text.width) - x,
      height: axes.y.map(text.y + text.height) - y
    };
  };

  /**
   * The outline of a figure, where the connexions stop.
   *
   * @return {string|undefined} a path; nothing: the rectangle of the bounds
   */
  this.getFigureOutline = function getFigureOutline(pictoRef, bounds) {
    if (!this.pathMap[pictoRef].figure.outline) {
      return;
    }

    return this.getFigureParts(pictoRef, bounds).map(function(part) {
      return part.d;
    }).join(' ');
  };

  /**
   * Scales the path to the given height and width.
   * <h1>Use case</h1>
   * <p>Use case is to scale the content of elements (event, gateways) based
   * on the element bounding box's size.
   * </p>
   * <h1>Why not transform</h1>
   * <p>Scaling a path with transform() will also scale the stroke and IE does not support
   * the option 'non-scaling-stroke' to prevent this.
   * Also there are use cases where only some parts of a path should be
   * scaled.</p>
   *
   * @param {String} pathId The ID of the path.
   * @param {Object} param <p>
   *   Example param object scales the path to 60% size of the container (data.width, data.height).
   *   <pre>
   *   {
   *     xScaleFactor: 0.6,
   *     yScaleFactor:0.6,
   *     containerWidth: data.width,
   *     containerHeight: data.height,
   *     position: {
   *       mx: 0.46,
   *       my: 0.2,
   *     }
   *   }
   *   </pre>
   *   <ul>
   *    <li>targetpathwidth = xScaleFactor * containerWidth</li>
   *    <li>targetpathheight = yScaleFactor * containerHeight</li>
   *    <li>Position is used to set the starting coordinate of the path. M is computed:
    *    <ul>
    *      <li>position.x * containerWidth</li>
    *      <li>position.y * containerHeight</li>
    *    </ul>
    *    Center of the container <pre> position: {
   *       mx: 0.5,
   *       my: 0.5,
   *     }</pre>
   *     Upper left corner of the container
   *     <pre> position: {
   *       mx: 0.0,
   *       my: 0.0,
   *     }</pre>
   *    </li>
   *   </ul>
   * </p>
   *
   */
  this.getScaledPath = function getScaledPath(pathRef, param) {
    var rawPath = this.pathMap[pathRef];

    // positioning
    // compute the start point of the path
    var mx, my;

    if (param.abspos) {
      mx = param.abspos.x;
      my = param.abspos.y;
    } else {
      mx = param.containerWidth * param.position.mx;
      my = param.containerHeight * param.position.my;
    }

    var coordinates = {}; // map for the scaled coordinates
    if (param.position) {

      // path
      var heightRatio = (param.containerHeight / rawPath.height) * param.yScaleFactor;
      var widthRatio = (param.containerWidth / rawPath.width) * param.xScaleFactor;


      // Apply height ratio
      for (var heightIndex = 0; heightIndex < rawPath.heightElements.length; heightIndex++) {
        coordinates['y' + heightIndex] = rawPath.heightElements[heightIndex] * heightRatio;
      }

      // Apply width ratio
      for (var widthIndex = 0; widthIndex < rawPath.widthElements.length; widthIndex++) {
        coordinates['x' + widthIndex] = rawPath.widthElements[widthIndex] * widthRatio;
      }
    }

    // Apply value to raw path (param.part: one part of a path made of several)
    var path = format(
      param.part ? param.part.d : rawPath.d, {
        mx: mx,
        my: my,
        e: coordinates
      }
    );
    return path;
  };
}



// helpers //////////////////////

// the lines of the pictograms, in the corner of a box
var PICTO_LINE_WIDTH = 0.8;

// how the drawing of a figure is stretched to the bounds, in each direction
function getAxes(figure, bounds) {
  if (!figure.text) {
    bounds = fitBounds(figure, bounds);
  }

  var keep = figure.keep || {},
      heightScale = bounds.height / figure.height,
      endScale = 1;

  if (keep.grow) {
    endScale = keep.grow === 'height' ? heightScale : Math.min(heightScale, bounds.width / figure.width);
  }

  return {
    x: getAxis(figure.x, figure.width, bounds.x, bounds.width, keep.left || 0, keep.right || 0, endScale),
    y: getAxis(figure.y, figure.height, bounds.y, bounds.height, keep.top || 0, keep.bottom || 0, 1)
  };
}

// the largest bounds with the proportions of the figure, in the middle of the given ones
function fitBounds(figure, bounds) {
  var scale = Math.min(bounds.width / figure.width, bounds.height / figure.height),
      width = figure.width * scale,
      height = figure.height * scale;

  return {
    x: bounds.x + (bounds.width - width) / 2,
    y: bounds.y + (bounds.height - height) / 2,
    width: width,
    height: height
  };
}

/**
 * One direction: the start and the end of the drawing keep their size (as far as they have room),
 * the middle takes the rest.
 */
function getAxis(from, size, toFrom, toSize, start, end, endScale) {
  var ends = start + end;

  // no end: the whole drawing is stretched
  var scale = ends ? Math.min(endScale, toSize / ends) : toSize / size,
      middleScale = (toSize - ends * scale) / (size - ends);

  return {
    scale: scale,
    map: function(value) {
      var position = value - from;

      if (position <= start) {
        return toFrom + position * scale;
      }

      if (position >= size - end) {
        return toFrom + toSize - (size - position) * scale;
      }

      return toFrom + start * scale + (position - start) * middleScale;
    }
  };
}

var ARGUMENTS = { m: 2, l: 2, h: 1, v: 1, q: 4, c: 6, a: 7, z: 0 };

// Stretch a relative path (m, l, h, v, q, c, a, z); the result is absolute.
function stretchPath(d, axes) {
  var x = 0, y = 0,
      startX = 0, startY = 0;

  function point(dx, dy) {
    return [ round(axes.x.map(x + dx)), round(axes.y.map(y + dy)) ];
  }

  // a radius follows its arc
  function radius(value, axis, position, delta) {
    return round(value * (delta ? Math.abs((axis.map(position + delta) - axis.map(position)) / delta) : axis.scale));
  }

  function stretch(command, values) {
    var dx = 0, dy = 0,
        result;

    if (command === 'z') {
      x = startX;
      y = startY;

      return 'Z';
    }

    if (command === 'h') {
      dx = values[0];
    } else if (command === 'v') {
      dy = values[0];
    } else {
      dx = values[values.length - 2];
      dy = values[values.length - 1];
    }

    if (command === 'a') {
      result = [ 'A', radius(values[0], axes.x, x, dx), radius(values[1], axes.y, y, dy) ]

        // the angle of a circle has no effect, the one of a stretched circle would
        .concat(values[0] === values[1] ? 0 : values[2], values[3], values[4], point(dx, dy));
    } else if (command === 'q' || command === 'c') {
      result = [ command.toUpperCase() ];

      for (var i = 0; i < values.length; i += 2) {
        result = result.concat(point(values[i], values[i + 1]));
      }
    } else {
      result = [ command === 'm' ? 'M' : 'L' ].concat(point(dx, dy));
    }

    x += dx;
    y += dy;

    if (command === 'm') {
      startX = x;
      startY = y;
    }

    return result.join(' ');
  }

  return d.match(/[a-z][^a-z]*/g).map(function(segment) {
    var command = segment[0],
        values = (segment.slice(1).match(/-?[\d.]+/g) || []).map(Number),
        count = ARGUMENTS[command],
        result = [];

    do {
      result.push(stretch(command, values.splice(0, count)));
    } while (values.length);

    return result.join(' ');
  }).join(' ');
}

function round(value) {
  return Math.round(value * 1000) / 1000;
}

var tokenRegex = /\{(.[^{]+)\}/g, // new regex to match group in this format {{e.x0}-15}
    objNotationRegex = /(?:(?:^|\.)(.+?)(?=\[|\.|$|\()|\[('|")(.+?)\2\])(\(\))?/g; // matches .xxxxx or ["xxxxx"] to run over object properties

function replacer(all, key, obj) {
  var res = obj;
  key.replace(objNotationRegex, function(all, name, quote, quotedName, isFunc) {
    name = name || quotedName;
    if (res) {
      if (name in res) {
        res = res[name];
      }
      typeof res == 'function' && isFunc && (res = res());
    }
  });
  res = (res == null || res == obj ? all : res) + '';
  return res;
}

// new function => can match {{e.x0}-15} group and
// evaluate arithmetic operation after replacing coordinates
function format(str, obj) {
  return String(str).replace(tokenRegex, function(match, group) {
      if (!group.match(tokenRegex)) {
          return replacer(match, group, obj);
      } else {
          var val = group.replace(tokenRegex, function(match, key) {
              return replacer(match, key, obj);
          });
          // return eval(val);
          // using mathjs evaluate fn
          return evaluate(val); // TODO replace 
      }
  });
}

// copied from https://github.com/adobe-webplatform/Snap.svg/blob/master/src/svg.js
/*
var tokenRegex = /\{([^}]+)\}/g,
    objNotationRegex = /(?:(?:^|\.)(.+?)(?=\[|\.|$|\()|\[('|")(.+?)\2\])(\(\))?/g; // matches .xxxxx or ["xxxxx"] to run over object properties

function replacer(all, key, obj) {
  var res = obj;
  key.replace(objNotationRegex, function(all, name, quote, quotedName, isFunc) {
    name = name || quotedName;
    if (res) {
      if (name in res) {
        res = res[name];
      }
      typeof res == 'function' && isFunc && (res = res());
    }
  });
  res = (res == null || res == obj ? all : res) + '';
  return res;
}

function format(str, obj) {
  return String(str).replace(tokenRegex, function(all, key) {
    return replacer(all, key, obj);
  });
}
*/
