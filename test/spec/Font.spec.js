import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import {
  FONTNAME_DEFAULT, getAvailableFonts, getFontFamily, isFontAvailable, pointsToPixels
} from '../../lib/util/FontUtil';

import { createContainer, drawnElements } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';
import modelView from '../fixtures/opengroup/Model_View.xml?raw';

async function open(xml) {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(xml);
  return modeler;
}

// the default font size, 10 pt, as the browser shows it
const DEFAULT_SIZE = '13.3333px';

function actorOf(modeler) {
  return modeler.get('elementRegistry').get('view-1-actor');
}

/** The font of the drawn text of a shape, as the browser shows it */
function fontOf(modeler, shape) {
  const text = modeler.get('elementRegistry').getGraphics(shape).querySelector('text');
  const { fontFamily, fontSize, fontStyle } = window.getComputedStyle(text);
  return { fontFamily, fontSize, fontStyle };
}

describe('font', () => {

  it('converts points to pixels, 10 pt without size', () => {
    expect(pointsToPixels(12)).toBe(16);
    expect(pointsToPixels(9)).toBe(12);
    expect(pointsToPixels(undefined)).toBeCloseTo(13.333);
  });

  it('falls back to the default font', () => {
    expect(getFontFamily('Arial')).toBe('"Arial", Quicksand, sans-serif');
    expect(getFontFamily(undefined)).toBe('Quicksand, sans-serif');
    expect(getFontFamily(FONTNAME_DEFAULT)).toBe('Quicksand, sans-serif');
  });

  it('tells a missing font, and offers the default font first', () => {
    expect(isFontAvailable('No Such Font ArchiMate')).toBe(false);
    expect(getAvailableFonts()[0]).toBe(FONTNAME_DEFAULT);
    expect(getAvailableFonts()).not.toContain('No Such Font ArchiMate');
  });

  it('draws the text in the font of the model, and undoes it', async () => {
    const modeler = await open(simpleModel);
    const actor = actorOf(modeler);

    expect(fontOf(modeler, actor).fontSize).toBe(DEFAULT_SIZE);

    modeler.get('modeling').updateStyle(actor, { fontName: 'Courier New', fontSize: 12 });

    expect(fontOf(modeler, actor)).toMatchObject({
      fontFamily: '"Courier New", Quicksand, sans-serif',
      fontSize: '16px'
    });

    modeler.get('commandStack').undo();

    expect(actor.style.fontName).toBeUndefined();
    expect(fontOf(modeler, actor).fontSize).toBe(DEFAULT_SIZE);
  });

  it('draws the Open Group example in its font: Arial 12 pt italic', async () => {
    const modeler = await open(modelView);
    const arial = drawnElements(modeler).find(element => element.style && element.style.fontName === 'Arial');

    // the browser writes a one-word font name without quotes
    expect(fontOf(modeler, arial)).toEqual({
      fontFamily: 'Arial, Quicksand, sans-serif',
      fontSize: '16px',
      fontStyle: 'italic'
    });
  });

  it('keeps a font the computer does not have, and saves it', async () => {
    const modeler = await open(simpleModel);

    modeler.get('modeling').updateStyle(actorOf(modeler), { fontName: 'No Such Font ArchiMate', fontSize: 10.5 });
    const { xml } = await modeler.saveXML({ format: true });

    expect(await validate(xml)).toEqual([]);
    expect(xml).toMatch(/<font name="No Such Font ArchiMate" size="10.5"/);

    const other = await open(xml);
    const actor = actorOf(other);

    expect(actor.style.fontName).toBe('No Such Font ArchiMate');
    expect(actor.style.fontSize).toBe(10.5);
    expect(fontOf(other, actor).fontSize).toBe('14px');
  });
});
