import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';

import { createContainer } from '../helper';

import simpleModel from '../fixtures/simple-model.xml?raw';

async function openSimpleModel() {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(simpleModel);

  const get = id => modeler.get('elementRegistry').get(id);

  return {
    modeler,
    actor: get('view-1-actor'),
    role: get('view-1-role'),
    app: get('view-1-app'),
    node: get('view-1-node'),
    systemSoftware: get('view-1-system-software'),
    assignment: get('view-1-assignment'),
    serving: get('view-1-serving'),
    root: modeler.get('canvas').getRootElement()
  };
}

/** Move elements as diagram-js does at the end of a drag: the rule says if, and how */
function drag(modeler, shapes, delta, target) {
  const allowed = modeler.get('rules').allowed('elements.move', { shapes, delta, target });

  if (allowed) {
    modeler.get('modeling').moveElements(shapes, delta, target, { primaryShape: shapes[0], attach: allowed === 'attach' });
  }

  return allowed;
}

/** The entries of the context pad of several elements, by row (group) */
function rows(modeler, elements) {
  const entries = modeler.get('contextPadProvider').getMultiElementContextPadEntries(elements);
  const rows = {};

  Object.keys(entries).forEach(id => {
    (rows[entries[id].group] = rows[entries[id].group] || []).push(id);
  });

  return Object.values(rows);
}

describe('several elements', () => {

  it('move together on the view, with their relationship', async () => {
    const { modeler, actor, role, assignment, root } = await openSimpleModel();
    const { x, y } = actor;
    const waypoint = { ...assignment.waypoints[0] };

    expect(drag(modeler, [ actor, role, assignment ], { x: 30, y: 40 }, root)).toBe(true);

    expect([ actor.x, actor.y ]).toEqual([ x + 30, y + 40 ]);
    expect([ role.x, role.y ]).toEqual([ 340 + 30, 72 + 40 ]);
    expect(assignment.waypoints[0].x).toBe(waypoint.x + 30);
  });

  it('draw arrows that the preview of a move can find (valid CSS ids)', async () => {
    const { modeler, assignment } = await openSimpleModel();

    // a width of 3: a marker factor of 1.5
    modeler.get('modeling').updateStyle(assignment, { lineWidth: 3, lineColor: '#C00000' });

    const container = modeler.get('canvas').getContainer();
    const ids = [ ...container.querySelectorAll('marker') ].map(marker => marker.id);

    expect(ids.length).toBeGreaterThan(0);
    ids.forEach(id => expect(container.querySelector('marker#' + id)).not.toBeNull());
  });

  it('stay nested when moved inside the element they are nested in', async () => {
    const { modeler, node, systemSoftware } = await openSimpleModel();
    const other = modeler.get('elementFactory').createShape({ type: 'SystemSoftware' });
    modeler.get('modeling').createShape(other, { x: 410, y: 400 }, node, { attach: true });

    expect(other.host).toBe(node);
    expect(drag(modeler, [ systemSoftware, other ], { x: 5, y: 5 }, node)).toBe('attach');

    expect(systemSoftware.host).toBe(node);
    expect(other.host).toBe(node);
    expect(node.attachers).toContain(systemSoftware);
  });

  it('leave the element they are nested in when moved on the view', async () => {
    const { modeler, node, systemSoftware, actor, root } = await openSimpleModel();

    expect(drag(modeler, [ systemSoftware, actor ], { x: 500, y: 200 }, root)).toBe(true);

    // the view, as for the nodes read from the XML
    expect(systemSoftware.host).toBe(root);
    expect(node.attachers).not.toContain(systemSoftware);
    expect(root.businessObject.node).toContain(systemSoftware.businessObject);
    expect(node.businessObject.node || []).not.toContain(systemSoftware.businessObject);
  });

  it('cannot be dropped onto another element', async () => {
    const { modeler, actor, role, app } = await openSimpleModel();

    expect(drag(modeler, [ actor, role ], { x: 500, y: 250 }, app)).toBe(false);
  });

  it('still lets one element nest in another', async () => {
    const { modeler, actor, app } = await openSimpleModel();

    expect(drag(modeler, [ actor ], { x: 560, y: 260 }, app)).toBe('attach');
    expect(actor.host).toBe(app);
  });
});

describe('context pad of several elements', () => {

  it('shows Text and Style, then Remove, for elements', async () => {
    const { modeler, actor, role } = await openSimpleModel();

    expect(rows(modeler, [ actor, role ])).toEqual([ [ 'set-text', 'set-style' ], [ 'delete' ] ]);
  });

  it('shows Text and Style, then Remove, for relationships, and for elements with relationships', async () => {
    const { modeler, actor, role, assignment, serving } = await openSimpleModel();

    expect(rows(modeler, [ assignment, serving ])).toEqual([ [ 'set-text', 'set-style' ], [ 'delete' ] ]);
    expect(rows(modeler, [ actor, role, assignment ])).toEqual([ [ 'set-text', 'set-style' ], [ 'delete' ] ]);
  });

  it('removes all of them, in one undo step', async () => {
    const { modeler, actor, role, assignment } = await openSimpleModel();
    const registry = modeler.get('elementRegistry');

    modeler.get('contextPadProvider').getMultiElementContextPadEntries([ actor, assignment ])
      .delete.action.click({}, [ actor, assignment ]);

    expect(registry.get('view-1-actor')).toBeUndefined();
    expect(registry.get('view-1-assignment')).toBeUndefined();
    expect(registry.get(role.id)).toBe(role);

    modeler.get('commandStack').undo();
    expect(registry.get('view-1-actor')).toBe(actor);
    expect(registry.get('view-1-assignment')).toBe(assignment);
  });

  it('opens the text menu and the style menu for all of them', async () => {
    const { modeler, actor, role } = await openSimpleModel();
    const entries = modeler.get('contextPadProvider').getMultiElementContextPadEntries([ actor, role ]);

    entries['set-style'].action.click({}, [ actor, role ]);
    expect(document.querySelector('.djs-popup').classList.contains('style-options')).toBe(true);
    modeler.get('popupMenu').close();

    entries['set-text'].action.click({ x: 0, y: 0 }, [ actor, role ]);
    expect(document.querySelector('.djs-popup').classList.contains('text-options')).toBe(true);
    modeler.get('popupMenu').close();
  });

  it('changes the line of elements and relationships, the fill of the elements only', async () => {
    const { modeler, actor, assignment } = await openSimpleModel();
    const colors = kind => modeler.get('colorMenuProvider').getColorEntries(kind, [ assignment, actor ]);

    expect(modeler.get('styleMenuProvider').getStyleEntries([ assignment, actor ]).map(entry => entry.id))
      .toEqual([ 'fill-color', 'line-color', 'line-width' ]);

    colors('line').find(entry => entry.id === 'line-color-c00000').action();
    colors('fill').find(entry => entry.id === 'fill-color-ff0000').action();
    modeler.get('styleMenuProvider').getLineWidthEntries([ assignment, actor ])
      .find(entry => entry.id === 'line-width-3').action();

    expect([ actor.style.lineColor, assignment.style.lineColor ]).toEqual([ '#c00000', '#c00000' ]);
    expect(actor.style.fillColor).toBe('#ff0000');
    expect(assignment.style.fillColor).toBeUndefined();
    expect([ actor.style.lineWidth, assignment.style.lineWidth ]).toEqual([ 3, 3 ]);
  });
});
