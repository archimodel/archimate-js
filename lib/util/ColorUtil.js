import { rgbaToHex, hexToRgba } from 'hex-and-rgba/esm';


import {
  LAYER_APPLICATION, LAYER_BUSINESS, LAYER_MOTIVATION, 
  LAYER_STRATEGY, LAYER_IMP_MIG, 
  LAYER_PHYSICAL, LAYER_TECHNOLOGY, LAYER_OTHER,
  IMP_MIG_PLATEAU, OTHER_LOCATION
} from '../metamodel/Concept';

export const COLOR_LAYER_STRATEGY = '#F5DEAA', // 'rgba(245, 222, 170, 1)'
  COLOR_LAYER_BUSINESS = '#FFFFB5', // 'rgba(255, 255, 181, 1)' 
  COLOR_LAYER_APPLICATION = '#B5FFFF', // 'rgba(181, 255, 255, 1)' 
  COLOR_LAYER_TECHNOLOGY = '#C9E7B7', // 'rgba(201, 231, 183, 1)' 
  COLOR_LAYER_PHYSICAL = '#C9E7B7', // 'rgba(201, 231, 183, 1)' 
  COLOR_LAYER_IMP_MIG = '#FFE0E0', // 'rgba(255, 224, 224,1)' 
  COLOR_LAYER_MOTIVATION = '#CCCCFF', // 'rgba(204, 204, 255, 1)'
  COLOR_LAYER_OTHER = '#FFFFFF',
  COLOR_PLATEAU = '#E0FFE0',
  COLOR_LOCATION = '#EAD2E3'; // 'rgba(234, 210, 227, 1)'

export const COLOR_LAYER_MAP = new Map([
  [LAYER_STRATEGY, COLOR_LAYER_STRATEGY],
  [LAYER_BUSINESS, COLOR_LAYER_BUSINESS],
  [LAYER_APPLICATION, COLOR_LAYER_APPLICATION],
  [LAYER_TECHNOLOGY, COLOR_LAYER_TECHNOLOGY],
  [LAYER_PHYSICAL, COLOR_LAYER_PHYSICAL],
  [LAYER_IMP_MIG, COLOR_LAYER_IMP_MIG],
  [LAYER_MOTIVATION, COLOR_LAYER_MOTIVATION],
  [LAYER_OTHER, COLOR_LAYER_OTHER]
]);

// element types whose default color is not the one of their layer
export const COLOR_TYPE_MAP = new Map([
  [IMP_MIG_PLATEAU, COLOR_PLATEAU],
  [OTHER_LOCATION, COLOR_LOCATION]
]);

/**
 * @param {string} elementType e.g. 'BusinessActor'
 * @param {string} layer e.g. 'Business'
 *
 * @return {string} the default fill color of an element of this type
 */
export function getDefaultColor(elementType, layer) {
  return COLOR_TYPE_MAP.get(elementType) || COLOR_LAYER_MAP.get(layer);
}

export const BLACK_SHADOW = '#00000066', // 'rgba(0, 0, 0, 0.40)'
  DEFAULT_NOTE_COLOR = '#FFFFFF',
  DEFAULT_CONNECTION_COLOR = '#000000';

export function toHex(rgbaColor) {
  return rgbaColor && rgbaToHex(rgbaColor.r, rgbaColor.g, rgbaColor.b, rgbaColor.a/100 );
}

export function toRgba(hexColor) {
  var color = hexToRgba(hexColor);
  if (color) {
    // a (alpha) is an integer from 0 (transparent) to 100 (opaque) in the exchange format
    return {r: color[0], g: color[1], b: color[2], a: Math.round(color[3]*100)};
  } else {
    return false
  }
}

/**
 * The color of the solid parts and of the thick lines of a figure: black for the default line
 * color, which is a transparent black.
 *
 * @param {string} [lineColor]
 *
 * @return {string}
 */
export function getSolidColor(lineColor) {
  return !lineColor || lineColor === BLACK_SHADOW ? '#000000' : lineColor;
}
