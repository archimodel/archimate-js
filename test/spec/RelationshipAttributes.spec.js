/**
 * The attributes of relationship types, saved in the exchange format:
 * isDirected (Association), accessType (Access), modifier, the strength (Influence).
 * Set in the first row of the context pad of the relationship.
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';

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
    pad: modeler.get('contextPadProvider'),
    actor: registry.get('view-1-actor'),
    role: registry.get('view-1-role')
  };
}

/** A new relationship of a type, from the actor to the role */
async function openWith(type) {
  const opened = await open();
  const connection = opened.modeling.connect(opened.actor, opened.role, { type });

  return { ...opened, connection, relationship: () => connection.businessObject.relationshipRef };
}

/** The entries of the first row of the context pad */
function firstRow(pad, element) {
  const entries = pad.getContextPadEntries(element);

  return Object.keys(entries).filter(id => entries[id].group === 'connect');
}

async function save(modeler) {
  const { xml } = await modeler.saveXML({ format: true });
  expect(await validate(xml)).toEqual([]);

  return xml;
}

/** The relationship of the reopened model, from the actor to the role, of a type */
async function reopen(xml, type) {
  const reopened = await open(xml);

  return reopened.registry.filter(element => element.type === type && element.source === reopened.actor)[0];
}

describe('Directed (Association)', () => {

  it('is in the first row of the context pad, after Set Relation', async () => {
    const { pad, connection } = await openWith('Association');

    expect(firstRow(pad, connection)).toEqual([ 'set-connection', 'toggle-directed', 'insert-junction' ]);
  });

  it('is on, then off, at each click, saved in the exchange format', async () => {
    const { modeler, pad, connection, relationship } = await openWith('Association');
    const click = () => pad.getContextPadEntries(connection)['toggle-directed'].action.click({}, connection);

    click();

    expect(relationship().isDirected).toBe(true);
    expect(connection.typeOption).toBe(true);
    expect(pad.getContextPadEntries(connection)['toggle-directed'].className).toContain('ajs-entry-active');

    let xml = await save(modeler);
    expect(xml).toContain('isDirected="true"');
    expect((await reopen(xml, 'Association')).typeOption).toBe(true);

    click();

    expect(relationship().isDirected).toBeUndefined();
    expect(pad.getContextPadEntries(connection)['toggle-directed'].className).not.toContain('ajs-entry-active');

    xml = await save(modeler);
    expect(xml).not.toContain('isDirected');

    modeler.get('commandStack').undo();
    expect(relationship().isDirected).toBe(true);
  });

  it('draws a half arrow at the end', async () => {
    const { modeler, modeling, connection } = await openWith('Association');
    const markup = () => modeler.get('elementRegistry').getGraphics(connection).innerHTML;

    expect(markup()).not.toContain('half-opened-end');

    modeling.updateRelationshipAttribute(connection, 'isDirected', true);

    expect(markup()).toContain('half-opened-end');
  });
});

describe('Read / Write (Access)', () => {

  it('is in the first row of the context pad, after Set Relation', async () => {
    const { pad, connection } = await openWith('Access');

    expect(firstRow(pad, connection)).toEqual([ 'set-connection', 'set-access-type', 'insert-junction' ]);
  });

  it('opens a menu: Read, Write, Read/Write', async () => {
    const { modeler, pad, connection } = await openWith('Access');

    pad.getContextPadEntries(connection)['set-access-type'].action.click({}, connection);

    expect(document.querySelector('.djs-popup').classList.contains('access-type-options')).toBe(true);
    modeler.get('popupMenu').close();

    expect(modeler.get('accessTypeMenuProvider').getAccessTypeEntries(connection).map(entry => entry.id))
      .toEqual([ 'access-type-read', 'access-type-write', 'access-type-readwrite' ]);
  });

  it('saves the access type in the exchange format; the current one goes back to a plain access', async () => {
    const { modeler, connection, relationship } = await openWith('Access');
    const entry = id => modeler.get('accessTypeMenuProvider').getAccessTypeEntries(connection).find(entry => entry.id === id);

    entry('access-type-write').action();

    expect(relationship().accessType).toBe('Write');
    expect(entry('access-type-write').className).toContain('ajs-access-type-current');

    let xml = await save(modeler);
    expect(xml).toContain('accessType="Write"');
    expect((await reopen(xml, 'Access')).typeOption).toBe('Write');

    entry('access-type-readwrite').action();
    expect(relationship().accessType).toBe('ReadWrite');

    entry('access-type-readwrite').action();
    expect(relationship().accessType).toBeUndefined();

    xml = await save(modeler);
    expect(xml).not.toContain('accessType');
  });

  it('is kept when the deletion of the relationship is undone', async () => {
    const { modeler, modeling, registry, connection } = await openWith('Access');

    modeling.updateRelationshipAttribute(connection, 'accessType', 'Read');
    modeling.removeElements([ connection ]);
    modeler.get('commandStack').undo();

    const restored = registry.get(connection.id);
    expect(restored.businessObject.relationshipRef.accessType).toBe('Read');
    expect(restored.typeOption).toBe('Read');
  });

  it('is dropped when the relationship gets another type', async () => {
    const { modeler, connection } = await openWith('Access');

    modeler.get('modeling').updateRelationshipAttribute(connection, 'accessType', 'Write');

    const entry = modeler.get('connectionMenuProvider').getEntries(connection)
      .find(entry => /-connect$/.test(entry.id) && entry.id !== 'access-connect');

    entry.action();

    expect(connection.type).not.toBe('Access');
    expect(connection.typeOption).toBeUndefined();
    expect(connection.businessObject.relationshipRef.accessType).toBeUndefined();
    expect(connection.businessObject.relationshipRef.isDirected).toBeUndefined();
    await save(modeler);
  });

  it('is copied to the new relationship of a junction', async () => {
    const { modeling, connection } = await openWith('Access');

    modeling.updateRelationshipAttribute(connection, 'accessType', 'Write');
    const junction = modeling.insertJunction(connection);

    expect(junction.outgoing[0].businessObject.relationshipRef.accessType).toBe('Write');
  });
});

