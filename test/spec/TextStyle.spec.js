import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import { hasFontStyle, toggleFontStyle } from '../../lib/util/StyleUtil';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

async function openSimpleModel() {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(simpleModel);
  return modeler;
}

function actorOf(modeler) {
  return modeler.get('elementRegistry').get('view-1-actor');
}

/** The font weight and style of the drawn text of a shape, as the browser shows it */
function fontOf(modeler, shape) {
  const text = modeler.get('elementRegistry').getGraphics(shape).querySelector('text');
  const { fontWeight, fontStyle } = window.getComputedStyle(text);
  return { fontWeight, fontStyle };
}

/** Click an entry of the text menu of the context pad */
function clickTextMenu(modeler, shape, id) {
  const entries = modeler.get('textMenuProvider').getEntries(shape);
  entries.find(entry => entry.id === id).action();
}

describe('text style', () => {

  it('reads a list of values', () => {
    expect(hasFontStyle('bold italic', 'italic')).toBe(true);
    expect(hasFontStyle('bold', 'italic')).toBe(false);
    expect(hasFontStyle(undefined, 'bold')).toBe(false);
  });

  it('switches a value on and off, plain when none is left', () => {
    expect(toggleFontStyle(undefined, 'bold')).toBe('bold');
    expect(toggleFontStyle('bold', 'italic')).toBe('bold italic');
    expect(toggleFontStyle('italic', 'bold')).toBe('bold italic');
    expect(toggleFontStyle('bold italic', 'bold')).toBe('italic');
    expect(toggleFontStyle('italic', 'italic')).toBe('plain');
    expect(toggleFontStyle('plain', 'italic')).toBe('italic');
  });

  it('switches bold and italic on and off from the text menu', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);

    clickTextMenu(modeler, actor, 'text-bold');
    expect(actor.style.fontStyle).toBe('bold');

    clickTextMenu(modeler, actor, 'text-italic');
    expect(actor.style.fontStyle).toBe('bold italic');

    clickTextMenu(modeler, actor, 'text-bold');
    clickTextMenu(modeler, actor, 'text-italic');
    expect(actor.style.fontStyle).toBe('plain');
  });

  it('draws bold and italic text', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);

    expect(fontOf(modeler, actor)).toEqual({ fontWeight: '500', fontStyle: 'normal' });

    modeler.get('modeling').updateStyle(actor, { fontStyle: 'bold italic' });

    expect(fontOf(modeler, actor)).toEqual({ fontWeight: '700', fontStyle: 'italic' });
  });

  it('undoes a change of font style', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);

    modeler.get('modeling').updateStyle(actor, { fontStyle: 'italic' });
    modeler.get('commandStack').undo();

    expect(actor.style.fontStyle).toBeUndefined();
    expect(fontOf(modeler, actor).fontStyle).toBe('normal');
  });

  it('draws the text in its font color, and undoes it', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);
    const fill = () => window.getComputedStyle(
      modeler.get('elementRegistry').getGraphics(actor).querySelector('text')).fill;

    expect(fill()).toBe('rgb(0, 0, 0)');

    modeler.get('modeling').updateStyle(actor, { fontColor: '#FF0000' });
    expect(fill()).toBe('rgb(255, 0, 0)');

    modeler.get('commandStack').undo();
    expect(actor.style.fontColor).toBeUndefined();
    expect(fill()).toBe('rgb(0, 0, 0)');
  });

  it('saves the font style in the exchange format and reads it again', async () => {
    const modeler = await openSimpleModel();

    modeler.get('modeling').updateStyle(actorOf(modeler), { fontStyle: 'bold italic', fontColor: '#FF0000' });
    const { xml } = await modeler.saveXML({ format: true });

    expect(await validate(xml)).toEqual([]);
    expect(xml).toMatch(/<font [^>]*style="bold italic"/);
    expect(xml).toMatch(/<color r="255" g="0" b="0"/);

    const other = new Modeler({ container: createContainer() });
    await other.importXML(xml);
    const actor = actorOf(other);

    expect(actor.style.fontStyle).toBe('bold italic');
    expect(actor.style.fontColor).toBe('#ff0000ff');
    expect(fontOf(other, actor)).toEqual({ fontWeight: '700', fontStyle: 'italic' });
  });
});
