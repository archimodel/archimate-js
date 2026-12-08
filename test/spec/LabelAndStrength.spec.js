/**
 * The label of a node or a connexion (the text it shows in place of the name),
 * Show Label (the eye of the text menu), the label edited after the type of a new connexion,
 * the strength of an Influence relationship shown above the label.
 */
import { describe, it, expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import Modeler from '../../lib/Modeler';
import { getNameLabel, getStrengthLabel } from '../../lib/util/LabelUtil';
import { getRelationships } from '../../lib/util/ModelUtil';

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
    actor: registry.get('view-1-actor'),
    role: registry.get('view-1-role'),
    assignment: registry.get('view-1-assignment')
  };
}

async function save(modeler) {
  const { xml } = await modeler.saveXML({ format: true });
  expect(await validate(xml)).toEqual([]);

  return xml;
}

function text(registry, element) {
  const gfx = registry.getGraphics(element);
  return [ ...gfx.querySelectorAll('text') ].map(t => t.textContent).join(' ');
}

function mid(element) {
  return { x: element.x + element.width / 2, y: element.y + element.height / 2 };
}

describe('label', () => {

  it('of a node: shown in place of the name, saved as <label>, empty shows the name again', async () => {
    const { modeler, registry, modeling, commandStack, actor } = await open();

    modeling.updateViewLabel(actor, 'The actor');

    expect(actor.businessObject.elementRef.name).toBe('Business Actor');
    expect(actor.businessObject.label).toBe('The actor');
    expect(text(registry, actor)).toContain('The actor');

    // the name changes, the label stays shown
    modeling.updateName(actor, 'Customer');
    expect(actor.businessObject.elementRef.name).toBe('Customer');
    expect(text(registry, actor)).toContain('The actor');

    const xml = await save(modeler);
    expect(xml).toMatch(/identifier="view-1-actor"[\s\S]*?<label[^>]*>The actor<\/label>/);

    const reopened = await open(xml);
    expect(text(reopened.registry, reopened.actor)).toContain('The actor');

    modeling.updateViewLabel(actor, '');
    expect(actor.businessObject.label).toBeUndefined();
    expect(text(registry, actor)).toContain('Customer');

    commandStack.undo();
    expect(text(registry, actor)).toContain('The actor');
  });

  it('of a connexion: its label shape shows it, double-click edits it', async () => {
    const { modeler, registry, modeling, assignment } = await open();

    modeling.updateName(assignment, 'plays');
    modeling.updateViewLabel(assignment, 'is assigned');

    const label = getNameLabel(assignment);
    expect(text(registry, label)).toBe('is assigned');
    expect(assignment.businessObject.relationshipRef.name).toBe('plays');

    // double-click edits what is shown: the label
    const context = modeler.get('labelEditingProvider').activate(assignment);
    expect(context.text).toBe('is assigned');

    modeling.updateLabel(assignment, 'assigned to');
    expect(assignment.businessObject.label).toBe('assigned to');
    expect(assignment.businessObject.relationshipRef.name).toBe('plays');

    await save(modeler);
  });

  it('of a new connexion: none, it shows the name of its relationship', async () => {
    const { modeler, modeling, actor, role } = await open();

    const connection = modeling.connect(role, actor, { type: 'Association' });
    modeling.updateName(connection, 'knows');

    expect(connection.businessObject.label).toBeUndefined();
    expect(await save(modeler)).not.toMatch(/<connection[^>]*>\s*<label/);
  });

  it('is edited at once after the type of a new connexion is chosen', async () => {
    const { modeler, modeling, actor, role } = await open();

    const connection = modeling.connect(role, actor, { type: 'Relationship' });

    modeler.get('connectionMenuProvider').getEntries(connection)
      .find(entry => entry.id === 'association-connect')
      .action();

    await new Promise(resolve => setTimeout(resolve, 10));

    const directEditing = modeler.get('directEditing');
    expect(directEditing.isActive()).toBe(true);
    expect(directEditing._active.element).toBe(connection);
    directEditing.cancel();
  });
});

describe('Show Label', () => {

  it('hides and shows the label with the eye of the text menu, saved, undone', async () => {
    const { modeler, registry, modeling, commandStack, assignment } = await open();

    modeling.updateName(assignment, 'plays');
    const label = getNameLabel(assignment);
    const textMenu = modeler.get('textMenuProvider');

    let eye = textMenu.getEntries([ assignment ]).find(entry => entry.id === 'toggle-label');
    expect(eye.title).toBe('Hide label');

    eye.action();

    expect(label.hidden).toBe(true);
    expect(registry.getGraphics(label).style.display).toBe('none');
    expect(assignment.businessObject.showLabel).toBe(false);

    eye = textMenu.getEntries([ assignment ]).find(entry => entry.id === 'toggle-label');
    expect(eye.title).toBe('Show label');

    const xml = await save(modeler);
    expect(xml).toContain('am:showLabel="false"');
    expect(xml).toMatch(/identifier="view-1-assignment"[^>]*am:labelX/);

    const reopened = await open(xml);
    expect(getNameLabel(reopened.assignment).hidden).toBe(true);

    commandStack.undo();
    expect(label.hidden).toBe(false);
    expect(assignment.businessObject.showLabel).toBeUndefined();
  });

  it('is offered for connexions and junctions only', async () => {
    const { modeler, modeling, actor, assignment } = await open();
    const textMenu = modeler.get('textMenuProvider');

    const junction = modeling.insertJunction(assignment);

    expect(textMenu.getEntries([ junction ]).map(entry => entry.id)).toContain('toggle-label');
    expect(textMenu.getEntries([ actor ]).map(entry => entry.id)).not.toContain('toggle-label');
  });

  it('a hidden label stays hidden when the name changes', async () => {
    const { modeling, assignment } = await open();

    modeling.setLabelVisible(assignment, false);
    modeling.updateName(assignment, 'plays');

    expect(getNameLabel(assignment).hidden).toBe(true);
  });
});

