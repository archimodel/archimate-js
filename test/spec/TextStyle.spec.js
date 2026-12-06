import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import { hasFontStyle, toggleFontStyle } from '../../lib/util/StyleUtil';
import { FONT_COLORS } from '../../lib/features/popup-menu/FontColorMenuProvider';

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

  it('shows the font color in the text menu, after Bold and Italic', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);

    modeler.get('modeling').updateStyle(actor, { fontColor: '#C00000' });
    const entries = modeler.get('textMenuProvider').getEntries(actor);

    expect(entries.map(entry => entry.id).slice(0, 3)).toEqual([ 'text-bold', 'text-italic', 'font-color' ]);
    expect(decodeURIComponent(entries[2].imageUrl)).toContain('fill="#C00000"');
  });

  it('borders the font color button of a very light color (#fxfxfx)', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);
    const icon = () => decodeURIComponent(
      modeler.get('textMenuProvider').getEntries(actor).find(entry => entry.id === 'font-color').imageUrl);

    expect(icon()).not.toContain('stroke=');

    modeler.get('modeling').updateStyle(actor, { fontColor: '#FFF8F0' });
    expect(icon()).toContain('stroke="#ececec"');

    modeler.get('modeling').updateStyle(actor, { fontColor: '#fafafaff' });
    expect(icon()).toContain('stroke="#ececec"');

    modeler.get('modeling').updateStyle(actor, { fontColor: '#F0E0F0' });
    expect(icon()).not.toContain('stroke=');
  });

  it('opens the font color menu at the place of the text menu', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);
    const popupMenu = modeler.get('popupMenu');

    popupMenu.open(actor, 'text-options', { x: 100, y: 100 });
    clickTextMenu(modeler, actor, 'font-color');

    expect(popupMenu.isOpen()).toBe(true);
    expect(document.querySelector('.djs-popup').classList.contains('font-color-options')).toBe(true);
    expect(document.querySelectorAll('.djs-popup [data-group="colors"] .entry')).toHaveLength(FONT_COLORS.length);
    expect(document.querySelector('.djs-popup [data-id="font-color-other"]').textContent).toContain('Other...');

    popupMenu.close();
  });

  it('frames the current font color in the palette', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);
    const current = () => modeler.get('fontColorMenuProvider').getEntries(actor)
      .filter(entry => entry.className === 'ajs-font-color-current').map(entry => entry.id);

    expect(current()).toEqual([ 'font-color-000000' ]);

    modeler.get('modeling').updateStyle(actor, { fontColor: '#C00000' });
    expect(current()).toEqual([ 'font-color-c00000' ]);

    // a color out of the palette: none framed
    modeler.get('modeling').updateStyle(actor, { fontColor: '#123456' });
    expect(current()).toEqual([]);
  });

  it('applies a color of the palette, undoable', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);

    modeler.get('fontColorMenuProvider').getEntries(actor)
      .find(entry => entry.id === 'font-color-0070c0').action();

    expect(actor.style.fontColor).toBe('#0070c0');

    modeler.get('commandStack').undo();
    expect(actor.style.fontColor).toBeUndefined();
  });

  it('opens the color dialog of the browser with Other..., its field on screen', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);

    modeler.get('fontColorMenuProvider').getEntries(actor)
      .find(entry => entry.id === 'font-color-other').action();

    const input = document.querySelector('.ajs-font-color-input');
    expect(input.type).toBe('color');
    expect(input.value).toBe('#000000');

    // Safari shows its dialog next to the field: the field is in the window
    const rect = input.getBoundingClientRect();
    expect(rect.top).toBeGreaterThanOrEqual(0);
    expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.right).toBeLessThanOrEqual(window.innerWidth);

    modeler.get('fontColorMenuProvider').closeColorDialog();
  });

  it('applies a color of the browser dialog as soon as it is chosen, one undo for the dialog', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);
    const commandStack = modeler.get('commandStack');

    modeler.get('fontColorMenuProvider').getEntries(actor)
      .find(entry => entry.id === 'font-color-other').action();

    const input = document.querySelector('.ajs-font-color-input');
    const choose = (color, event) => {
      input.value = color;
      input.dispatchEvent(new Event(event));
    };

    // on macOS, input while the dialog is open, change when it is closed
    choose('#00aa00', 'input');
    expect(actor.style.fontColor).toBe('#00aa00');

    choose('#0000aa', 'input');
    expect(actor.style.fontColor).toBe('#0000aa');

    choose('#0000aa', 'change');
    expect(actor.style.fontColor).toBe('#0000aa');
    expect(document.querySelector('.ajs-font-color-input')).toBeNull();

    commandStack.undo();
    expect(actor.style.fontColor).toBeUndefined();
  });

  it('applies the color of a browser dialog with change only (other systems)', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);

    modeler.get('fontColorMenuProvider').getEntries(actor)
      .find(entry => entry.id === 'font-color-other').action();

    const input = document.querySelector('.ajs-font-color-input');
    input.value = '#aa0000';
    input.dispatchEvent(new Event('change'));

    expect(actor.style.fontColor).toBe('#aa0000');
    expect(document.querySelector('.ajs-font-color-input')).toBeNull();
  });

  it('keeps a command made while the browser dialog is open', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);

    modeler.get('fontColorMenuProvider').getEntries(actor)
      .find(entry => entry.id === 'font-color-other').action();

    const input = document.querySelector('.ajs-font-color-input');
    input.value = '#00aa00';
    input.dispatchEvent(new Event('input'));

    // another change between two colors: not undone by the next color
    clickTextMenu(modeler, actor, 'text-bold');

    input.value = '#0000aa';
    input.dispatchEvent(new Event('input'));

    expect(actor.style.fontStyle).toBe('bold');
    expect(actor.style.fontColor).toBe('#0000aa');

    modeler.get('fontColorMenuProvider').closeColorDialog();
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

  it('places the text at the bottom of a shape, from the text menu too', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);
    const textBottom = () => {
      const gfx = modeler.get('elementRegistry').getGraphics(actor);
      const text = gfx.querySelector('text');
      return text.getBoundingClientRect().bottom - gfx.getBoundingClientRect().top;
    };

    const middle = textBottom();

    clickTextMenu(modeler, actor, 'bottom-position');

    expect(actor.style.textPosition).toBe('bottom');
    expect(textBottom()).toBeGreaterThan(middle);

    // the text ends near the bottom border, 5 pixels of padding above it
    expect(Math.abs(textBottom() - (actor.height - 5))).toBeLessThan(4);
  });

  it('saves a text at the bottom and reads it again', async () => {
    const modeler = await openSimpleModel();

    modeler.get('modeling').updateStyle(actorOf(modeler), { textPosition: 'bottom' });
    const { xml } = await modeler.saveXML({ format: true });

    expect(await validate(xml)).toEqual([]);
    expect(xml).toContain('identifier="view-1-actor" x="40" y="72" w="120" h="55" am:textAlign="center-bottom"');

    const other = new Modeler({ container: createContainer() });
    await other.importXML(xml);

    expect(actorOf(other).style.textPosition).toBe('bottom');
  });
});

