/**
 * The name of a relationship (and of a junction): a label that the user moves around it,
 * edited by double-click on the middle of the relationship, in a font set with the T of
 * the context pad. Its middle is saved in the view (am:labelX, am:labelY).
 */
import { describe, it, expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import Modeler from '../../lib/Modeler';
import { getWaypointsMid } from '../../lib/util/LabelUtil';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

async function open(xml) {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(xml || simpleModel);

  const registry = modeler.get('elementRegistry');

  return {
    modeler,
    registry,
    modeling: modeler.get('modeling'),
    commandStack: modeler.get('commandStack'),
    assignment: registry.get('view-1-assignment')
  };
}

async function save(modeler) {
  const { xml } = await modeler.saveXML({ format: true });
  expect(await validate(xml)).toEqual([]);

  return xml;
}

function mid(element) {
  return { x: element.x + element.width / 2, y: element.y + element.height / 2 };
}

describe('relationship name', () => {

  it('is edited by double-click, in a box on the middle of the relationship', async () => {
    const { modeler, assignment } = await open();
    const directEditing = modeler.get('directEditing');

    modeler.get('eventBus').fire('element.dblclick', { element: assignment });

    expect(directEditing.isActive()).toBe(true);

    const bounds = modeler.get('labelEditingProvider').getEditingBBox(assignment).bounds;
    const middle = modeler.get('canvas').getAbsoluteBBox(Object.assign({ width: 0, height: 0 }, getWaypointsMid(assignment.waypoints)));

    expect(Math.abs(bounds.x + bounds.width / 2 - middle.x)).toBeLessThan(1);
    expect(Math.abs(bounds.y + bounds.height / 2 - middle.y)).toBeLessThan(1);

    directEditing._textbox.content.innerText = 'plays';
    directEditing.complete();

    expect(assignment.businessObject.relationshipRef.name).toBe('plays');
    expect(assignment.label).toBeDefined();
  });

  it('is a label on the middle of the relationship, saved and opened again', async () => {
    const { modeler, registry, modeling, assignment } = await open();

    modeling.updateLabel(assignment, 'plays');

    const label = assignment.label;
    const center = getWaypointsMid(assignment.waypoints);

    expect(label.labelTarget).toBe(assignment);
    expect(Math.abs(mid(label).x - center.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(mid(label).y - center.y)).toBeLessThanOrEqual(1);
    expect(registry.getGraphics(label).querySelector('text').textContent).toBe('plays');
    expect(assignment.name).toBe('plays');

    const xml = await save(modeler);
    expect(xml).toMatch(/identifier="assignment"[^>]*>\s*<name[^>]*>plays<\/name>/);
    expect(xml).toMatch(/identifier="view-1-assignment"[^>]*am:labelX="\d+" am:labelY="\d+"/);

    const reopened = await open(xml);
    expect(reopened.assignment.label).toBeDefined();
    expect(mid(reopened.assignment.label).x).toBeCloseTo(mid(label).x, 0);
    expect(reopened.registry.getGraphics(reopened.assignment.label).querySelector('text').textContent).toBe('plays');
  });

  it('is moved by the user, and stays where it was put, also when opened again', async () => {
    const { modeler, modeling, commandStack, assignment } = await open();

    modeling.updateLabel(assignment, 'plays');
    const label = assignment.label;
    const before = mid(label);

    modeling.moveElements([ label ], { x: 0, y: -30 });

    expect(mid(label).y).toBe(before.y - 30);
    expect(assignment.businessObject.labelY).toBe(Math.round(before.y - 30));

    const xml = await save(modeler);
    const reopened = await open(xml);
    expect(Math.round(mid(reopened.assignment.label).y)).toBe(Math.round(before.y - 30));

    commandStack.undo();

    expect(mid(label).y).toBe(before.y);
    expect(assignment.businessObject.labelY).toBe(Math.round(before.y));
  });

  it('follows the relationship when an element moves', async () => {
    const { registry, modeling, assignment } = await open();

    modeling.updateLabel(assignment, 'plays');
    const before = mid(assignment.label);

    modeling.moveElements([ registry.get('view-1-actor'), registry.get('view-1-role') ], { x: 0, y: 100 });

    expect(mid(assignment.label).y).toBeCloseTo(before.y + 100, 0);
  });

  it('is removed with an empty name, and with its relationship', async () => {
    const { modeler, registry, modeling, commandStack, assignment } = await open();

    modeling.updateLabel(assignment, 'plays');
    modeling.updateLabel(assignment, '');

    expect(assignment.label).toBeUndefined();
    expect(assignment.businessObject.labelX).toBeUndefined();
    expect(await save(modeler)).not.toContain('am:labelX');

    commandStack.undo();
    const label = assignment.label;
    expect(label).toBeDefined();

    modeling.removeElements([ assignment ]);
    expect(registry.get(label.id)).toBeUndefined();
  });

  it('has its font: T in the context pad, bold, italic, color and the eye only', async () => {
    const { modeler, registry, modeling, assignment } = await open();

    modeling.updateLabel(assignment, 'plays');

    const entries = modeler.get('contextPadProvider').getContextPadEntries(assignment);
    expect(entries['set-text'].group).toBe('edit');
    expect(Object.keys(entries).filter(id => entries[id].group === 'edit')).toEqual([ 'set-text', 'set-style' ]);

    const menu = modeler.get('popupMenu');
    entries['set-text'].action.click({ x: 0, y: 0 }, assignment);
    expect(menu.isOpen()).toBe(true);

    const ids = modeler.get('textMenuProvider').getEntries([ assignment ]).map(entry => entry.id);
    expect(ids).toEqual([ 'text-bold', 'text-italic', 'font-color', 'toggle-label' ]);
    menu.close();

    const width = assignment.label.width;
    modeling.updateStyle([ assignment ], { fontStyle: 'bold', fontSize: 14, fontColor: '#ff0000' });

    const text = registry.getGraphics(assignment.label).querySelector('text');
    expect(getComputedStyle(text).fontWeight).toBe('700');
    expect(getComputedStyle(text).fill).toBe('rgb(255, 0, 0)');
    expect(assignment.label.width).toBeGreaterThan(width);

    const xml = await save(modeler);
    expect(xml).toMatch(/identifier="view-1-assignment"[\s\S]*?<font name="[^"]*"|identifier="view-1-assignment"[\s\S]*?<font[^>]*size="14"/);
  });

  it('hides the line of its relationship under it: a white background', async () => {
    const { registry, modeling, assignment } = await open();

    modeling.updateLabel(assignment, 'plays');

    const label = assignment.label;
    const background = registry.getGraphics(label).querySelector('.ajs-label-background');

    expect(background).not.toBeNull();
    expect(getComputedStyle(background).fill).toBe('rgb(255, 255, 255)');
    expect(Number(background.getAttribute('width'))).toBeGreaterThan(label.width);

    // drawn over its relationship
    const layer = Array.from(registry.getGraphics(assignment).parentNode.parentNode.children);
    expect(layer.indexOf(registry.getGraphics(label).parentNode)).toBeGreaterThan(layer.indexOf(registry.getGraphics(assignment).parentNode));
  });

  it('stays selected on double-click, on its label as on an element', async () => {
    const { modeler, registry, modeling, assignment } = await open();
    const selection = modeler.get('selection');

    modeling.updateLabel(assignment, 'plays');

    await userEvent.dblClick(registry.getGraphics(assignment.label));
    expect(modeler.get('directEditing').isActive()).toBe(true);
    expect(selection.get()).toEqual([ assignment.label ]);
    modeler.get('directEditing').cancel();

    const actor = registry.get('view-1-actor');
    await userEvent.dblClick(registry.getGraphics(actor));
    expect(selection.get()).toEqual([ actor ]);
    modeler.get('directEditing').cancel();
  });

  it('has no name for a line from a note, and a label has no context pad', async () => {
    const { modeler, registry, modeling, assignment } = await open();

    modeling.updateLabel(assignment, 'plays');
    expect(modeler.get('contextPadProvider').getContextPadEntries(assignment.label)).toEqual({});

    const actor = registry.get('view-1-actor');
    modeler.get('contextPadProvider').getContextPadEntries(actor)['append.note'].action.click({}, actor);
    const line = actor.outgoing.find(connection => connection.type === 'Line');

    expect(line).toBeDefined();
    expect(modeler.get('labelEditingProvider').activate(line)).toBeUndefined();
    expect(modeler.get('contextPadProvider').getContextPadEntries(line)['set-text']).toBeUndefined();
  });
});