describe('Strength (Influence)', () => {

  it('is in the first row of the context pad, after Set Relation', async () => {
    const { pad, connection } = await openWith('Influence');

    expect(firstRow(pad, connection)).toEqual([ 'set-connection', 'set-strength', 'insert-junction' ]);
  });

  it('opens the Strength panel: Enter saves the strength', async () => {
    const { modeler, pad, connection, relationship } = await openWith('Influence');

    pad.getContextPadEntries(connection)['set-strength'].action.click({}, connection);

    const panel = document.querySelector('.ajs-strength-panel');
    expect(panel.querySelector('.djs-popup-title').textContent).toBe('Strength');

    const input = panel.querySelector('input');
    expect(document.activeElement).toBe(input);
    // no list: the suggested strengths are shown in the empty field
    expect(panel.querySelector('datalist')).toBeNull();
    expect(input.placeholder).toBe('+, ++, -, --, 0 to 10, other...');

    input.value = ' ++ ';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(modeler.get('strengthPanel').isOpen()).toBe(false);
    expect(relationship().modifier).toBe('++');

    const xml = await save(modeler);
    expect(xml).toContain('modifier="++"');
    expect((await reopen(xml, 'Influence')).typeOption).toBe('++');
  });

  it('accepts any text, and an empty field removes the strength', async () => {
    const { modeler, connection, relationship } = await openWith('Influence');
    const strengthPanel = modeler.get('strengthPanel');

    let input = strengthPanel.open(connection, { x: 100, y: 100 }).querySelector('input');
    input.value = 'high';
    input.blur();

    expect(relationship().modifier).toBe('high');
    expect(await save(modeler)).toContain('modifier="high"');

    input = strengthPanel.open(connection, { x: 100, y: 100 }).querySelector('input');
    expect(input.value).toBe('high');
    input.value = '';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(relationship().modifier).toBeUndefined();
    expect(await save(modeler)).not.toContain('modifier');
  });

  it('Escape closes the panel without saving', async () => {
    const { modeler, connection, relationship } = await openWith('Influence');

    const input = modeler.get('strengthPanel').open(connection, { x: 100, y: 100 }).querySelector('input');
    input.value = '5';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(document.querySelector('.ajs-strength-panel')).toBeNull();
    expect(relationship().modifier).toBeUndefined();
  });

  it('can be undone', async () => {
    const { modeler, modeling, connection, relationship } = await openWith('Influence');

    modeling.updateRelationshipAttribute(connection, 'modifier', '+');
    modeling.updateRelationshipAttribute(connection, 'modifier', '-');
    modeler.get('commandStack').undo();

    expect(relationship().modifier).toBe('+');
  });
});

describe('Set Relation menu', () => {

  it('has no Directed or Read / Write buttons anymore', async () => {
    const { modeler } = await openWith('Access');

    expect(modeler.get('connectionMenuProvider').getHeaderEntries).toBeUndefined();
  });

  it('other relationships have no attribute entry', async () => {
    const { pad, registry } = await open();

    expect(firstRow(pad, registry.get('view-1-assignment'))).toEqual([ 'set-connection', 'insert-junction' ]);
  });
});