describe('line width', () => {

  /** The width of the line of the drawn shape or connection */
  function lineWidthOf(modeler, element) {
    const visual = modeler.get('elementRegistry').getGraphics(element).querySelector('.djs-visual > *');
    return window.getComputedStyle(visual).strokeWidth;
  }

  it('draws the lines of a shape and of a connection in their width, and undoes it', async () => {
    const modeler = await openSimpleModel();
    const actor = actorOf(modeler);
    const assignment = modeler.get('elementRegistry').get('view-1-assignment');

    expect(lineWidthOf(modeler, actor)).toBe('1px');

    modeler.get('modeling').updateStyle(actor, { lineWidth: 3 });
    modeler.get('modeling').updateStyle(assignment, { lineWidth: 4 });

    expect(lineWidthOf(modeler, actor)).toBe('3px');
    expect(lineWidthOf(modeler, assignment)).toBe('4px');

    modeler.get('commandStack').undo();
    modeler.get('commandStack').undo();

    expect(actor.style.lineWidth).toBeUndefined();
    expect(lineWidthOf(modeler, actor)).toBe('1px');
    expect(lineWidthOf(modeler, assignment)).toBe('1px');
  });

  it('makes the arrows of a relationship grow with its line: x1.5 at 3 px, x2 at 5 px', async () => {
    const modeler = await openSimpleModel();
    const assignment = modeler.get('elementRegistry').get('view-1-assignment');

    /** The width of the arrow at the end of the drawn connection */
    const arrowWidth = () => {
      const line = modeler.get('elementRegistry').getGraphics(assignment).querySelector('.djs-visual > *');
      const id = line.style.markerEnd.match(/url\("?#([^")]+)"?\)/)[1];
      return parseFloat(document.getElementById(id).getAttribute('markerWidth'));
    };

    const width1 = arrowWidth();

    modeler.get('modeling').updateStyle(assignment, { lineWidth: 3 });
    expect(arrowWidth()).toBeCloseTo(width1 * 1.5);

    modeler.get('modeling').updateStyle(assignment, { lineWidth: 5 });
    expect(arrowWidth()).toBeCloseTo(width1 * 2);
  });

  it('saves the line width of a shape in the exchange format and reads it again', async () => {
    const modeler = await openSimpleModel();

    modeler.get('modeling').updateStyle(actorOf(modeler), { lineWidth: 3 });
    const { xml } = await modeler.saveXML({ format: true });

    expect(await validate(xml)).toEqual([]);
    expect(xml).toMatch(/identifier="view-1-actor"[^>]*>\s*<style lineWidth="3">/);

    const other = new Modeler({ container: createContainer() });
    await other.importXML(xml);

    expect(actorOf(other).style.lineWidth).toBe(3);
    expect(lineWidthOf(other, actorOf(other))).toBe('3px');
  });
});
