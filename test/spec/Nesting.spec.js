/**
 * Nesting a node in another one: created or moved into it, it follows it, it is drawn
 * above it, and a menu offers the relationships the nesting can show (ArchiMate 3.2).
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import { getRelationships } from '../../lib/util/ModelUtil';
import { getAllowedNestingRelationships } from '../../lib/util/NestingUtil';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

// the role, without its relationship with the actor
const withoutAssignment = simpleModel
  .replace(/\s*<relationship xsi:type="Assignment"[^>]*\/>/, '')
  .replace(/\s*<connection xsi:type="Relationship" identifier="view-1-assignment"[\s\S]*?<\/connection>/, '');

async function open(xml) {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(xml || simpleModel);

  const registry = modeler.get('elementRegistry');

  return {
    modeler,
    registry,
    model: modeler.get('canvas').getRootElement().modelRef,
    modeling: modeler.get('modeling'),
    commandStack: modeler.get('commandStack'),
    popupMenu: modeler.get('popupMenu'),
    elementFactory: modeler.get('elementFactory'),
    rules: modeler.get('rules'),
    actor: registry.get('view-1-actor'),
    role: registry.get('view-1-role')
  };
}

async function save(modeler) {
  const { xml } = await modeler.saveXML({ format: true });
  expect(await validate(xml)).toEqual([]);

  return xml;
}

// the actor made large enough, then the role moved into it
function nestRole({ modeling, actor, role }) {
  modeling.resizeShape(actor, { x: 40, y: 72, width: 400, height: 250 });
  modeling.moveElements([ role ], { x: -200, y: 100 }, actor, { attach: true });
}

// the menu opens once the selection is shown
function nextTick() {
  return new Promise(resolve => setTimeout(resolve, 10));
}

function menuEntries() {
  return [ ...document.querySelectorAll('.djs-popup .entry') ].map(entry => entry.dataset.id);
}

describe('nesting', () => {

  it('a node created on a node is nested in it', async () => {
    const { modeler, modeling, elementFactory, rules, actor } = await open();

    modeling.resizeShape(actor, { x: 40, y: 72, width: 400, height: 250 });

    const shape = elementFactory.createShape({ type: 'BusinessRole' });
    expect(rules.allowed('elements.create', { elements: [ shape ], target: actor, position: { x: 200, y: 200 } })).toBe('attach');

    modeling.createShape(shape, { x: 200, y: 200 }, actor, { attach: true });
    expect(shape.host).toBe(actor);
    expect(actor.businessObject.node).toContain(shape.businessObject);

    await save(modeler);
  });

  it('the nested node follows its container and is drawn above it', async () => {
    const opened = await open();
    const { modeling, actor, role } = opened;

    nestRole(opened);
    expect(role.host).toBe(actor);

    const children = () => actor.parent.children;
    expect(children().indexOf(role)).toBeGreaterThan(children().indexOf(actor));

    // the container moved: it goes up the order, the nested node stays above it
    const y = role.y;
    modeling.moveElements([ actor ], { x: 0, y: 50 });
    expect(role.y).toBe(y + 50);
    expect(children().indexOf(role)).toBeGreaterThan(children().indexOf(actor));

    // in the SVG too
    const layer = [ ...modeler(opened).get('canvas').getActiveLayer().querySelectorAll('.djs-element') ].map(e => e.dataset.elementId);
    expect(layer.indexOf('view-1-role')).toBeGreaterThan(layer.indexOf('view-1-actor'));
  });

  it('the name of the container goes from the middle to the top; undo puts it back', async () => {
    const opened = await open();
    const { modeler, commandStack, actor } = opened;

    expect(actor.style.textPosition).toBe('middle');

    nestRole(opened);
    expect(actor.style.textPosition).toBe('top');
    expect(actor.businessObject.textAlign).toBe('center-top');

    const xml = await save(modeler);
    expect(xml).toMatch(/identifier="view-1-actor"[^>]*am:textAlign="center-top"/);

    commandStack.undo();
    expect(actor.style.textPosition).toBe('middle');
    expect(actor.businessObject.textAlign).toBe('center-middle');
  });

  it('a name at the bottom stays there', async () => {
    const opened = await open();
    const { modeling, actor } = opened;

    modeling.updateStyle([ actor ], { textPosition: 'bottom' });
    nestRole(opened);

    expect(actor.style.textPosition).toBe('bottom');
  });

  it('an existing relationship: no menu, its connexion is hidden, the relationship stays', async () => {
    const opened = await open();
    const { registry, model } = opened;

    nestRole(opened);
    await nextTick();

    expect(registry.get('view-1-assignment')).toBeUndefined();
    expect(getRelationships(model).map(r => r.identifier)).toContain('assignment');
    expect(menuEntries()).toEqual([]);
  });

  it('no relationship: a menu of the relationships the metamodel allows, and "No relationship"', async () => {
    const opened = await open(withoutAssignment);
    const { modeler, model, commandStack, popupMenu } = opened;

    nestRole(opened);
    await nextTick();

    const entries = menuEntries();
    expect(entries).toContain('nesting-assignment');
    expect(entries[entries.length - 1]).toBe('nesting-none');
    expect(entries).not.toContain('nesting-serving');

    document.querySelector('.djs-popup .entry[data-id="nesting-assignment"]').click();
    expect(popupMenu.isOpen()).toBe(false);

    const relationship = getRelationships(model).find(r => r.type === 'Assignment');
    expect(relationship.source.identifier).toBe('actor');
    expect(relationship.target.identifier).toBe('role');
    await save(modeler);

    commandStack.undo();
    expect(getRelationships(model).find(r => r.type === 'Assignment')).toBeUndefined();
  });

  it('"No relationship" nests without a relationship and closes the menu', async () => {
    const opened = await open(withoutAssignment);
    const { model, popupMenu, actor, role } = opened;

    nestRole(opened);
    await nextTick();
    document.querySelector('.djs-popup .entry[data-id="nesting-none"]').click();

    expect(role.host).toBe(actor);
    expect(getRelationships(model).map(r => r.identifier)).toEqual([ 'serving' ]);
    expect(popupMenu.isOpen()).toBe(false);
  });

  it('moved inside its container, the node is not asked about again', async () => {
    const opened = await open(withoutAssignment);
    const { modeling, popupMenu, actor, role } = opened;

    nestRole(opened);
    await nextTick();
    expect(popupMenu.isOpen()).toBe(true);
    popupMenu.close();

    modeling.moveElements([ role ], { x: 20, y: 10 }, actor, { attach: true });
    await nextTick();

    expect(role.host).toBe(actor);
    expect(popupMenu.isOpen()).toBe(false);
  });

  it('a connexion drawn between the container and its nested node is hidden once typed; undo shows it', async () => {
    const opened = await open(withoutAssignment);
    const { modeler, modeling, popupMenu, commandStack, model, actor, role } = opened;

    nestRole(opened);
    await nextTick();
    popupMenu.close();

    // drawn, then its type chosen in the menu
    const connection = modeling.connect(actor, role, { type: 'Relationship' });
    expect(connection.parent).toBeTruthy();

    modeling.replaceRelationshipType(connection, 'Assignment');
    expect(connection.parent).toBeFalsy();

    const [ assignment ] = getRelationships(model).filter(r => r.type === 'Assignment');
    expect(assignment.source).toBe(actor.businessObject.elementRef);
    expect(assignment.target).toBe(role.businessObject.elementRef);

    // the nesting stays, and the container still holds its node in the XML
    modeling.moveElements([ actor ], { x: 0, y: 50 });
    expect(role.host).toBe(actor);
    expect(actor.parent.businessObject.node).toContain(actor.businessObject);

    await save(modeler);

    commandStack.undo();
    commandStack.undo();
    expect(connection.parent).toBeTruthy();
    expect(connection.type).toBe('Relationship');
  });

  it('a connexion between two nodes side by side stays once typed', async () => {
    const { modeling, actor, role } = await open(withoutAssignment);

    const connection = modeling.connect(actor, role, { type: 'Relationship' });
    modeling.replaceRelationshipType(connection, 'Assignment');

    expect(connection.parent).toBeTruthy();
  });

  it('nodes moved together, or without a target (keyboard), stay in the view', async () => {
    const { modeler, modeling, actor, role } = await open();
    const view = actor.parent;
    const nodes = () => view.businessObject.node.map(node => node.identifier);

    modeling.moveElements([ actor, role ], { x: 10, y: 10 }, view);
    modeling.moveElements([ actor ], { x: 10, y: 10 });
    expect(nodes()).toContain('view-1-actor');
    expect(nodes()).toContain('view-1-role');

    await save(modeler);
  });

  it('a container moved without a target keeps its nested node', async () => {
    const opened = await open();
    const { modeler, modeling, actor, role } = opened;

    nestRole(opened);
    modeling.moveElements([ actor ], { x: 0, y: 50 });

    expect(actor.parent.businessObject.node).toContain(actor.businessObject);
    expect(actor.businessObject.node).toContain(role.businessObject);

    await save(modeler);
  });

  it('out, in and out again: one connexion, of the same relationship', async () => {
    const opened = await open(withoutAssignment);
    const { modeler, modeling, commandStack, model, actor, role } = opened;
    const view = actor.parent;

    const assignments = () => getRelationships(model).filter(r => r.type === 'Assignment');
    const connexions = () => [ ...role.incoming, ...role.outgoing ];

    nestRole(opened);
    await nextTick();
    document.querySelector('.djs-popup .entry[data-id="nesting-assignment"]').click();

    const [ assignment ] = assignments();

    for (const round of [ 1, 2 ]) {
      modeling.moveElements([ role ], { x: 600, y: 0 }, view, { attach: true });
      await nextTick();
      expect(assignments(), 'out ' + round).toEqual([ assignment ]);
      expect(connexions().map(c => c.businessObject.relationshipRef), 'out ' + round).toEqual([ assignment ]);

      if (round === 1) {
        modeling.moveElements([ role ], { x: -600, y: 0 }, actor, { attach: true });
        await nextTick();
        expect(connexions()).toEqual([]);
        expect(assignments()).toEqual([ assignment ]);
      }
    }

    await save(modeler);

    commandStack.undo();
    expect(connexions()).toEqual([]);
    expect(assignments()).toEqual([ assignment ]);
  });

  it('specialization goes from the nested element to the outer one', async () => {
    const { registry } = await open();

    const actor = registry.get('view-1-actor');

    // a second Business Actor node, nested in the first one
    const options = getAllowedNestingRelationships(actor, { type: 'BusinessActor', businessObject: { $instanceOf: () => true, elementRef: { name: 'nested' } } });
    const specialization = options.find(option => option.type === 'Specialization');

    expect(specialization.source.name).toBe('nested');
    expect(specialization.target).toBe(actor.businessObject.elementRef);
  });

  it('undo of the nesting closes nothing and asks nothing', async () => {
    const opened = await open(withoutAssignment);
    const { commandStack, popupMenu, actor, role } = opened;

    nestRole(opened);
    await nextTick();
    popupMenu.close();

    commandStack.undo();
    await nextTick();
    expect(role.host).not.toBe(actor);
    expect(popupMenu.isOpen()).toBe(false);

    commandStack.redo();
    await nextTick();
    expect(role.host).toBe(actor);
    expect(popupMenu.isOpen()).toBe(false);
  });
});

function modeler(opened) {
  return opened.modeler;
}
