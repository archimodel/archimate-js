/**
 * Junctions (And, Or): inserted at the end of a relationship with '->O',
 * relationships of the same type from the junction, And / Or switch,
 * removed with their last relationship.
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

import { getElements, getRelationships } from '../../lib/util/ModelUtil';

async function openSimpleModel(xml) {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(xml || simpleModel);

  const registry = modeler.get('elementRegistry');
  const root = modeler.get('canvas').getRootElement();

  return {
    modeler,
    registry,
    root,
    model: root.modelRef,
    modeling: modeler.get('modeling'),
    rules: modeler.get('rules'),
    actor: registry.get('view-1-actor'),
    role: registry.get('view-1-role'),
    app: registry.get('view-1-app'),
    assignment: registry.get('view-1-assignment')
  };
}

function junctions(registry) {
  return registry.filter(element => element.type === 'AndJunction' || element.type === 'OrJunction');
}

/** The entries of the context pad of an element, by row (group) */
function rows(modeler, element) {
  const entries = modeler.get('contextPadProvider').getContextPadEntries(element);
  const rows = {};

  Object.keys(entries).forEach(id => {
    (rows[entries[id].group] = rows[entries[id].group] || []).push(id);
  });

  return Object.values(rows);
}

/** Create a relationship as the Create Relation tool does: the rule gives its type */
function connect(modeler, source, target) {
  const allowed = modeler.get('rules').allowed('connection.create', { source, target });

  return allowed && modeler.get('modeling').connect(source, target, allowed);
}

async function insertJunction() {
  const opened = await openSimpleModel();
  const { modeler, assignment } = opened;

  modeler.get('contextPadProvider').getContextPadEntries(assignment)['insert-junction'].action.click({}, assignment);

  const junction = junctions(opened.registry)[0];
  const newConnection = junction.outgoing[0];

  return { ...opened, junction, newConnection };
}