describe('strength', () => {

  async function influence() {
    const opened = await open();
    const connection = opened.modeling.connect(opened.actor, opened.role, { type: 'Influence' });

    return { ...opened, connection };
  }

  it('is shown above the label, saved and opened again', async () => {
    const { modeler, registry, modeling, connection } = await influence();

    modeling.updateName(connection, 'helps');
    modeling.updateRelationshipAttribute(connection, 'modifier', '++');

    const strength = getStrengthLabel(connection);
    const label = getNameLabel(connection);

    expect(text(registry, strength)).toBe('++');
    expect(strength.y + strength.height).toBeLessThanOrEqual(label.y);
    expect(Math.abs(mid(strength).x - mid(label).x)).toBeLessThanOrEqual(1);

    const xml = await save(modeler);
    expect(xml).toMatch(/am:strengthX="-?\d+" am:strengthY="-?\d+"/);

    const reopened = await open(xml);
    const connectionAgain = reopened.registry.filter(element => element.type === 'Influence')[0];
    expect(text(reopened.registry, getStrengthLabel(connectionAgain))).toBe('++');
    expect(mid(getStrengthLabel(connectionAgain)).y).toBeCloseTo(mid(strength).y, 0);
  });

  it('moves above a label that appears over it', async () => {
    const { modeling, commandStack, connection } = await influence();

    modeling.updateRelationshipAttribute(connection, 'modifier', '++');
    const strength = getStrengthLabel(connection);
    const before = mid(strength);

    modeling.updateName(connection, 'helps');
    const label = getNameLabel(connection);

    expect(strength.y + strength.height).toBeLessThanOrEqual(label.y);

    commandStack.undo();
    expect(mid(strength)).toEqual(before);
  });

  it('is moved by the user, apart from the label, and follows the connexion', async () => {
    const { registry, modeling, commandStack, connection } = await influence();

    modeling.updateRelationshipAttribute(connection, 'modifier', '+');
    const strength = getStrengthLabel(connection);
    const before = mid(strength);

    modeling.moveElements([ strength ], { x: 40, y: -20 });
    expect(connection.businessObject.strengthX).toBe(Math.round(before.x + 40));

    commandStack.undo();
    expect(mid(strength)).toEqual(before);

    modeling.moveElements([ registry.get('view-1-actor'), registry.get('view-1-role') ], { x: 0, y: 100 });
    expect(mid(strength).y).toBeCloseTo(before.y + 100, 0);
  });

  it('is removed with the strength, and with the Influence type', async () => {
    const { modeling, commandStack, connection } = await influence();

    modeling.updateRelationshipAttribute(connection, 'modifier', '--');
    modeling.updateRelationshipAttribute(connection, 'modifier', '');
    expect(getStrengthLabel(connection)).toBeUndefined();

    commandStack.undo();
    expect(getStrengthLabel(connection)).toBeDefined();

    modeling.replaceRelationshipType(connection, 'Association');
    expect(getStrengthLabel(connection)).toBeUndefined();
  });

  it('is not hidden by Show Label; double-click opens the Strength panel', async () => {
    const { modeler, registry, modeling, connection } = await influence();

    modeling.updateName(connection, 'helps');
    modeling.updateRelationshipAttribute(connection, 'modifier', '5');
    modeling.setLabelVisible(connection, false);

    const strength = getStrengthLabel(connection);
    expect(strength.hidden).toBeFalsy();

    await userEvent.dblClick(registry.getGraphics(strength));

    expect(modeler.get('directEditing').isActive()).toBe(false);
    expect(document.querySelector('.ajs-strength-panel input').value).toBe('5');
    modeler.get('strengthPanel').close();
  });

  it('removing its label removes the strength; removing the connexion keeps the name of its relationship', async () => {
    const { modeler, modeling, commandStack, connection } = await influence();

    modeling.updateName(connection, 'helps');
    modeling.updateRelationshipAttribute(connection, 'modifier', '+');
    const relationship = connection.businessObject.relationshipRef;

    modeling.removeElements([ getStrengthLabel(connection) ]);
    expect(relationship.modifier).toBeUndefined();
    expect(relationship.name).toBe('helps');

    // shown nowhere else: the relationship goes, undo brings it back with its name
    modeling.removeElements([ connection ]);
    const model = modeler.get('canvas').getRootElement().modelRef;
    expect(getRelationships(model)).not.toContain(relationship);

    commandStack.undo();
    expect(getRelationships(model)).toContain(relationship);
    expect(relationship.name).toBe('helps');
  });
});
