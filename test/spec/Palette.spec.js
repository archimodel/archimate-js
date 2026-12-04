import { beforeEach, describe, expect, it } from 'vitest';

import Modeler from '../../lib/Modeler';

import { createContainer } from '../helper';

import '../../assets/archimate-js.css';

async function newPalette() {
  const container = createContainer();
  const modeler = new Modeler({ container });
  await modeler.createNewModel();

  const group = name => container.querySelector(`.djs-palette [data-group="${ name }"]`);

  return {
    modeler,
    container,
    header: name => group(name).querySelector('.ajs-palette-header'),
    isShown: className => container.querySelector('.djs-palette .' + className).offsetHeight > 0
  };
}

describe('palette', () => {

  beforeEach(() => localStorage.clear());

  it('shows the main layers and collapses the others at first', async () => {
    const { isShown, header } = await newPalette();

    expect(isShown('archimate-business-actor')).toBe(true);
    expect(isShown('archimate-motivation-goal')).toBe(false);
    expect(header('Business').getAttribute('aria-expanded')).toBe('true');
    expect(header('Motivation').getAttribute('aria-expanded')).toBe('false');
    expect(header('Motivation').textContent).toBe('Motivation');
  });

  it('expands and collapses a layer', async () => {
    const { isShown, header } = await newPalette();

    header('Motivation').click();
    expect(isShown('archimate-motivation-goal')).toBe(true);

    header('Motivation').click();
    expect(isShown('archimate-motivation-goal')).toBe(false);

    header('Business').click();
    expect(isShown('archimate-business-actor')).toBe(false);
  });

  it('remembers the collapsed layers', async () => {
    const first = await newPalette();
    first.header('Business').click();

    const second = await newPalette();

    expect(second.isShown('archimate-business-actor')).toBe(false);
    expect(second.isShown('archimate-application-component')).toBe(true);
  });

  it('works when the stored state cannot be read', async () => {
    localStorage.setItem('archimate-js.palette.groups', 'not json');

    const { isShown } = await newPalette();

    expect(isShown('archimate-business-actor')).toBe(true);
  });

  it('puts the physical elements in the technology group', async () => {
    const { container, isShown } = await newPalette();

    expect(container.querySelector('.djs-palette [data-group="Physical"]')).toBeNull();
    expect(container.querySelector('.djs-palette [data-group="Technology"] .archimate-physical-equipment')).toBeTruthy();
    expect(isShown('archimate-physical-equipment')).toBe(true);
  });

  it('always shows the note, and has no line at the bottom', async () => {
    const { container, isShown } = await newPalette();

    expect(isShown('archimate-menu-tool-note')).toBe(true);
    expect(container.querySelectorAll('.djs-palette .separator')).toHaveLength(0);
  });
});
