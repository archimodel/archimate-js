import { describe, it, expect } from 'vitest';

import { getMid } from 'diagram-js/lib/layout/LayoutUtil';

import Modeler from '../../lib/Modeler';
import Viewer from '../../lib/Viewer';
import PathMap from '../../lib/draw/PathMap';
import { canHaveFigure, keepRatio } from '../../lib/util/FigureUtil';
import { FULL_ELEMENT_MAP, NODE_ELEMENT, NOTE, getPictoRef } from '../../lib/util/ModelUtil';

import { IMP_MIG_PLATEAU, OTHER_GROUPING } from '../../lib/metamodel/Concept';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

const pathMap = new PathMap();

const ELEMENT_TYPES = [ ...FULL_ELEMENT_MAP ]
  .filter(([ type, { aspect, pictoRef } ]) => aspect && pictoRef && type !== NOTE)
  .map(([ type ]) => type);

async function open(xml = simpleModel, Diagram = Modeler) {
  const diagram = new Diagram({ container: createContainer() });
  await diagram.importXML(xml);

  return {
    diagram,
    get: (name) => diagram.get(name),
    element: (id) => diagram.get('elementRegistry').get(id),
    gfx: (id) => diagram.get('elementRegistry').getGraphics(id),
    async save() {
      const { xml } = await diagram.saveXML({ format: true });
      expect(await validate(xml)).toEqual([]);
      return xml;
    }
  };
}

function bounds({ x, y, width, height }) {
  return { x, y, width, height };
}

// drag a handle, as with the mouse
function resize(get, shape, direction, dx, dy) {
  const start = getHandle(shape, direction),
        event = (x, y) => new MouseEvent('mousemove', { clientX: x, clientY: y, ctrlKey: true, metaKey: true }),
        dragging = get('dragging');

  dragging.setOptions({ manual: true });
  get('resize').activate(event(start.x, start.y), shape, direction);
  dragging.move(event(start.x + dx, start.y + dy));
  dragging.end();
}

function getHandle(shape, direction) {
  const mid = getMid(shape);

  return {
    x: /w/.test(direction) ? shape.x : /e/.test(direction) ? shape.x + shape.width : mid.x,
    y: /n/.test(direction) ? shape.y : /s/.test(direction) ? shape.y + shape.height : mid.y
  };
}