describe('junction', () => {

  it('is inserted at the end of a relationship: A -> junction -> B', async () => {
    const { modeler, model, actor, role, assignment, junction, newConnection } = await insertJunction();

    expect(junction.type).toBe('OrJunction');
    expect(modeler.get('selection').get()).toEqual([ junction ]);

    // the relationship keeps its identifier and goes to the junction
    expect(assignment.source).toBe(actor);
    expect(assignment.target).toBe(junction);
    expect(assignment.businessObject.target).toBe(junction.businessObject);
    expect(assignment.businessObject.relationshipRef.id).toBe('assignment');
    expect(assignment.businessObject.relationshipRef.target).toBe(junction.businessObject.elementRef);

    // a new relationship of the same type goes from the junction to B
    expect(newConnection.target).toBe(role);
    expect(newConnection.type).toBe('Assignment');
    expect(newConnection.businessObject.relationshipRef.$type).toBe('archimate:Assignment');
    expect(newConnection.businessObject.relationshipRef.source).toBe(junction.businessObject.elementRef);
    expect(newConnection.businessObject.relationshipRef.target.id).toBe('role');

    // the junction is an element of the model and a node of the view
    expect(getElements(model)).toContain(junction.businessObject.elementRef);
    expect(junction.businessObject.elementRef.$type).toBe('archimate:OrJunction');
    expect(junction.businessObject.$parent.id).toBe('view-1');
    expect(getRelationships(model).length).toBe(3);

    // near the end of the relationship, between A and B
    expect(junction.width).toBe(15);
    expect(junction.x).toBeGreaterThan(actor.x + actor.width);
    expect(junction.x + junction.width).toBeLessThan(role.x);
  });

  it('is saved in the exchange format, and opened again', async () => {
    const { modeler } = await insertJunction();

    const { xml } = await modeler.saveXML({ format: true });

    expect(xml).toContain('xsi:type="OrJunction"');
    expect(await validate(xml)).toEqual([]);

    const reopened = await openSimpleModel(xml);
    const junction = junctions(reopened.registry)[0];

    expect(junction.type).toBe('OrJunction');
    expect(junction.incoming.map(connection => connection.source)).toEqual([ reopened.actor ]);
    expect(junction.outgoing.map(connection => connection.target)).toEqual([ reopened.role ]);
    expect(junction.outgoing[0].type).toBe('Assignment');
  });

  it('is drawn as a filled circle (And) or an empty circle (Or)', async () => {
    const { modeler, junction } = await insertJunction();

    const fill = () => getComputedStyle(modeler.get('elementRegistry').getGraphics(junction).querySelector('circle')).fill;

    expect(fill()).toBe('rgb(255, 255, 255)');

    modeler.get('modeling').replaceJunctionType(junction, 'AndJunction');

    expect(fill()).toBe('rgb(0, 0, 0)');
  });

  it('insertion is undone and redone in one step', async () => {
    const { modeler, registry, model, actor, role, assignment } = await insertJunction();

    modeler.get('commandStack').undo();

    expect(junctions(registry)).toEqual([]);
    expect(assignment.source).toBe(actor);
    expect(assignment.target).toBe(role);
    expect(assignment.businessObject.target).toBe(role.businessObject);
    expect(assignment.businessObject.relationshipRef.target.id).toBe('role');
    expect(getRelationships(model).map(relationship => relationship.id)).toEqual([ 'assignment', 'serving' ]);
    expect(getElements(model).some(element => /Junction$/.test(element.$type))).toBe(false);

    modeler.get('commandStack').redo();

    const junction = junctions(registry)[0];
    expect(assignment.target).toBe(junction);
    expect(getRelationships(model).length).toBe(3);
  });

  it('has Create Relation and the gear, Set Style, then Append Note and Remove, in its context pad', async () => {
    const { modeler, junction } = await insertJunction();

    expect(rows(modeler, junction)).toEqual([ [ 'connect-element', 'set-junction' ], [ 'set-style' ], [ 'append.note', 'delete' ] ]);

    const entries = modeler.get('contextPadProvider').getContextPadEntries(junction);
    expect(entries['connect-element'].className).toBe('archimate-relation-multi');
    expect(entries['append.note'].title).toBe('Append Note');
  });

  it('appends a note, joined to the junction by a line', async () => {
    const { modeler, registry, junction } = await insertJunction();

    modeler.get('contextPadProvider').getContextPadEntries(junction)['append.note'].action.click({}, junction);

    const note = registry.filter(element => element.type === 'Label')[0];
    expect(note).toBeDefined();
    expect(junction.outgoing.some(connection => connection.type === 'Line' && connection.target === note)).toBe(true);

    // a line is not a relationship: the junction stays with its relationships only
    const { xml } = await modeler.saveXML({ format: true });
    expect(await validate(xml)).toEqual([]);
  });

  it('is offered on every relationship, also on a relationship of a junction', async () => {
    const { modeler, modeling, assignment, newConnection, junction } = await insertJunction();

    // Set Relation, to reverse it
    expect(rows(modeler, assignment)).toEqual([ [ 'set-connection', 'insert-junction' ], [ 'set-style' ], [ 'append.note', 'delete' ] ]);
    expect(rows(modeler, newConnection)).toEqual([ [ 'set-connection', 'insert-junction' ], [ 'set-style' ], [ 'append.note', 'delete' ] ]);

    // A -> junction becomes A -> new junction -> junction
    const second = modeling.insertJunction(assignment);

    expect(assignment.target).toBe(second);
    expect(second.outgoing[0].target).toBe(junction);
    expect(second.outgoing[0].type).toBe('Assignment');
    expect(second.outgoing[0].businessObject.relationshipRef.target).toBe(junction.businessObject.elementRef);

    const { xml } = await modeler.saveXML({ format: true });
    expect(await validate(xml)).toEqual([]);
  });

  it('gives its relationships no other type, only the reverse (Set Relation)', async () => {
    const { modeler, assignment } = await insertJunction();

    const entries = modeler.get('connectionMenuProvider').getEntries(assignment);

    expect(entries.map(entry => entry.id)).toEqual([ 'reverse-relationship' ]);
    expect(entries[0].label).toBe('Assignment');
    expect(entries[0].description).toBe('From Or Junction to Business Actor');
  });

  it('reverses a relationship of a junction, with its identifier', async () => {
    const { modeler, model, actor, junction, assignment } = await insertJunction();

    modeler.get('connectionMenuProvider').getEntries(assignment)[0].action();

    expect(assignment.source).toBe(junction);
    expect(assignment.target).toBe(actor);
    expect(assignment.type).toBe('Assignment');
    expect(assignment.businessObject.source).toBe(junction.businessObject);
    expect(assignment.businessObject.target).toBe(actor.businessObject);

    const relationship = assignment.businessObject.relationshipRef;
    expect(relationship.id).toBe('assignment');
    expect(relationship.source).toBe(junction.businessObject.elementRef);
    expect(relationship.target.id).toBe('actor');
    expect(getRelationships(model).length).toBe(3);

    const { xml } = await modeler.saveXML({ format: true });
    expect(await validate(xml)).toEqual([]);

    modeler.get('commandStack').undo();

    expect(assignment.source).toBe(actor);
    expect(assignment.target).toBe(junction);
    expect(relationship.source.id).toBe('actor');
    expect(relationship.target).toBe(junction.businessObject.elementRef);
  });

  it('does not offer the reverse when the rules refuse it', async () => {
    const { modeler, modeling, root, junction } = await insertJunction();

    // Business Actor -> junction -> Business Role, and another Business Actor -> junction:
    // reversed, junction -> Business Actor would mean Business Actor -> Business Actor (no Assignment)
    const otherActor = modeling.createShape(
      modeler.get('elementFactory').createShape({ type: 'BusinessActor' }), { x: 400, y: 300 }, root, { attach: true });
    const incoming = modeling.connect(otherActor, junction, { type: 'Assignment' });

    expect(modeler.get('connectionMenuProvider').getEntries(incoming)).toEqual([]);
  });

  it('creates relationships of the type of the junction', async () => {
    const { modeler, modeling, root, junction } = await insertJunction();

    const otherRole = modeling.createShape(
      modeler.get('elementFactory').createShape({ type: 'BusinessRole' }), { x: 400, y: 300 }, root, { attach: true });

    const connection = connect(modeler, junction, otherRole);

    expect(connection.type).toBe('Assignment');
    expect(connection.businessObject.relationshipRef.$type).toBe('archimate:Assignment');
    expect(connection.businessObject.relationshipRef.source).toBe(junction.businessObject.elementRef);
    expect(connection.businessObject.relationshipRef.target).toBe(otherRole.businessObject.elementRef);
  });

  it('allows a relationship only if allowed between the elements it joins', async () => {
    const { rules, junction, actor, app } = await insertJunction();

    // Business Actor -> Business Role: Assignment
    expect(rules.allowed('connection.create', { source: junction, target: junction.outgoing[0].target }))
      .toEqual({ type: 'Assignment' });

    // Business Actor -> Business Actor: no Assignment
    expect(rules.allowed('connection.create', { source: junction, target: actor })).toBe(false);

    // Application Component -> the targets (Business Role): no Assignment
    expect(rules.allowed('connection.create', { source: app, target: junction })).toBe(false);
  });

  it('connects to a note with a line, to a junction of the same type, not to a relationship', async () => {
    const { modeler, modeling, root, junction, assignment } = await insertJunction();
    const factory = modeler.get('elementFactory');

    const note = modeling.createShape(factory.createShape({ type: 'Label' }), { x: 400, y: 300 }, root, { attach: true });
    expect(modeler.get('rules').allowed('connection.create', { source: junction, target: note })).toEqual({ type: 'Line' });

    // Serving: not the type of the junction (Assignment)
    const other = modeling.insertJunction(modeler.get('elementRegistry').get('view-1-serving'));
    expect(modeler.get('rules').allowed('connection.create', { source: junction, target: other })).toBe(false);

    const same = modeling.insertJunction(junction.outgoing[0]);
    expect(modeler.get('rules').allowed('connection.create', { source: same, target: junction })).toEqual({ type: 'Assignment' });

    // an association to a relationship only
    expect(modeler.get('rules').allowed('connection.create', { source: junction, target: assignment })).toBe(false);
  });

  it('is an Or junction, switches to And and back at each click on the gear, without a menu', async () => {
    const { modeler, model, junction, assignment, newConnection } = await insertJunction();
    const identifier = junction.businessObject.elementRef.id;
    const gear = () => modeler.get('contextPadProvider').getContextPadEntries(junction)['set-junction'].action.click({}, junction);

    expect(junction.type).toBe('OrJunction');

    gear();

    expect(modeler.get('popupMenu').isOpen()).toBe(false);

    const element = junction.businessObject.elementRef;
    expect(junction.type).toBe('AndJunction');
    expect(element.$type).toBe('archimate:AndJunction');
    expect(element.id).toBe(identifier);
    expect(getElements(model)).toContain(element);
    expect(getElements(model).filter(e => e.id === identifier).length).toBe(1);
    expect(assignment.businessObject.relationshipRef.target).toBe(element);
    expect(newConnection.businessObject.relationshipRef.source).toBe(element);

    const { xml } = await modeler.saveXML({ format: true });
    expect(xml).toContain('xsi:type="AndJunction"');
    expect(await validate(xml)).toEqual([]);

    gear();

    expect(junction.type).toBe('OrJunction');
    expect(junction.businessObject.elementRef.$type).toBe('archimate:OrJunction');
    expect(assignment.businessObject.relationshipRef.target).toBe(junction.businessObject.elementRef);

    modeler.get('commandStack').undo();
    expect(junction.type).toBe('AndJunction');
  });

  it('And: the brush opens the color menu of the disc', async () => {
    const { modeler, junction } = await insertJunction();

    modeler.get('modeling').replaceJunctionType(junction, 'AndJunction');

    modeler.get('contextPadProvider').getContextPadEntries(junction)['set-style'].action.click({}, junction);

    expect(document.querySelector('.djs-popup').classList.contains('line-color-options')).toBe(true);
    modeler.get('popupMenu').close();

    const entries = modeler.get('colorMenuProvider').getColorEntries('line', junction);
    entries.find(entry => entry.id === 'line-color-c00000').action();

    const fill = () => getComputedStyle(modeler.get('elementRegistry').getGraphics(junction).querySelector('circle')).fill;
    expect(junction.style.lineColor).toBe('#c00000');
    expect(fill()).toBe('rgb(192, 0, 0)');

    // Default: black, as a relationship
    modeler.get('colorMenuProvider').getColorEntries('line', junction).find(entry => entry.id === 'line-color-default').action();
    expect(fill()).toBe('rgb(0, 0, 0)');
  });

  it('Or: the brush opens the style menu of a relationship, line color and width', async () => {
    const { modeler, junction } = await insertJunction();

    modeler.get('contextPadProvider').getContextPadEntries(junction)['set-style'].action.click({}, junction);

    expect(document.querySelector('.djs-popup').classList.contains('style-options')).toBe(true);
    modeler.get('popupMenu').close();

    expect(modeler.get('styleMenuProvider').getStyleEntries(junction).map(entry => entry.id))
      .toEqual([ 'line-color', 'line-width' ]);

    modeler.get('styleMenuProvider').getLineWidthEntries(junction).find(entry => entry.id === 'line-width-3').action();

    const circle = modeler.get('elementRegistry').getGraphics(junction).querySelector('circle');
    expect(getComputedStyle(circle).strokeWidth).toBe('3px');
    expect(getComputedStyle(circle).fill).toBe('rgb(255, 255, 255)');
  });

  it('stays while it has a relationship, is removed with its last one', async () => {
    const { modeler, modeling, registry, junction, assignment, newConnection } = await insertJunction();

    modeling.removeElements([ assignment ]);
    expect(registry.get(junction.id)).toBe(junction);

    modeling.removeElements([ newConnection ]);
    expect(junctions(registry)).toEqual([]);

    modeler.get('commandStack').undo();
    expect(registry.get(junction.id)).toBe(junction);
    expect(junction.outgoing).toEqual([ newConnection ]);
  });

  it('is removed with its relationships when its elements are removed', async () => {
    const { modeling, registry, actor, role } = await insertJunction();

    modeling.removeElements([ role ]);
    expect(junctions(registry).length).toBe(1);

    modeling.removeElements([ actor ]);
    expect(junctions(registry)).toEqual([]);
  });

  it('can be removed itself, with its relationships', async () => {
    const { modeler, modeling, registry, junction, assignment } = await insertJunction();

    modeling.removeElements([ junction ]);

    expect(junctions(registry)).toEqual([]);
    expect(registry.get(assignment.id)).toBeUndefined();

    modeler.get('commandStack').undo();
    expect(registry.get(junction.id)).toBe(junction);
    expect(registry.get(assignment.id)).toBe(assignment);
  });

  it('has a fixed size and stays on the view', async () => {
    const { rules, junction, app } = await insertJunction();

    expect(rules.allowed('shape.resize', { shape: junction, newBounds: { width: 40, height: 40 } })).toBe(false);
    expect(rules.allowed('elements.move', { shapes: [ junction ], delta: { x: 300, y: 250 }, target: app })).toBe(false);
  });

  it('keeps A -> B when another view shows it: A -> junction and junction -> B are new', async () => {
    // the assignment is also shown in view-2
    const xml = simpleModel.replace(
      '      </view>\n    </diagrams>',
      `        <node xsi:type="Element" identifier="view-2-actor" x="100" y="300" w="120" h="55" elementRef="actor" />
        <node xsi:type="Element" identifier="view-2-role" x="400" y="300" w="120" h="55" elementRef="role" />
        <connection xsi:type="Relationship" identifier="view-2-assignment" source="view-2-actor" target="view-2-role" relationshipRef="assignment" />
      </view>
    </diagrams>`);
    const { modeler, model, modeling, assignment } = await openSimpleModel(xml);
    const relationship = assignment.businessObject.relationshipRef;
    const commandStack = modeler.get('commandStack');

    const junction = modeling.insertJunction(assignment);
    const created = assignment.businessObject.relationshipRef;

    // A -> B stays, as it was
    expect(getRelationships(model)).toContain(relationship);
    expect(relationship.target.id).toBe('role');
    expect(model.views.diagrams.view[1].connection[0].relationshipRef).toBe(relationship);

    // the connection shows a new relationship A -> junction, of the same type
    expect(created).not.toBe(relationship);
    expect(created.$type).toBe('archimate:Assignment');
    expect(created.source.id).toBe('actor');
    expect(created.target).toBe(junction.businessObject.elementRef);
    expect(junction.outgoing[0].businessObject.relationshipRef.target.id).toBe('role');
    expect(getRelationships(model).length).toBe(4);

    const { xml: saved } = await modeler.saveXML({ format: true });
    expect(await validate(saved)).toEqual([]);

    commandStack.undo();

    expect(assignment.businessObject.relationshipRef).toBe(relationship);
    expect(getRelationships(model).length).toBe(2);

    commandStack.redo();

    expect(assignment.businessObject.relationshipRef).toBe(created);
    expect(getRelationships(model)).toContain(relationship);
    expect(getRelationships(model).length).toBe(4);
  });

  it('has a name, edited under its circle, drawn under it, kept by the gear', async () => {
    const { modeler, modeling, junction } = await insertJunction();

    modeler.get('directEditing').activate(junction);
    expect(modeler.get('directEditing').isActive()).toBe(true);

    const bounds = modeler.get('labelEditingProvider').getEditingBBox(junction).bounds;
    const bbox = modeler.get('canvas').getAbsoluteBBox(junction);
    expect(bounds.y).toBeGreaterThanOrEqual(bbox.y + bbox.height);

    modeler.get('directEditing').cancel();

    modeling.updateLabel(junction, 'xor');

    expect(junction.businessObject.elementRef.name).toBe('xor');

    const gfx = modeler.get('elementRegistry').getGraphics(junction);
    const text = gfx.querySelector('text');
    expect(text.textContent).toBe('xor');
    expect(text.getBoundingClientRect().top).toBeGreaterThanOrEqual(gfx.querySelector('circle').getBoundingClientRect().bottom - 1);

    modeling.replaceJunctionType(junction, 'AndJunction');
    expect(modeler.get('elementRegistry').get(junction.id).businessObject.elementRef.name).toBe('xor');

    const { xml } = await modeler.saveXML({ format: true });
    expect(await validate(xml)).toEqual([]);
    expect(xml).toMatch(/xsi:type="AndJunction"[^>]*>\s*<name[^>]*>xor<\/name>/);

    // opened again
    const reopened = await openSimpleModel(xml);
    const junctionAgain = junctions(reopened.registry)[0];
    expect(reopened.registry.getGraphics(junctionAgain).querySelector('text').textContent).toBe('xor');

    // the name can be removed
    modeling.updateLabel(junction, '');
    expect(modeler.get('elementRegistry').getGraphics(junction).querySelector('text')).toBeNull();
    expect(await validate((await modeler.saveXML()).xml)).toEqual([]);
  });
});
