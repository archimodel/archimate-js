import { describe, it, expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import Modeler from '../../lib/Modeler';
import NavigatedViewer from '../../lib/NavigatedViewer';
import ViewTabsModule from '../../lib/features/view-tabs';
import { getViews } from '../../lib/util/ModelUtil';

import '../../assets/properties-panel.css';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

// the second view shows the same actor, role and relationship as the first one, and a junction is in both
const node = (view, id, ref, x) =>
  `<node xsi:type="Element" identifier="${ view }-${ id }" elementRef="${ ref }" x="${ x }" y="300" w="20" h="20"/>`;

const sharedModel = simpleModel
  .replace('</elements>', '<element xsi:type="OrJunction" identifier="or"><name></name></element></elements>')
  .replace('</relationships>',
    '<relationship xsi:type="Influence" identifier="influence" source="actor" target="role"/></relationships>')
  .replace(/<view [^>]*identifier="view-2"[\s\S]*?<\/view>/, `
    <view xsi:type="Diagram" identifier="view-2"><name>Application View</name>
      ${ node('view-2', 'actor', 'actor', 0) }${ node('view-2', 'role', 'role', 300) }${ node('view-2', 'or', 'or', 600) }
      <connection xsi:type="Relationship" identifier="view-2-influence" relationshipRef="influence" source="view-2-actor" target="view-2-role"/>
    </view>
    <view xsi:type="Diagram" identifier="view-3"><name>Third</name>
      ${ node('view-3', 'actor', 'actor', 0) }${ node('view-3', 'role', 'role', 300) }${ node('view-3', 'or', 'or', 600) }
      <connection xsi:type="Relationship" identifier="view-3-influence" relationshipRef="influence" source="view-3-actor" target="view-3-role"/>
    </view>`);

async function open(xml = simpleModel, Diagram = Modeler) {
  const tabs = createContainer();
  const diagram = new Diagram({
    container: createContainer(),
    additionalModules: [ ViewTabsModule ],
    viewTabs: { parent: tabs }
  });

  await diagram.importXML(xml);

  return {
    diagram,
    get: (name) => diagram.get(name),
    element: (id) => diagram.get('elementRegistry').get(id),
    current: () => diagram.get('canvas').getRootElement().businessObject.id,
    names: () => [ ...tabs.querySelectorAll('[role=tab]') ].map(tab => tab.textContent),
    tab: (id) => tabs.querySelector(`[data-view-id="${ id }"]`),
    selected: () => [ ...tabs.querySelectorAll('[aria-selected=true]') ].map(tab => tab.dataset.viewId),
    close: (id) => tabs.querySelector(`[data-view-id="${ id }"] + .ajs-view-tab-close`)
  };
}

async function save(diagram) {
  const { xml } = await diagram.saveXML({ format: true });
  expect(await validate(xml)).toEqual([]);
  return xml;
}

const rendered = () => new Promise(resolve => setTimeout(resolve, 60));

describe('open views', () => {

  it('keeps the views already shown, with their zoom', async () => {
    const { diagram, get, element, current } = await open();
    const canvas = get('canvas');

    canvas.viewbox({ x: 11, y: 22, width: canvas.getSize().width / 2, height: canvas.getSize().height / 2 });
    const { x, y, scale } = canvas.viewbox();
    const shape = element('view-1-actor');

    await diagram.showView('view-2');
    expect(current()).toBe('view-2');
    expect(canvas.viewbox().x).not.toBe(x);

    await diagram.showView('view-1');
    expect(element('view-1-actor')).toBe(shape);
    expect(canvas.viewbox()).toMatchObject({ x, y, scale });

    await expect(diagram.showView('missing')).rejects.toThrow('View <missing> not found');
  });

  it('has one history: undo and redo show the view of the change', async () => {
    const { diagram, get, element, current } = await open();
    const before = await save(diagram);
    const commandStack = get('commandStack');

    get('modeling').moveElements([ element('view-1-actor') ], { x: 10, y: 0 });
    await diagram.showView('view-2');
    get('modeling').moveElements([ element('view-2-app') ], { x: 0, y: 10 });
    const after = await save(diagram);

    await diagram.showView('view-1');
    commandStack.undo();
    expect(current()).toBe('view-2');
    commandStack.undo();
    expect(current()).toBe('view-1');
    expect(await save(diagram)).toBe(before);

    commandStack.redo();
    expect(current()).toBe('view-1');
    commandStack.redo();
    expect(current()).toBe('view-2');
    expect(await save(diagram)).toBe(after);
  });

  it('draws in the current view', async () => {
    const { diagram, get } = await open();
    await diagram.showView('view-2');
    await diagram.showView('view-1');

    const root = get('canvas').getRootElement();
    const shape = get('modeling').createShape(
      get('elementFactory').createShape({ type: 'BusinessActor' }), { x: 500, y: 500 }, root, { attach: true });
    const [ first, second ] = getViews(diagram.getModel());

    expect(first.node).toContain(shape.businessObject);
    expect(second.node).not.toContain(shape.businessObject);

    // only what the user sees is selected
    get('editorActions').trigger('selectElements');
    expect(get('selection').get().every(element => get('canvas').findRoot(element) === root)).toBe(true);
  });

  it('exports the current view', async () => {
    const { diagram } = await open();
    const first = (await diagram.saveSVG()).svg;

    await diagram.showView('view-2');
    expect((await diagram.saveSVG()).svg).not.toContain('view-1-actor');
    await diagram.showView('view-1');
    expect((await diagram.saveSVG()).svg).toBe(first);
  });

  it('draws a new name, type or attribute in all the open views', async () => {
    const { diagram, get, element } = await open(sharedModel);
    const modeling = get('modeling');
    await diagram.showView('view-2');
    await diagram.showView('view-3');
    const before = await save(diagram);
    const both = (id) => [ element('view-2-' + id), element('view-3-' + id) ];
    const state = () => [ 'actor', 'or', 'influence' ].map(id => both(id).map(({ name, type, typeOption, labels }) =>
      [ name || '', type, typeOption || '', labels.length ]));
    const initial = state();

    modeling.updateLabel(element('view-3-actor'), 'Customer');
    expect(both('actor').map(({ name }) => name)).toEqual([ 'Customer', 'Customer' ]);
    expect(element('view-1-actor').name).toBe('Customer');

    // with the labels of the connexions
    modeling.updateLabel(element('view-3-influence'), 'helps');
    modeling.updateRelationshipAttribute(element('view-3-influence'), 'modifier', '++');
    both('influence').forEach(({ name, typeOption, labels }) => {
      expect([ name, typeOption, labels.length ]).toEqual([ 'helps', '++', 2 ]);
      expect(labels.every(label => label.parent)).toBe(true);
    });

    modeling.replaceRelationshipType(element('view-3-influence'), 'Association');
    both('influence').forEach(({ type, typeOption, labels }) => {
      expect([ type, typeOption, labels.length ]).toEqual([ 'Association', undefined, 1 ]);
    });

    modeling.replaceJunctionType(element('view-3-or'), 'AndJunction');
    expect(both('or').map(({ type }) => type)).toEqual([ 'AndJunction', 'AndJunction' ]);

    const after = await save(diagram);
    const final = state();

    [ 1, 2, 3, 4, 5 ].forEach(() => get('commandStack').undo());
    expect(get('commandStack').canUndo()).toBe(false);
    expect(state()).toEqual(initial);
    expect(await save(diagram)).toBe(before);

    [ 1, 2, 3, 4, 5 ].forEach(() => get('commandStack').redo());
    expect(state()).toEqual(final);
    expect(await save(diagram)).toBe(after);
  });

  it('forgets them with another model', async () => {
    const { diagram, get, current, names } = await open();
    await diagram.showView('view-2');

    await diagram.importXML(simpleModel);
    await rendered();
    expect(current()).toBe('view-1');
    expect(get('canvas').getRootElements()).toHaveLength(1);
    expect(names()).toEqual([ 'Main View' ]);
  });
});

describe('view tabs', () => {

  it('has a tab for each open view, that shows it', async () => {
    const { diagram, names, tab, selected, current, close } = await open();
    expect(names()).toEqual([ 'Main View' ]);
    expect(close('view-1')).toBeNull();

    await diagram.showView('view-2');
    await rendered();
    expect(names()).toEqual([ 'Main View', 'Application View' ]);
    expect(selected()).toEqual([ 'view-2' ]);

    await userEvent.click(tab('view-1'));
    await rendered();
    expect(current()).toBe('view-1');
    expect(selected()).toEqual([ 'view-1' ]);
    expect(names()).toHaveLength(2);

    await userEvent.keyboard('{ArrowRight}');
    await rendered();
    expect(current()).toBe('view-2');
    expect(document.activeElement).toBe(tab('view-2'));
  });

  it('closes a tab; undo opens it again', async () => {
    const { diagram, get, element, names, close, current, tab } = await open();
    await diagram.showView('view-2');
    get('modeling').moveElements([ element('view-2-app') ], { x: 0, y: 10 });
    await rendered();

    await userEvent.click(close('view-2'));
    await rendered();
    expect(names()).toEqual([ 'Main View' ]);
    expect(current()).toBe('view-1');

    get('commandStack').undo();
    await rendered();
    expect(names()).toEqual([ 'Main View', 'Application View' ]);
    expect(current()).toBe('view-2');

    // another tab than the current one
    await userEvent.click(close('view-1'));
    await rendered();
    expect(names()).toEqual([ 'Application View' ]);
    expect(current()).toBe('view-2');
    expect(tab('view-2').getAttribute('aria-selected')).toBe('true');
  });

  it('shows the new name of a view', async () => {
    const { diagram, get, names } = await open();
    await diagram.showView('view-2');
    get('modeling').updateConcept(getViews(diagram.getModel())[0], { name: 'Overview' });
    await rendered();
    expect(names()).toEqual([ 'Overview', 'Application View' ]);
  });

  it('works in a viewer', async () => {
    const { diagram, names, tab, current } = await open(simpleModel, NavigatedViewer);
    await diagram.showView('view-2');
    await rendered();
    expect(names()).toHaveLength(2);
    await userEvent.click(tab('view-1'));
    expect(current()).toBe('view-1');
    diagram.destroy();
  });
});
