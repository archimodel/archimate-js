/**
 * A view without <style> (e.g. from another tool) is drawn with the default style
 * of each type: the color of its layer, a black line.
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

const noStyleModel = simpleModel
  .replace(/\s*<style[ >][\s\S]*?<\/style>/g, '')
  .replace(/ am:textAlign="[^"]*"/g, '');

async function open() {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(noStyleModel);

  return { modeler, registry: modeler.get('elementRegistry') };
}

describe('Default style', () => {

  it('has no style in the fixture', () => {
    expect(noStyleModel).not.toContain('<style');
  });

  it('gives a shape the color of its layer and its default line, centered text', async () => {
    const { registry } = await open();

    expect(registry.get('view-1-actor').style).toMatchObject({
      fillColor: '#FFFFB5',
      lineColor: '#00000066',
      textAlignment: 'center',
      textPosition: 'middle'
    });
    expect(registry.get('view-1-node').style.fillColor).toBe('#C9E7B7');
  });

  it('gives a connection a black line', async () => {
    const { registry } = await open();

    expect(registry.get('view-1-assignment').style.lineColor).toBe('#000000');
  });

  it('draws the shape filled, not black', async () => {
    const { registry, modeler } = await open();
    const gfx = modeler.get('elementRegistry').getGraphics(registry.get('view-1-actor'));
    const rect = gfx.querySelector('.djs-visual > rect, .djs-visual > path');

    expect(getComputedStyle(rect).fill).not.toBe('rgb(0, 0, 0)');
  });

  it('saves a valid style after a change', async () => {
    const { registry, modeler } = await open();

    modeler.get('modeling').updateStyle(registry.get('view-1-actor'), { lineColor: '#ff0000' });

    const { xml } = await modeler.saveXML({ format: true });
    expect(await validate(xml)).toEqual([]);
  });
});