describe('figure', () => {

  describe('paths', () => {

    it.each(ELEMENT_TYPES)('%s has one, in its bounds', (type) => {
      const pictoRef = getPictoRef(type),
            ratio = pathMap.getFigureRatio(pictoRef) || 120 / 55,
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

      createContainer().appendChild(svg);

      const box = { x: 50, y: 20, width: 100 * ratio, height: 100 };

      pathMap.getFigureParts(pictoRef, box).forEach(({ d }) => {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        svg.appendChild(path);
      });

      // the whole drawing, without the width of the lines
      const drawn = svg.getBBox();

      expect(svg.querySelectorAll('path').length).toBeGreaterThan(0);
      expect(drawn.x).toBeGreaterThan(box.x - 1);
      expect(drawn.y).toBeGreaterThan(box.y - 1);
      expect(drawn.x + drawn.width).toBeLessThan(box.x + box.width + 1);
      expect(drawn.y + drawn.height).toBeLessThan(box.y + box.height + 1);

      // and it fills them
      expect(drawn.width).toBeGreaterThan(box.width * 0.98);
      expect(drawn.height).toBeGreaterThan(box.height * 0.98);
    });

    it('is the pictogram of the box, enlarged, in the middle of the bounds', () => {

      // 15 x 15, from 1.5,1.5
      expect(pathMap.getFigureOutline('PICTO_CAPABILITY', { x: 10, y: 10, width: 30, height: 60 }))
        .toMatch(/^M 40 25 L 30 25 L 30 35 /);
      expect(pathMap.getFigureOutline('PICTO_ACTOR', { x: 0, y: 0, width: 34, height: 44 })).toBeUndefined();
      expect(pathMap.getFigureTextBox('PICTO_CAPABILITY', { x: 0, y: 0, width: 30, height: 30 })).toBeUndefined();
    });

    it('keeps its bands, its corners and its round ends', () => {
      const big = { x: 10, y: 10, width: 300, height: 110 };

      expect(pathMap.getFigureTextBox('PICTO_OBJECT', big)).toEqual({ x: 10, y: 22, width: 300, height: 98 });
      expect(pathMap.getFigureTextBox('PICTO_CONTRACT', big)).toEqual({ x: 10, y: 22, width: 300, height: 86 });
      expect(pathMap.getFigureOutline('PICTO_SERVICE', big))
        .toBe('M 65 10 L 255 10 A 55 55 0 0 1 255 120 L 65 120 A 55 55 0 0 1 65 10 Z');

      // a point leaves its room to the name
      expect(pathMap.getFigureTextBox('PICTO_VALUE_STREAM', { x: 0, y: 0, width: 60, height: 110 }))
        .toEqual({ x: 11, y: 0, width: 42, height: 110 });

      // no room for them
      expect(pathMap.getFigureOutline('PICTO_SERVICE', { x: 0, y: 0, width: 40, height: 110 }))
        .toBe('M 20 0 L 20 0 A 20 55 0 0 1 20 110 L 20 110 A 20 55 0 0 1 20 0 Z');
    });
  });

  it('keeps the ratio of the bounds', () => {
    const box = { x: 0, y: 0, width: 200, height: 50 };

    expect(keepRatio(box, 'e', 2)).toEqual({ x: 0, y: -25, width: 200, height: 100 });
    expect(keepRatio(box, 's', 2)).toEqual({ x: 50, y: 0, width: 100, height: 50 });
    expect(keepRatio(box, 'nw', 2)).toEqual({ x: 20, y: -40, width: 180, height: 90 });
    expect(keepRatio({ x: 0, y: 0, width: 10, height: 10 }, 'se', 0.5)).toEqual({ x: 0, y: 0, width: 10, height: 20 });
  });

  it('changes, with one undo', async () => {
    const { get, element, gfx, save } = await open();
    const before = await save(),
          actor = element('view-1-actor'),
          connection = element('view-1-assignment');

    get('modeling').setFigure(actor, 'icon');

    // 8 x 17.5, with the height of the box and the same middle
    expect(bounds(actor)).toEqual({ x: 88, y: 72, width: 25, height: 55 });
    expect(actor.businessObject.w).toBe(25);
    expect(connection.waypoints[0].x).toBe(113);
    expect(gfx('view-1-actor').querySelector('.djs-visual rect')).toBeNull();

    const xml = await save();
    expect(xml).toMatch(/identifier="view-1-actor"[^>]*am:figure="icon"/);

    get('commandStack').undo();
    expect(await save()).toBe(before);
    expect(gfx('view-1-actor').querySelector('.djs-visual rect')).not.toBeNull();
    expect(connection.waypoints[0].x).toBe(160);

    get('commandStack').redo();
    expect(await save()).toBe(xml);
  });

  it('goes back to the box', async () => {
    const { get, element, save } = await open();
    const actor = element('view-1-actor'),
          box = bounds(actor);

    get('modeling').setFigure(actor, 'icon');
    get('modeling').setFigure(actor);

    expect(bounds(actor)).toEqual(box);
    expect(await save()).not.toContain('am:figure');
  });

  it('moves the name from the middle to under an icon, and back', async () => {
    const { get, element } = await open();
    const position = (id) => element(id).style.textPosition,
          setFigure = (id, figure) => get('modeling').setFigure(element(id), figure);

    expect(position('view-1-actor')).toBe('middle');
    setFigure('view-1-actor', 'icon');
    expect(position('view-1-actor')).toBe('bottom');

    get('commandStack').undo();
    expect(position('view-1-actor')).toBe('middle');
    expect(element('view-1-actor').businessObject.figure).toBeUndefined();

    get('commandStack').redo();
    setFigure('view-1-actor');
    expect(position('view-1-actor')).toBe('middle');

    // a name at the top stays, and so does a name in its figure
    get('modeling').updateStyle(element('view-1-actor'), { textPosition: 'top' });
    setFigure('view-1-actor', 'icon');
    expect(position('view-1-actor')).toBe('top');
    setFigure('view-1-role', 'icon');
    expect(position('view-1-role')).toBe('middle');
  });

  it('is less high for a Plateau', async () => {
    const { get } = await open();
    const plateau = get('modeling').createShape(get('elementFactory').createShape({ type: IMP_MIG_PLATEAU }),
      { x: 700, y: 500 }, get('canvas').getRootElement(), { attach: true });
    const box = bounds(plateau);

    get('modeling').setFigure(plateau, 'icon');
    expect(bounds(plateau)).toMatchObject({ width: 67, height: 41 });

    get('modeling').setFigure(plateau);
    expect(bounds(plateau)).toEqual(box);
  });

  it('is read from the file, in a viewer too', async () => {
    const xml = simpleModel.replace('w="120" h="55" am:textAlign="center-middle" elementRef="role"',
      'w="110" h="55" am:figure="icon" am:textAlign="center-middle" elementRef="role"');

    const { gfx, save, element } = await open(xml);
    expect(gfx('view-1-role').querySelector('.djs-visual rect')).toBeNull();
    expect(await save()).toContain('am:figure="icon"');
    expect(bounds(element('view-1-role')).width).toBe(110);

    const viewer = await open(xml, Viewer);
    expect(viewer.gfx('view-1-role').querySelector('.djs-visual rect')).toBeNull();
    expect(viewer.gfx('view-1-actor').querySelector('.djs-visual rect')).not.toBeNull();
  });

  it.each([ 'n', 'w', 's', 'e', 'nw', 'ne', 'se', 'sw' ])('keeps its proportions, resized from %s', async (direction) => {
    const { get, element } = await open();
    const actor = element('view-1-actor');

    get('modeling').setFigure(actor, 'icon');
    const before = bounds(actor),
          sign = (start) => direction.includes(start) ? -1 : 1;

    resize(get, actor, direction, 60 * sign('w'), 45 * sign('n'));

    expect(actor.width).toBeGreaterThan(before.width + 5);
    expect(Math.abs(actor.width - actor.height * 8 / 17.5)).toBeLessThanOrEqual(2);

    // the other side stays
    const right = (box) => box.x + box.width,
          bottom = (box) => box.y + box.height;

    if (/e/.test(direction)) {
      expect(actor.x).toBe(before.x);
    }
    if (/w/.test(direction)) {
      expect(right(actor)).toBe(right(before));
    }
    if (/s/.test(direction)) {
      expect(actor.y).toBe(before.y);
    }
    if (/n/.test(direction)) {
      expect(bottom(actor)).toBe(bottom(before));
    }
  });

  it('does not get smaller than 10 px, and a box is resized freely', async () => {
    const { get, element } = await open();
    const actor = element('view-1-actor');

    resize(get, actor, 'e', 80, 0);
    expect(bounds(actor)).toEqual({ x: 40, y: 72, width: 200, height: 55 });

    get('modeling').setFigure(actor, 'icon');
    resize(get, actor, 'se', -300, -300);

    expect(actor.width).toBe(10);
    expect(actor.height).toBe(22);
  });

  it('is resized freely with the name in it', async () => {
    const { get, element, gfx } = await open();
    const role = element('view-1-role');

    resize(get, role, 'e', 80, 0);
    const box = bounds(role);
    get('modeling').setFigure(role, 'icon');
    expect(bounds(role)).toEqual(box);

    resize(get, role, 'e', 60, 0);
    resize(get, role, 's', 0, 40);
    expect(bounds(role)).toEqual({ ...box, width: 260, height: 95 });

    const drawn = gfx('view-1-role').querySelector('.djs-visual path').getBBox();
    expect(Math.abs(drawn.x + drawn.width - 260)).toBeLessThan(1);
    expect(Math.abs(drawn.y + drawn.height - 95)).toBeLessThan(1);
  });

  it('follows the size of a Grouping, with the name in its tab', async () => {
    const { get } = await open();
    const grouping = get('modeling').createShape(get('elementFactory').createShape({ type: OTHER_GROUPING }),
      { x: 700, y: 500, width: 300, height: 200 }, get('canvas').getRootElement(), { attach: true });
    const box = bounds(grouping);

    get('modeling').setFigure(grouping, 'icon');
    expect(bounds(grouping)).toEqual(box);

    resize(get, grouping, 'e', 60, 0);
    expect(bounds(grouping)).toEqual({ ...box, width: box.width + 60 });

    const gfx = get('elementRegistry').getGraphics(grouping),
          label = gfx.querySelector('.djs-label').getBoundingClientRect(),
          drawn = gfx.querySelector('.djs-visual path').getBoundingClientRect();

    expect(label.top).toBeGreaterThanOrEqual(drawn.top);
    expect(label.bottom).toBeLessThanOrEqual(drawn.top + 21);
    expect(label.right).toBeLessThan(drawn.left + drawn.width * 2 / 3);

    get('modeling').setFigure(grouping);
    expect(bounds(grouping)).toEqual({ ...box, width: box.width + 60 });
  });

  it('covers the nodes nested in the box', async () => {
    const { get, element } = await open();
    const node = element('view-1-node'),
          nested = element('view-1-system-software'),
          before = bounds(node);

    get('modeling').setFigure(node, 'icon');

    expect(bounds(node)).toEqual(before);
    expect(nested.host).toBe(node);
    expect(nested.x).toBeGreaterThan(node.x);
    expect(nested.x + nested.width).toBeLessThan(node.x + node.width);

    // back to a box that still holds them
    const { width, height } = node;
    get('modeling').setFigure(node);
    expect(node).toMatchObject({ width, height });
  });

  it('shows its name in the figure, or outside of it', async () => {
    const { get, gfx, element } = await open();
    const label = (id) => gfx(id).querySelector('.djs-label').getBoundingClientRect(),
          paths = (id) => gfx(id).querySelector('.djs-visual path').getBoundingClientRect(),
          visual = (id) => gfx(id).querySelector('.djs-outline, .djs-hit').getBoundingClientRect();

    get('modeling').setFigure(element('view-1-role'), 'icon');
    get('modeling').setFigure(element('view-1-actor'), 'icon');

    expect(bounds(element('view-1-role'))).toMatchObject({ width: 120, height: 55 });
    expect(label('view-1-role').top).toBeGreaterThan(paths('view-1-role').top);
    expect(label('view-1-role').bottom).toBeLessThan(paths('view-1-role').bottom);

    // from the text position: in the middle, under the figure, above it
    const mid = ({ top, bottom }) => (top + bottom) / 2;

    get('modeling').updateStyle(element('view-1-actor'), { textPosition: 'middle' });
    expect(Math.abs(mid(label('view-1-actor')) - mid(visual('view-1-actor')))).toBeLessThan(5);

    get('modeling').updateStyle(element('view-1-actor'), { textPosition: 'bottom' });
    expect(label('view-1-actor').top).toBeGreaterThanOrEqual(visual('view-1-actor').top + 55);

    get('modeling').updateStyle(element('view-1-actor'), { textPosition: 'top' });
    expect(label('view-1-actor').bottom).toBeLessThanOrEqual(paths('view-1-actor').top + 1);

    // a name of several lines goes down under the figure, and up above it
    get('modeling').updateLabel(element('view-1-actor'), 'A long name of an actor, on several lines');
    get('modeling').updateStyle(element('view-1-actor'), { textPosition: 'bottom' });
    expect(label('view-1-actor').height).toBeGreaterThan(30);
    expect(label('view-1-actor').top).toBeGreaterThanOrEqual(visual('view-1-actor').top + 55);
    get('modeling').updateStyle(element('view-1-actor'), { textPosition: 'top' });
    expect(label('view-1-actor').bottom).toBeLessThanOrEqual(paths('view-1-actor').top + 1);

    // edited at the same place
    get('modeling').updateStyle(element('view-1-actor'), { textPosition: 'bottom' });
    get('directEditing').activate(element('view-1-actor'));
    const editor = document.querySelector('.djs-direct-editing-parent').getBoundingClientRect();
    expect(Math.abs(editor.top - label('view-1-actor').top)).toBeLessThan(8);
  });

  it('is for the elements only', async () => {
    const { get, element } = await open();
    const note = get('modeling').createShape(get('elementFactory').createShape({ type: NOTE }), { x: 600, y: 600 },
      get('canvas').getRootElement(), { attach: true });

    expect(canHaveFigure(element('view-1-actor'))).toBe(true);
    expect(element('view-1-actor').businessObject.type).toBe(NODE_ELEMENT);
    expect(canHaveFigure(element('view-1-serving'))).toBe(false);
    expect(canHaveFigure(note)).toBe(false);
    expect(() => get('modeling').setFigure(note, 'icon')).toThrow();
    expect(() => get('modeling').setFigure(element('view-1-actor'), 'star')).toThrow();
  });
});
