import { describe, it, expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import Modeler from '../../lib/Modeler';
import NavigatedViewer from '../../lib/NavigatedViewer';
import ModelPanelModule from '../../lib/features/model-panel';
import { createLayerTree, createTree, filterTree } from '../../lib/features/model-panel/ModelTree';
import { getConceptProperties, getElements, getPropertyNames, getRelationships } from '../../lib/util/ModelUtil';
import { getNameLabel } from '../../lib/util/LabelUtil';
import { getPropertyFormat, getPropertyType } from '../../lib/metamodel/PropertyTypes';
import { getShownConcepts, isElementShown, isRelationshipShown } from '../../lib/util/UsageUtil';

import '../../assets/properties-panel.css';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';
import organizationModel from '../fixtures/opengroup/Basic_Model_Organization.xml?raw';
import testModel from '../fixtures/opengroup/Test_Model.xml?raw';

// an element and a relationship that no view shows
const unusedModel = simpleModel
  .replace('</elements>', '<element xsi:type="Goal" identifier="goal"><name>Grow</name></element></elements>')
  .replace('</relationships>',
    '<relationship xsi:type="Influence" identifier="influence" source="goal" target="goal" /></relationships>');

async function open(xml, Diagram = Modeler) {
  const model = createContainer(),
        details = createContainer();

  const diagram = new Diagram({
    container: createContainer(),
    additionalModules: [ ModelPanelModule ],
    debounceInput: false,
    modelPanel: { parent: model },
    propertiesPanel: { parent: details }
  });

  await diagram.importXML(xml);

  const panels = {
    diagram,
    model,
    details,
    get: (name) => diagram.get(name),
    element: (id) => diagram.get('elementRegistry').get(id),
    row: (id) => model.querySelector(`[data-object-id="${ id }"]`),
    field: (id) => document.getElementById('bio-properties-panel-' + id),
    groups: () => [ ...details.querySelectorAll('[data-group-id]') ].map(group => group.dataset.groupId.slice(6)),
    async select(id) {
      diagram.get('selection').select(panels.element(id));
      await rendered();
    },
    async click(node) {
      node.click();
      await rendered();
    },
    async type(id, value) {
      const field = panels.field(id);
      field.focus();
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
      field.blur();
      await rendered();
    }
  };

  await rendered();

  return panels;
}

// a choice in a drop-down list, with the mouse
async function choose(field, value) {
  await userEvent.click(field);
  await rendered();
  await userEvent.click(document.querySelector(`.ajs-suggest-list [data-value="${ value }"]`));
  await rendered();
}

function rendered() {
  return new Promise(resolve => setTimeout(resolve, 60));
}

function outline(nodes) {
  return nodes.map(node => node.children ? { [node.label]: outline(node.children) } : node.label);
}

async function withProperty() {
  const { diagram, element, model, details } = await open(simpleModel);

  diagram.get('modeling').updateConceptProperties(
    element('view-1-actor').businessObject.elementRef, [ { name: 'Owner', value: 'Ann' } ]);

  // the fields of another model have the same ids
  model.remove();
  details.remove();

  return save(diagram);
}

async function save(diagram) {
  const { xml } = await diagram.saveXML({ format: true });
  expect(await validate(xml)).toEqual([]);
  return xml;
}

describe('model tree', () => {

  async function tree(xml) {
    const { diagram } = await open(xml);
    return createTree(diagram.getModel());
  }

  async function layerTree(xml) {
    const { diagram } = await open(xml);
    return createLayerTree(diagram.getModel());
  }

  it('has no folder of its own: the objects in no folder are at the root', async () => {
    const xml = simpleModel.replace('<views>',
      '<organizations><item><label>Mine</label><item identifierRef="actor"/></item></organizations><views>');
    const others = [
      'Application Component', 'Application View', 'Assignment [Business Actor -> Business Role]', 'Business Role',
      'Main View', 'Node', 'Serving [Application Component -> System Software]', 'System Software'
    ];

    expect(outline(await tree(simpleModel)).sort()).toEqual([ ...others, 'Business Actor' ].sort());
    expect(outline(await tree(xml))).toEqual([ { Mine: [ 'Business Actor' ] }, ...others ]);
  });

  it('files the objects by layer', async () => {
    expect(outline(await layerTree(unusedModel))).toEqual([
      { 'Strategy': [] },
      { 'Business': [ 'Business Actor', 'Business Role' ] },
      { 'Application': [ 'Application Component' ] },
      { 'Technology & Physical': [ 'Node', 'System Software' ] },
      { 'Motivation': [ 'Grow' ] },
      { 'Implementation & Migration': [] },
      { 'Other': [] },
      { 'Relations': [
        'Assignment [Business Actor -> Business Role]',
        'Influence [Grow -> Grow]',
        'Serving [Application Component -> System Software]'
      ] },
      { 'Views': [ 'Application View', 'Main View' ] }
    ]);
  });

  it('shows the folders of the model', async () => {
    const folders = outline(await tree(organizationModel)).filter(node => typeof node === 'object').map(folder => Object.keys(folder)[0]);

    expect(folders.slice(0, 2)).toEqual([ 'Business Layer', 'Relations' ]);
    expect(folders).not.toContain('Strategy');
  });

  it('shows each object once', async () => {
    const { diagram } = await open(testModel);
    const model = diagram.getModel();
    const objects = [];

    (function visit(nodes) {
      nodes.forEach(node => node.children ? visit(node.children) : objects.push(node.object));
    })(createTree(model));

    expect(new Set(objects).size).toBe(objects.length);
    expect(objects).toHaveLength(
      getElements(model).length + getRelationships(model).length + model.views.diagrams.view.length
    );
  });

  it('filters by name and by type, without accents nor case', async () => {
    const nodes = await layerTree(unusedModel.replace('Business Role', 'Rôle'));

    expect(outline(filterTree(nodes, 'ROLE'))).toEqual([
      { 'Business': [ 'Rôle' ] },
      { 'Relations': [ 'Assignment [Business Actor -> Rôle]' ] }
    ]);
    expect(outline(filterTree(nodes, 'goal'))).toEqual([ { 'Motivation': [ 'Grow' ] } ]);
    expect(filterTree(nodes, 'nothing')).toEqual([]);
  });

  it.each([ [ 'simple', unusedModel ], [ 'Open Group', testModel ] ])(
    'finds the same shown concepts as one by one (%s)', async (name, xml) => {
      const { diagram } = await open(xml);
      const model = diagram.getModel();
      const shown = getShownConcepts(model);

      getElements(model).forEach(e => expect(shown.has(e)).toBe(isElementShown(model, e)));
      getRelationships(model).forEach(r => expect(shown.has(r)).toBe(isRelationshipShown(model, r)));
    });
});

describe('Model panel', () => {

  it('changes the name and the documentation of the model', async () => {
    const panels = await open(simpleModel);
    const before = await save(panels.diagram);

    const title = () => panels.model.querySelector('.ajs-panel-name');
    const rename = async (keys) => {
      await userEvent.dblClick(title());
      await userEvent.keyboard(keys);
      await rendered();
      expect(panels.model.querySelector('.ajs-name-input')).toBeNull();
    };

    // not an empty name, nor a cancelled one
    expect(title().textContent).toBe('Test model');
    await rename('Other{Escape}');
    await rename('{Backspace}{Enter}');
    expect(await save(panels.diagram)).toBe(before);

    // with the pencil
    await userEvent.click(panels.model.querySelector('.ajs-panel-title .ajs-edit-button'));
    await userEvent.keyboard('Pencil{Escape}');
    await rendered();
    expect(title().textContent).toBe('Test model');

    await rename('Renamed{Enter}');
    expect(title().textContent).toBe('Renamed');
    expect(document.activeElement).toBe(title());
    await panels.type('model-documentation', 'About');

    const xml = await save(panels.diagram);
    expect(xml).toContain('<name>Renamed</name>');
    expect(xml).toContain('<documentation>About</documentation>');

    panels.get('commandStack').undo();
    panels.get('commandStack').undo();
    await rendered();

    expect(title().textContent).toBe('Test model');
    expect(await save(panels.diagram)).toBe(before);
  });

  it('selects in the view the object clicked in the tree, and the other way round', async () => {
    const panels = await open(simpleModel);

    await panels.click(panels.row('actor'));
    expect(panels.get('selection').get()).toEqual([ panels.element('view-1-actor') ]);

    await panels.select('view-1-role');
    expect(panels.row('role').getAttribute('aria-selected')).toBe('true');
    expect(panels.row('actor').getAttribute('aria-selected')).toBe('false');
  });

  it('marks the objects that no view shows', async () => {
    const panels = await open(unusedModel);

    expect(panels.row('goal').className).toContain('ajs-tree-unused');
    expect(panels.row('actor').className).not.toContain('ajs-tree-unused');
  });

  it.each([ 'layer', 'folder' ])('renames an object with a double-click (by %s)', async (grouping) => {
    const panels = await open(simpleModel);
    const input = () => panels.model.querySelector('.ajs-name-input');
    const label = (id) => panels.row(id).querySelector('.ajs-tree-label').textContent;
    await panels.click(panels.model.querySelector(`[data-grouping=${ grouping }]`));
    const before = await save(panels.diagram);

    async function rename(id, oldName, keys) {
      await userEvent.dblClick(panels.row(id));
      await rendered();
      expect(document.activeElement).toBe(input());
      expect(input().value).toBe(oldName);
      await userEvent.keyboard(keys);
      await rendered();
      expect(input()).toBeNull();
      expect(document.activeElement).toBe(panels.row(id));
    }

    await rename('actor', 'Business Actor', 'Customer{Enter}');
    expect(label('actor')).toBe('Customer');
    expect(panels.element('view-1-actor').name).toBe('Customer');

    // a view, without opening it
    await rename('view-2', 'Application View', 'Applications{Enter}');
    expect(label('view-2')).toBe('Applications');
    expect(panels.get('canvas').getRootElement().businessObject.id).toBe('view-1');

    // only the name of a relationship, not its ends
    await rename('serving', '', 'Uses{Enter}');
    expect(label('serving')).toBe('Uses [Application Component -> System Software]');
    await save(panels.diagram);
    await rename('serving', 'Uses', '{Backspace}{Enter}');
    expect(label('serving')).toBe('Serving [Application Component -> System Software]');

    const xml = await save(panels.diagram);
    await rename('role', 'Business Role', '{Backspace}{Enter}');
    await rename('role', 'Business Role', 'Other{Escape}');
    expect(await save(panels.diagram)).toBe(xml);

    [ 1, 2, 3, 4 ].forEach(() => panels.get('commandStack').undo());
    expect(await save(panels.diagram)).toBe(before);
  });

  it.each([ [ 'with views', true ], [ 'without views', false ] ])('creates a view (model %s)', async (name, hasViews) => {
    const panels = await open(simpleModel);
    const model = panels.diagram.getModel();
    const add = () => panels.model.querySelector('.ajs-tree-add');
    const input = () => panels.model.querySelector('.ajs-name-input');

    if (!hasViews) {
      delete model.views;
    }

    const views = () => hasViews || model.views ? createLayerTree(model).at(-1).children.map(node => node.label) : [];
    const existing = views();

    // only on the folder of the views
    expect(panels.model.querySelectorAll('.ajs-tree-add')).toHaveLength(1);
    expect(add().closest('.ajs-tree-row').textContent).toBe('Views');

    await userEvent.click(add());
    await userEvent.keyboard('Other{Escape}');
    await userEvent.click(add());
    await userEvent.keyboard('{Enter}');
    await rendered();
    expect(input()).toBeNull();
    expect(views()).toEqual(existing);

    // the user types at once
    await userEvent.click(add());
    await userEvent.keyboard('Zones{Enter}');
    await rendered();
    expect(views()).toEqual([ ...existing, 'Zones' ]);
    expect(input()).toBeNull();

    const view = model.views.diagrams.view.at(-1);
    expect(panels.row(view.id).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(panels.row(view.id));
    expect(panels.field('name').value).toBe('Zones');
    await save(panels.diagram);

    // open, and closed by undo
    expect(panels.get('canvas').getRootElement().businessObject).toBe(view);
    panels.get('commandStack').undo();
    await rendered();
    expect(views()).toEqual(existing);
    expect(panels.row(view.id)).toBeNull();
    expect(panels.get('canvas').getRootElement().businessObject.id).toBe('view-1');

    panels.get('commandStack').redo();
    await rendered();
    await panels.click(panels.row(view.id).querySelector('.ajs-tree-open'));
    expect(panels.get('canvas').getRootElement().businessObject).toBe(view);
    expect((await open(await save(panels.diagram))).row(view.id)).not.toBeNull();
  });

  it('does not rename an object in a viewer', async () => {
    const panels = await open(simpleModel, NavigatedViewer);

    await userEvent.dblClick(panels.row('actor'));
    await rendered();
    expect(panels.model.querySelector('.ajs-name-input')).toBeNull();

    expect(panels.model.querySelector('.ajs-tree-add')).toBeNull();

    // there, it opens a view
    await userEvent.dblClick(panels.row('view-2'));
    await rendered();
    expect(panels.get('canvas').getRootElement().businessObject.id).toBe('view-2');
  });

  it('opens a view with its button', async () => {
    const panels = await open(simpleModel);

    expect(panels.row('view-1').querySelector('.ajs-tree-open')).toBeNull();
    await panels.click(panels.row('view-2').querySelector('.ajs-tree-open'));

    expect(panels.get('canvas').getRootElement().businessObject.id).toBe('view-2');
    expect(panels.field('name').value).toBe('Application View');
  });

  it('filters, then shows the whole tree again', async () => {
    const panels = await open(simpleModel);
    const filter = panels.model.querySelector('input[type=search]');
    const count = () => panels.model.querySelectorAll('[role=treeitem]').length;
    const before = count();

    for (const [ text, expected ] of [ [ 'zzz', 0 ], [ 'system', 4 ], [ '', before ] ]) {
      filter.value = text;
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      await rendered();
      expect(count()).toBe(expected);
    }
  });

  it('closes the folders of a large model, and opens the ones of the selected object', async () => {
    const panels = await open(simpleModel);
    const elements = Array.from({ length: 200 }, (_, i) =>
      `<element xsi:type="Goal" identifier="goal-${ i }"><name>Goal ${ i }</name></element>`);

    // the same model identifier as the model already open
    await panels.diagram.importXML(simpleModel.replace('</elements>', elements.join('') + '</elements>'));
    await rendered();
    expect(panels.row('goal-1')).toBeNull();
    expect(panels.row('actor')).toBeNull();

    await panels.select('view-1-actor');
    expect(panels.row('actor')).not.toBeNull();
  });

  it('changes the properties of the model', async () => {
    const panels = await open(simpleModel);
    const group = panels.model.querySelector('[data-group-id="group-modelProperties"]');

    await panels.click(group.querySelector('.bio-properties-panel-add-entry'));
    await userEvent.keyboard('Owner{Enter}');
    await rendered();
    await panels.click(document.querySelector('.ajs-properties-manager [type="submit"]'));
    await userEvent.keyboard('Sales{Enter}');
    await rendered();
    expect(getConceptProperties(panels.diagram.getModel())).toEqual([ { name: 'Owner', value: 'Sales' } ]);
    await save(panels.diagram);

    panels.get('commandStack').undo();
    panels.get('commandStack').undo();
    expect(getConceptProperties(panels.diagram.getModel())).toEqual([]);
  });

  it('shows the objects by layer', async () => {
    const panels = await open(organizationModel.replace('Business Layer', 'Sales'));
    const before = await save(panels.diagram);
    const tab = (value) => panels.model.querySelector(`[role=tab][data-grouping=${ value }]`);
    const current = () => panels.model.querySelector('[role=tab][aria-selected=true]').dataset.grouping;
    const folders = () => [ ...panels.model.querySelectorAll('[aria-level="1"] .ajs-tree-label') ].map(node => node.textContent);

    expect(current()).toBe('layer');
    expect(panels.model.querySelector('.ajs-tabs-add')).toBeNull();
    await userEvent.click(tab('folder'));
    await rendered();
    expect(folders()).toContain('Sales');

    await panels.click(panels.row('ba1'));
    await userEvent.click(tab('layer'));
    await rendered();
    expect(folders()).toEqual([
      'Strategy', 'Business', 'Application', 'Technology & Physical', 'Motivation', 'Implementation & Migration',
      'Other', 'Relations', 'Views'
    ]);
    expect(panels.row('ba1').getAttribute('aria-selected')).toBe('true');

    // each object once
    const { length } = panels.model.querySelectorAll('[data-object-id]');
    const model = panels.diagram.getModel();
    expect(createLayerTree(model).flatMap(node => node.children)).toHaveLength(length);
    expect(length).toBe(getElements(model).length + getRelationships(model).length + (model.views ? model.views.diagrams.view.length : 0));

    // these folders do not change
    const business = [ ...panels.model.querySelectorAll('[aria-expanded]') ].find(node => node.textContent === 'Business');
    expect(panels.model.querySelector('.ajs-tree-remove')).toBeNull();
    business.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await rendered();
    expect(panels.model.querySelector('.ajs-name-input')).toBeNull();
    expect(await save(panels.diagram)).toBe(before);

    // another model keeps the choice
    await panels.diagram.importXML(simpleModel);
    await rendered();
    expect(current()).toBe('layer');
    tab('layer').focus();
    await userEvent.keyboard('{ArrowRight}');
    await rendered();
    expect(current()).toBe('folder');
    expect(document.activeElement).toBe(tab('folder'));
    expect(panels.model.querySelector('.ajs-tabs-add')).not.toBeNull();
  });

  describe('folders', () => {
    const labels = (panels) => outline(createTree(panels.diagram.getModel()));
    const row = (panels, name) => [ ...panels.model.querySelectorAll('[aria-expanded]') ]
      .find(node => node.querySelector('.ajs-tree-label')?.textContent === name);
    const bin = (panels, name) => row(panels, name).querySelector('.ajs-tree-remove');

    async function openFolders(xml, Diagram) {
      const panels = await open(xml, Diagram);
      await panels.click(panels.model.querySelector('[data-grouping=folder]'));
      return panels;
    }

    async function rename(panels, name, newName, key = 'Enter') {
      row(panels, name).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await rendered();

      const input = panels.model.querySelector('.ajs-name-input');
      expect(document.activeElement).toBe(input);
      expect(input.value).toBe(name);
      input.value = newName;
      input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await rendered();
      expect(panels.model.querySelector('.ajs-name-input')).toBeNull();
    }

    const nested = organizationModel.replace('<item identifierRef="ba1"/>',
      '<item><label>Sales</label><item identifierRef="ba1"/></item>');

    it('renames a folder', async () => {
      const panels = await openFolders(nested);
      const before = await save(panels.diagram);

      await rename(panels, 'Sales', 'Marketing');
      expect(await save(panels.diagram)).toBe(before.replace('Sales', 'Marketing'));

      await rename(panels, 'Marketing', 'Other', 'Escape');
      await rename(panels, 'Marketing', ' ');
      expect(row(panels, 'Marketing')).toBeDefined();

      panels.get('commandStack').undo();
      expect(await save(panels.diagram)).toBe(before);
    });

    it('creates folders', async () => {
      const panels = await openFolders(simpleModel);
      const before = await save(panels.diagram);
      const add = () => panels.model.querySelector('.ajs-tabs-add');
      const input = () => panels.model.querySelector('.ajs-name-input');
      const folders = () => labels(panels).filter(node => typeof node === 'object');

      expect(folders()).toEqual([]);

      // the user types at once
      await userEvent.click(add());
      await userEvent.keyboard('Sales{Enter}');
      await rendered();
      expect(folders()).toEqual([ { Sales: [] } ]);
      expect(input()).toBeNull();
      expect(document.activeElement).toBe(row(panels, 'Sales'));

      await userEvent.click(add());
      await userEvent.keyboard('Views{Enter}');
      await rendered();

      // in another one: with its button, then with the keyboard
      await userEvent.click(row(panels, 'Sales').querySelector('.ajs-tree-add'));
      await userEvent.keyboard('Europe{Enter}');
      await rendered();
      expect(document.activeElement).toBe(row(panels, 'Europe'));
      await userEvent.keyboard('+');
      await rendered();
      await userEvent.keyboard('France{Enter}');
      await rendered();

      const expected = [ { Sales: [ { Europe: [ { France: [] } ] } ] }, { Views: [] } ];
      expect(folders()).toEqual(expected);
      expect(row(panels, 'France').getAttribute('aria-level')).toBe('3');

      const xml = await save(panels.diagram);

      // not without a name
      await userEvent.click(add());
      await rendered();
      expect(input()).not.toBeNull();
      await userEvent.keyboard('{Enter}');
      await rendered();
      await userEvent.click(add());
      await userEvent.keyboard('Other{Escape}');
      await rendered();
      expect(input()).toBeNull();
      expect(await save(panels.diagram)).toBe(xml);

      [ 1, 2, 3, 4 ].forEach(() => panels.get('commandStack').undo());
      expect(await save(panels.diagram)).toBe(before);
      [ 1, 2, 3, 4 ].forEach(() => panels.get('commandStack').redo());
      expect(await save(panels.diagram)).toBe(xml);

      const reopened = await open(xml);
      expect(labels(reopened).slice(0, 2)).toEqual(expected);
    });

    it('creates the first folder of an empty model, and one in a filtered tree', async () => {
      const panels = await openFolders(simpleModel);
      await panels.diagram.createNewModel();
      await rendered();
      expect(panels.model.querySelector('.ajs-model-empty')).toBeNull();

      const filter = panels.model.querySelector('input[type=search]');
      filter.value = 'zzz';
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      await rendered();
      expect(panels.model.querySelector('.ajs-model-empty')).not.toBeNull();

      await userEvent.click(panels.model.querySelector('.ajs-tabs-add'));
      await userEvent.keyboard('Sales{Enter}');
      await rendered();
      expect(filter.value).toBe('');
      expect(row(panels, 'Sales')).toBeDefined();
    });

    it('removes a folder, and not its objects', async () => {
      const panels = await openFolders(nested);
      const before = await save(panels.diagram);
      const count = (await save(panels.diagram)).match(/<element /g).length;

      await panels.click(bin(panels, 'Sales'));
      expect(row(panels, 'Sales')).toBeUndefined();
      expect(row(panels, 'Business Layer').getAttribute('aria-expanded')).toBe('true');
      expect(labels(panels)[0]['Business Layer']).toHaveLength(2);

      // no folder above it: at the root
      await panels.click(bin(panels, 'Business Layer'));
      expect(row(panels, 'Business Layer')).toBeUndefined();
      expect(labels(panels).filter(node => typeof node === 'string').length).toBeGreaterThanOrEqual(2);
      expect((await save(panels.diagram)).match(/<element /g)).toHaveLength(count);

      panels.get('commandStack').undo();
      panels.get('commandStack').undo();
      expect(await save(panels.diagram)).toBe(before);
    });

    it('removes the last folder of the model', async () => {
      const panels = await openFolders(simpleModel.replace('<views>',
        '<organizations><item><label>Mine</label><item identifierRef="actor"/></item></organizations><views>'));

      await panels.click(bin(panels, 'Mine'));
      expect(await save(panels.diagram)).not.toContain('organizations');
    });

    it('renames the whole folder when the tree is filtered', async () => {
      const panels = await openFolders(nested);
      const before = await save(panels.diagram);
      const filter = panels.model.querySelector('input[type=search]');
      filter.value = panels.diagram.getModel().elements.element.find(({ id }) => id === 'ba1').name;
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      await rendered();

      await rename(panels, 'Sales', 'Marketing');
      expect(await save(panels.diagram)).toBe(before.replace('Sales', 'Marketing'));
    });

    it('are read-only in a viewer', async () => {
      const panels = await openFolders(nested, NavigatedViewer);

      expect(row(panels, 'Sales')).toBeDefined();
      expect(panels.model.querySelector('.ajs-tree-actions, .ajs-tabs-add')).toBeNull();
      row(panels, 'Sales').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      row(panels, 'Sales').dispatchEvent(new KeyboardEvent('keydown', { key: '+', bubbles: true }));
      await rendered();
      expect(panels.model.querySelector('.ajs-name-input')).toBeNull();
    });
  });

  it('closes its sections, and keeps them closed with another model', async () => {
    const panels = await open(simpleModel);
    const section = (id) => panels.model.querySelector(`[data-group-id="group-${ id }"]`);
    const isOpen = (id) => !!section(id).querySelector('.bio-properties-panel-group-entries.open');

    expect(section('general')).toBeNull();
    expect([ 'documentation', 'explorer' ].map(isOpen)).toEqual([ true, true ]);
    expect(section('documentation').contains(panels.field('model-documentation'))).toBe(true);
    expect(section('explorer').contains(panels.row('actor'))).toBe(true);

    await panels.click(section('documentation').querySelector('.bio-properties-panel-group-header'));
    await panels.click(section('explorer').querySelector('.bio-properties-panel-group-header'));
    expect([ 'documentation', 'explorer' ].map(isOpen)).toEqual([ false, false ]);

    await panels.diagram.importXML(testModel);
    await rendered();
    expect([ 'documentation', 'explorer' ].map(isOpen)).toEqual([ false, false ]);

    await panels.click(section('explorer').querySelector('.bio-properties-panel-group-header'));
    expect(isOpen('explorer')).toBe(true);
  });

  it('changes its width, and keeps it when closed', async () => {
    const panels = await open(simpleModel);
    const modelPanel = panels.get('modelPanel');
    const container = panels.model.querySelector('.ajs-panel');
    const handle = () => panels.model.querySelector('[role=separator]');
    const press = (key) => handle().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

    expect(container.offsetWidth).toBe(300);

    press('ArrowLeft');
    press('ArrowLeft');
    expect(container.offsetWidth).toBe(340);
    press('ArrowRight');
    expect(container.offsetWidth).toBe(320);
    await rendered();
    expect(handle().getAttribute('aria-valuenow')).toBe('320');

    modelPanel.toggle(false);
    await rendered();
    expect(container.offsetWidth).toBe(32);

    modelPanel.toggle(true);
    await rendered();
    expect(container.offsetWidth).toBe(320);

    modelPanel.setWidth(10);
    expect(container.offsetWidth).toBe(200);

    // the canvas keeps a place
    modelPanel.setWidth(100000);
    expect(modelPanel.getWidth()).toBeLessThan(2000);
  });

  it('closes and opens', async () => {
    const panels = await open(simpleModel);

    await panels.click(panels.model.querySelector('.ajs-panel-close'));
    expect(panels.field('model-documentation')).toBeNull();
    expect(panels.model.querySelector('.ajs-panel-open').textContent).toBe('Test model');

    await panels.click(panels.model.querySelector('.ajs-panel-open'));
    expect(panels.field('model-documentation')).not.toBeNull();
  });
});

describe('Details panel', () => {

  it('has the selected object in its title', async () => {
    const panels = await open(simpleModel);
    const title = () => panels.details.querySelector('.ajs-panel-title');
    const lines = () => [ ...title().querySelectorAll('.ajs-object-title > div > div') ].map(line => line.textContent);

    expect(lines()).toEqual([ 'Main View', 'View' ]);
    expect(title().querySelector('.ajs-panel-close')).not.toBeNull();
    expect(panels.details.querySelector('.bio-properties-panel-header')).toBeNull();

    await panels.select('view-1-actor');
    await panels.type('name', 'Customer');
    expect(lines()).toEqual([ 'Customer', 'Business Actor' ]);

    // without a name, only the type
    await panels.select('view-1-serving');
    expect(lines()).toEqual([ 'Serving' ]);

    panels.get('selection').select([ panels.element('view-1-actor'), panels.element('view-1-role') ]);
    await rendered();
    expect(title().textContent).toBe('Details');
  });

  it('shows the groups of each kind of selection', async () => {
    const panels = await open(simpleModel);

    expect(panels.groups()).toEqual([ 'general', 'documentation', 'properties' ]);

    await panels.select('view-1-actor');
    expect(panels.groups()).toEqual([ 'general', 'documentation', 'figure', 'appearance', 'properties', 'analysis' ]);
    expect(panels.field('fillColor')).not.toBeNull();

    await panels.select('view-1-serving');
    expect(panels.field('fillColor')).toBeNull();
    expect(panels.field('lineColor')).not.toBeNull();
    expect(panels.field('showLabel')).toBeNull();
  });

  it('has an eye that hides the text of a relationship, at the end of its line', async () => {
    const panels = await open(simpleModel);
    const eyes = () => [ ...panels.details.querySelectorAll('.ajs-eye-entry .ajs-eye') ];
    const eye = () => eyes()[0];
    const line = (id) => panels.field(id).closest('.ajs-eye-entry');

    await panels.select('view-1-actor');
    expect(eyes()).toHaveLength(0);

    // without a text, then with a name
    await panels.select('view-1-serving');
    expect(line('name').contains(eye())).toBe(true);
    expect(eye().disabled).toBe(true);
    await panels.type('name', 'uses');
    expect(eye().disabled).toBe(false);
    expect(eye().title).toBe('Hide the text on the view');

    const serving = panels.element('view-1-serving');

    await panels.click(eye());
    expect(serving.businessObject.showLabel).toBe(false);
    expect(getNameLabel(serving).hidden).toBe(true);
    expect(eye().title).toBe('Show the text on the view');
    await panels.click(eye());
    expect(getNameLabel(serving).hidden).toBe(false);

    // a label takes the place of the name, and the eye; the field keeps the focus
    await userEvent.click(panels.field('label'));
    await userEvent.keyboard('calls');
    await rendered();
    expect(panels.field('label').value).toBe('calls');
    expect(document.activeElement).toBe(panels.field('label'));
    expect(eyes()).toHaveLength(1);
    expect(line('label').contains(eye())).toBe(true);

    await userEvent.clear(panels.field('label'));
    await rendered();
    expect(document.activeElement).toBe(panels.field('label'));
    expect(line('name').contains(eye())).toBe(true);

    // the lines have the same size, with an eye or not
    const { left, height } = line('name').getBoundingClientRect();
    expect(line('label').getBoundingClientRect()).toMatchObject({ left, height });

    const viewer = await open(simpleModel, NavigatedViewer);

    await viewer.select('view-1-serving');
    expect(viewer.details.querySelector('.ajs-eye')).toBeNull();
  });

  it('changes the name, the label and the documentation of an element', async () => {
    const panels = await open(simpleModel);
    const before = await save(panels.diagram);

    await panels.select('view-1-actor');
    await panels.type('name', 'Customer');
    await panels.type('label', 'Shown');
    await panels.type('documentation', 'Who buys');

    const node = panels.element('view-1-actor');
    expect(node.businessObject.elementRef.name).toBe('Customer');
    expect(node.businessObject.label).toBe('Shown');
    expect(node.businessObject.elementRef.documentation).toBe('Who buys');
    expect(panels.row('actor').textContent).toBe('Customer');
    await save(panels.diagram);

    [ 1, 2, 3 ].forEach(() => panels.get('commandStack').undo());
    expect(await save(panels.diagram)).toBe(before);
  });

  it('renames all the nodes of an element in the view', async () => {
    const panels = await open(simpleModel.replace(/elementRef="role"/, 'elementRef="actor"'));

    await panels.select('view-1-actor');
    await panels.type('name', 'Customer');

    expect(panels.element('view-1-role').name).toBe('Customer');

    panels.get('commandStack').undo();
    expect(panels.element('view-1-role').name).toBe('Business Actor');
  });

  it('keeps an empty name in a valid file', async () => {
    const panels = await open(simpleModel);

    await panels.select('view-1-actor');
    await panels.type('name', '');

    expect(panels.element('view-1-actor').businessObject.elementRef.name).toBe('');
    await save(panels.diagram);
  });

  it('changes an element and a relationship that no view shows', async () => {
    const panels = await open(unusedModel);

    await panels.click(panels.row('goal'));
    expect(panels.groups()).toEqual([ 'general', 'documentation', 'properties', 'analysis' ]);
    expect(panels.field('label')).toBeNull();
    await panels.type('name', 'Grow faster');

    await panels.click(panels.row('influence'));
    await panels.type('strength', '++');

    const xml = await save(panels.diagram);
    expect(xml).toContain('<name>Grow faster</name>');
    expect(xml).toContain('modifier="++"');
  });

  it('saves a text being typed in the element it was typed for', async () => {
    const panels = await open(simpleModel);
    await panels.select('view-1-actor');

    // typed, neither the blur nor the delay has come
    const debounced = panels.field('documentation');
    debounced.value = 'typed';
    debounced.dispatchEvent(new Event('input', { bubbles: true }));
    await panels.select('view-1-role');

    expect(panels.element('view-1-actor').businessObject.elementRef.documentation).toBe('typed');
    expect(panels.element('view-1-role').businessObject.elementRef.documentation).toBeUndefined();
  });

  it('changes the appearance', async () => {
    const panels = await open(simpleModel);
    await panels.select('view-1-actor');
    await panels.click(panels.details.querySelector('[data-group-id="group-appearance"] .bio-properties-panel-group-header'));

    await panels.type('fillColor', '#ff0000');
    await choose(panels.field('lineWidth'), '3');
    await choose(panels.field('textAlignment'), 'left');
    expect(panels.element('view-1-actor').style).toMatchObject({
      fillColor: '#ff0000', lineWidth: 3, textAlignment: 'left'
    });

    // the lists are the same for all the fields, and have the keys of a native list
    const list = () => panels.details.querySelector('.ajs-suggest-list');
    const position = panels.field('textPosition');
    const press = async (keys) => {
      await userEvent.keyboard(keys);
      await rendered();
    };

    position.focus();
    await press('{ArrowDown}');
    expect(position.getAttribute('aria-expanded')).toBe('true');
    expect(list().querySelector('.ajs-suggest-current').textContent).toBe('Middle');
    await press('{ArrowDown}{Escape}');
    expect(list()).toBeNull();
    expect(position.value).toBe('middle');
    await press('{ArrowDown}{Home}{Enter}');
    expect(position.value).toBe('top');
    expect(document.activeElement).toBe(position);
    await press('b ');
    expect(panels.element('view-1-actor').style.textPosition).toBe('bottom');
    await press('{ArrowUp}');
    position.blur();
    await rendered();
    expect(list()).toBeNull();
    expect(panels.details.querySelector('select')).toBeNull();

    // from the palette
    await panels.click(panels.details.querySelector('[data-entry-id="lineColor"] .ajs-color-sample'));
    await panels.click(panels.details.querySelector('.ajs-color-palette [title="#0070c0"]'));
    expect(panels.element('view-1-actor').style.lineColor).toBe('#0070c0');

    // not a color
    await panels.type('fillColor', 'red');
    expect(panels.element('view-1-actor').style.fillColor).toBe('#ff0000');
    expect(panels.field('fillColor').value).toBe('#ff0000');

    await panels.click(panels.field('bold'));
    expect(panels.element('view-1-actor').style.fontStyle).toBe('bold');

    await save(panels.diagram);
  });

  it('changes the figure of an element', async () => {
    const panels = await open(simpleModel);
    const button = (figure) => panels.details.querySelector(`.ajs-figures [data-figure="${ figure }"]`);
    const pressed = () => [ 'box', 'icon' ].filter(figure => button(figure).getAttribute('aria-pressed') === 'true');

    // the section is closed at first
    await panels.select('view-1-actor');
    expect(button('icon').checkVisibility()).toBe(false);
    await panels.click(panels.details.querySelector('[data-group-id="group-figure"] .bio-properties-panel-group-header'));

    expect(pressed()).toEqual([ 'box' ]);
    expect(button('box').querySelectorAll('path').length).toBeGreaterThan(1);
    expect(button('icon').querySelectorAll('path').length).toBeGreaterThan(0);

    await userEvent.click(button('icon'));
    await rendered();
    expect(pressed()).toEqual([ 'icon' ]);
    expect(await save(panels.diagram)).toContain('am:figure="icon"');

    await userEvent.click(button('box'));
    await rendered();
    expect(pressed()).toEqual([ 'box' ]);
    expect(await save(panels.diagram)).not.toContain('am:figure');

    await panels.select('view-1-serving');
    expect(panels.groups()).not.toContain('figure');
  });

  it('shows the figure of an element in a viewer, without changing it', async () => {
    const panels = await open(simpleModel.replace('elementRef="actor"', 'elementRef="actor" am:figure="icon"'), NavigatedViewer);
    await panels.select('view-1-actor');

    const icon = panels.details.querySelector('[data-figure="icon"]');
    expect(icon.getAttribute('aria-pressed')).toBe('true');
    expect(icon.disabled).toBe(true);
  });

  describe('properties', () => {
    const conceptOf = (panels, id) => panels.element(id).businessObject.elementRef;
    const section = (panels) => panels.details.querySelector('[data-group-id="group-properties"]');
    const item = (panels, name) => [ ...section(panels).querySelectorAll('.ajs-property') ]
      .find(node => node.querySelector('[title="' + name + '"]'));
    const rows = (panels, name) => [ ...item(panels, name).querySelectorAll('.ajs-property-row') ];
    const texts = (panels, name) => rows(panels, name).map(row => row.textContent.replace(/\u00a0/g, ' '));
    const values = (concept) => getConceptProperties(concept).map(({ name, value }) => name + '=' + value);
    const manager = () => document.querySelector('.ajs-properties-manager');
    const options = () => [ ...document.querySelectorAll('.ajs-suggest-list li') ].map(option => option.textContent);

    const keys = async (text) => {
      await userEvent.keyboard(text);
      await rendered();
    };
    const click = async (node) => {
      await userEvent.click(node);
      await rendered();
    };
    const add = (panels) => click(section(panels).querySelector('.bio-properties-panel-add-entry'));
    const edit = async (node) => {
      await userEvent.dblClick(node.querySelector('.ajs-editable'));
      await rendered();
    };

    async function openActor(definitions = []) {
      const panels = await open(simpleModel);

      definitions.forEach(definition => panels.get('modeling').createProperty(definition));
      await panels.select('view-1-actor');

      return panels;
    }

    it('adds a property defined in the model', async () => {
      const panels = await openActor([ 'Owner', 'Échéance', 'Cost' ].map(name => ({ name, type: 'string' })));
      const actor = conceptOf(panels, 'view-1-actor');

      await add(panels);
      expect(document.activeElement.placeholder).toBe('name');
      expect(options()).toEqual([ 'Cost', 'Échéance', 'Owner' ]);

      await keys('ECH');
      expect(options()).toEqual([ 'Échéance', 'Create "ECH"…' ]);
      await keys('{Escape}');
      expect(options()).toEqual([]);
      expect(section(panels).querySelector('.ajs-property-picker')).toBeNull();

      // with the keyboard, then its value
      await add(panels);
      await keys('o{ArrowDown}{Enter}');
      expect(values(actor)).toEqual([ 'Owner=' ]);
      expect(manager()).toBeNull();
      await keys('Sales{Enter}');
      expect(values(actor)).toEqual([ 'Owner=Sales' ]);
      expect(texts(panels, 'Owner')).toEqual([ 'Sales' ]);

      // with the mouse; the ones of the object are not proposed any more
      await add(panels);
      expect(options()).toEqual([ 'Cost', 'Échéance' ]);
      await click(document.querySelector('.ajs-suggest-list li'));
      expect(values(actor)).toEqual([ 'Owner=Sales', 'Cost=' ]);

      // the name is not a field, and the field of the choice closes without choice
      expect(item(panels, 'Owner').querySelector('input')).toBeNull();
      await add(panels);
      document.activeElement.blur();
      await rendered();
      expect(section(panels).querySelector('.ajs-property-picker')).toBeNull();

      // the arrow hides the values
      await panels.click(item(panels, 'Owner').querySelector('.bio-properties-panel-collapsible-entry-arrow'));
      expect(rows(panels, 'Owner')[0].offsetParent).toBeNull();

      await panels.click(item(panels, 'Owner').querySelector('.bio-properties-panel-collapsible-entry-header .bio-properties-panel-remove-entry'));
      expect(values(actor)).toEqual([ 'Cost=' ]);
      await save(panels.diagram);
    });

    it('creates the property that does not exist', async () => {
      const panels = await openActor();
      const actor = conceptOf(panels, 'view-1-actor');

      // the manager can always be opened
      expect(section(panels).querySelector('.ajs-properties-manager-open')).not.toBeNull();

      await add(panels);
      expect(document.querySelector('.ajs-suggest-list').textContent).toBe('Type a name to create a property.');
      await keys('Budget{Enter}');
      expect(getPropertyNames(panels.diagram.getModel())).toEqual([]);

      const [ name, type ] = manager().querySelectorAll('form input, form .ajs-select');
      expect(name.value).toBe('Budget');
      expect(document.activeElement).toBe(type);
      await choose(type, 'currency');
      await click(manager().querySelector('[type="submit"]'));

      // back to the object, to give the value
      expect(manager()).toBeNull();
      expect(values(actor)).toEqual([ 'Budget=' ]);
      await keys('1200,5{Enter}');
      expect(values(actor)).toEqual([ 'Budget=1200.5 EUR' ]);
      expect(texts(panels, 'Budget')).toEqual([ '1 200,50 €' ]);
      await save(panels.diagram);

      // a single undo for the definition and its use
      panels.get('commandStack').undo();
      panels.get('commandStack').undo();
      expect(values(actor)).toEqual([]);
      expect(panels.diagram.getModel().propertyDefinitions).toBeUndefined();
      panels.get('commandStack').redo();
      expect(values(actor)).toEqual([ 'Budget=' ]);
      await save(panels.diagram);

      // given up: nothing is added
      await add(panels);
      await keys('Other{Enter}{Escape}');
      expect(manager()).toBeNull();
      expect(getPropertyNames(panels.diagram.getModel())).toEqual([ 'Budget' ]);
    });

    it('gives several values to a property', async () => {
      const panels = await openActor([ { name: 'Budget', type: 'currency' } ]);
      const actor = conceptOf(panels, 'view-1-actor');
      const plus = async () => {

        // shows the button
        await userEvent.hover(item(panels, 'Budget'));
        await click(item(panels, 'Budget').querySelector('button.ajs-property-add'));
      };
      const bins = () => [ ...item(panels, 'Budget').querySelectorAll('.ajs-property-row .bio-properties-panel-remove-entry') ];

      await add(panels);
      await keys('Budget{Enter}10');
      expect(bins()).toHaveLength(0);

      // saves the field being typed; one empty field at a time
      await plus();
      expect(values(actor)).toEqual([ 'Budget=10 EUR' ]);
      expect(bins()).toHaveLength(2);
      await plus();
      expect(rows(panels, 'Budget')).toHaveLength(2);

      // each amount has its currency, proposed for the next one
      await keys('20');
      await choose(document.querySelector('.ajs-currency'), 'USD');
      await plus();
      expect(values(actor)).toEqual([ 'Budget=10 EUR', 'Budget=20 USD' ]);
      expect(document.querySelector('.ajs-currency').value).toBe('USD');

      // another currency, by its code
      await keys('30');
      await choose(document.querySelector('.ajs-currency'), 'other');
      await rendered();
      await keys('ca{Enter}');
      expect(rows(panels, 'Budget')[2].querySelector('.bio-properties-panel-error')).not.toBeNull();
      await keys('d{Enter}');
      expect(texts(panels, 'Budget')).toEqual([ '10,00 €', '20,00 $', '30,00 CAD' ]);

      // left empty, a new value is dropped
      await plus();
      document.activeElement.blur();
      await rendered();
      expect(rows(panels, 'Budget')).toHaveLength(3);
      expect((await save(panels.diagram)).match(/<propertyDefinition /g)).toHaveLength(1);

      await panels.click(bins()[1]);
      await panels.click(bins()[0]);
      expect(values(actor)).toEqual([ 'Budget=30 CAD' ]);
      expect(bins()).toHaveLength(0);
    });

    it('refuses a value that does not match the type', async () => {
      const panels = await openActor([ { name: 'Count', type: 'integer' } ]);
      const actor = conceptOf(panels, 'view-1-actor');
      const error = () => item(panels, 'Count').querySelector('.bio-properties-panel-error');

      await add(panels);
      await keys('Count{Enter}abc');

      // no other field while this one is incorrect
      await click(item(panels, 'Count').querySelector('button.ajs-property-add'));
      expect(error().textContent).toBe('Enter a whole number.');
      expect(rows(panels, 'Count')).toHaveLength(1);
      expect(values(actor)).toEqual([ 'Count=' ]);

      await userEvent.clear(document.activeElement);
      await keys('12');
      expect(error()).toBeNull();
      await keys('{Enter}');
      expect(values(actor)).toEqual([ 'Count=12' ]);

      await edit(rows(panels, 'Count')[0]);
      await keys('x{Escape}');
      expect(texts(panels, 'Count')).toEqual([ '12' ]);

      // the values of another type are kept, and shown as incorrect
      panels.get('modeling').updatePropertyType('Count', 'date');
      await rendered();
      expect(texts(panels, 'Count')).toEqual([ '12' ]);
      expect(rows(panels, 'Count')[0].querySelector('.ajs-value-invalid').title).toBe('Enter a date.');
      await edit(rows(panels, 'Count')[0]);
      document.activeElement.blur();
      await rendered();
      expect(values(actor)).toEqual([ 'Count=12' ]);

      await edit(rows(panels, 'Count')[0]);
      await userEvent.fill(document.activeElement, '2026-12-30');
      await keys('{Enter}');
      panels.get('modeling').updatePropertyFormat('Count', 'DD/MM/YYYY');
      await rendered();
      expect(values(actor)).toEqual([ 'Count=2026-12-30' ]);
      expect(texts(panels, 'Count')).toEqual([ '30/12/2026' ]);
    });

    it('switches a boolean', async () => {
      const panels = await openActor([ { name: 'Critical', type: 'boolean' } ]);
      const actor = conceptOf(panels, 'view-1-actor');

      await add(panels);
      await keys('Critical{Enter}');
      const toggle = item(panels, 'Critical').querySelector('[role="switch"]');
      expect(document.activeElement).toBe(toggle);
      expect(values(actor)).toEqual([ 'Critical=false' ]);
      expect(item(panels, 'Critical').querySelector('.ajs-property-add')).toBeNull();

      await click(toggle);
      expect(values(actor)).toEqual([ 'Critical=true' ]);
      expect(texts(panels, 'Critical')).toEqual([ 'Yes' ]);
    });

    it('opens a web address in a new tab', async () => {
      const panels = await openActor([ { name: 'Site', type: 'url' } ]);
      const actor = conceptOf(panels, 'view-1-actor');

      await add(panels);
      await keys('Site{Enter}javascript:alert(1){Enter}');
      expect(item(panels, 'Site').querySelector('.bio-properties-panel-error')).not.toBeNull();
      await userEvent.fill(document.activeElement, 'https://archimodel.net');
      await keys('{Enter}');

      const link = item(panels, 'Site').querySelector('a');
      expect(link.getAttribute('href')).toBe('https://archimodel.net');
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');

      await click(item(panels, 'Site').querySelector('.ajs-edit-button'));
      await userEvent.fill(document.activeElement, 'http://localhost');
      await keys('{Enter}');
      expect(values(actor)).toEqual([ 'Site=http://localhost' ]);

      // never a link for a value of a file that is not a web address
      panels.get('modeling').updateConceptProperties(actor, [ { name: 'Site', value: 'javascript:alert(1)' } ]);
      await rendered();
      expect(item(panels, 'Site').querySelector('a')).toBeNull();
      expect(texts(panels, 'Site')).toEqual([ 'javascript:alert(1)' ]);
    });

    it('saves a value being typed in the element it was typed for', async () => {
      const panels = await openActor([ { name: 'Owner', type: 'string' } ]);

      await add(panels);
      await keys('Owner{Enter}Ann');
      await panels.select('view-1-role');

      expect(values(conceptOf(panels, 'view-1-actor'))).toEqual([ 'Owner=Ann' ]);
      expect(values(conceptOf(panels, 'view-1-role'))).toEqual([]);
    });

    it('manages the names of the properties of the whole model', async () => {
      const panels = await open(simpleModel);
      const modeling = panels.get('modeling');
      const model = panels.diagram.getModel();
      const actor = panels.element('view-1-actor').businessObject.elementRef;
      const role = panels.element('view-1-role').businessObject.elementRef;
      const view = panels.get('canvas').getRootElement().businessObject;
      const gear = () => panels.details.querySelector('.ajs-properties-manager-open');
      const tableRows = () => [ ...document.querySelectorAll('.ajs-properties-manager tbody tr') ];
      const outlined = () => tableRows().map(row => [ row.querySelector('input').value, row.querySelector('.bio-properties-panel-list-badge').textContent ]);

      await panels.select('view-1-actor');
      expect(gear()).not.toBeNull();

      modeling.updateConceptProperties(actor, [ { name: 'Owner', value: 'Ann' }, { name: 'Cost', value: '1' }, { name: 'Cost', value: '2' } ]);
      modeling.updateConceptProperties(role, [ { name: 'Cost', value: '3' } ]);
      modeling.updateConceptProperties(view, [ { name: 'Owner', value: 'Bob' } ]);
      modeling.updateConceptProperties(model, [ { name: 'Draft', value: 'yes' } ]);
      modeling.updateConceptProperties(model, []);
      await rendered();

      // between the "+" and the number
      const buttons = [ ...gear().parentNode.children ];
      expect(buttons.indexOf(gear())).toBe(1);
      expect(gear().title).toBe('Properties manager');

      await panels.click(gear());
      expect(document.querySelector('.ajs-properties-manager .bio-properties-panel-popup__title').textContent)
        .toBe(model.name + ' - Properties Manager');
      expect(outlined()).toEqual([ [ 'Cost', '3' ], [ 'Draft', '0' ], [ 'Owner', '2' ] ]);

      // rename: refused for an empty name or the one of another property
      const input = () => tableRows()[0].querySelector('input');
      for (const name of [ ' ', 'Owner' ]) {
        await userEvent.fill(input(), name);
        await userEvent.keyboard('{Enter}');
        await rendered();
        expect(tableRows()[0].querySelector('.bio-properties-panel-error')).not.toBeNull();
        expect(getPropertyNames(model)).toEqual([ 'Cost', 'Draft', 'Owner' ]);
        expect(() => modeling.renameProperty('Cost', name)).toThrow();
      }

      // Escape cancels the text and does not close the window
      await userEvent.keyboard('{Escape}');
      await rendered();
      expect(input().value).toBe('Cost');

      await userEvent.fill(input(), 'Total cost');
      await userEvent.keyboard('{Enter}');
      await rendered();
      expect(outlined()).toEqual([ [ 'Total cost', '3' ], [ 'Draft', '0' ], [ 'Owner', '2' ] ]);
      expect(getConceptProperties(role)).toEqual([ { name: 'Total cost', value: '3' } ]);
      await save(panels.diagram);

      // remove
      await userEvent.click(tableRows()[0].querySelector('.bio-properties-panel-remove-entry'));
      await rendered();
      expect(outlined()).toEqual([ [ 'Draft', '0' ], [ 'Owner', '2' ] ]);
      expect(getConceptProperties(actor)).toEqual([ { name: 'Owner', value: 'Ann' } ]);
      expect(role.properties).toBeUndefined();
      expect(await save(panels.diagram)).not.toContain('Total cost');

      // undo from the window
      await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
      await rendered();
      expect(outlined()).toEqual([ [ 'Total cost', '3' ], [ 'Draft', '0' ], [ 'Owner', '2' ] ]);
      expect(getConceptProperties(actor)).toHaveLength(3);
      expect(getConceptProperties(role)).toEqual([ { name: 'Total cost', value: '3' } ]);

      panels.get('commandStack').undo();
      expect(getPropertyNames(model)).toEqual([ 'Cost', 'Draft', 'Owner' ]);
      panels.get('commandStack').redo();
      panels.get('commandStack').redo();

      // no list is left empty in the file
      [ 'Draft', 'Owner' ].forEach(name => modeling.removeProperty(name));
      await rendered();
      expect(tableRows()).toHaveLength(0);
      expect(await save(panels.diagram)).not.toMatch(/propert/i);

      await userEvent.keyboard('{Escape}');
      await rendered();
      expect(document.querySelector('.ajs-properties-manager')).toBeNull();
    });

    it('manages the types and the formats', async () => {
      const panels = await openActor([ { name: 'Owner', type: 'string' }, { name: 'Price', type: 'real' } ]);
      const modeling = panels.get('modeling');
      const model = panels.diagram.getModel();
      const row = (name) => [ ...manager().querySelectorAll('tbody tr') ].find(node => node.querySelector('input').value === name);
      const select = async (name, label, value) => {
        await choose(row(name).querySelector(`[aria-label="${ label }"]`), value);
        await rendered();
      };
      const definition = (name) => model.propertyDefinitions.propertyDefinition.find(other => other.name === name);

      modeling.updateConceptProperties(conceptOf(panels, 'view-1-role'), [ { name: 'Owner', value: 'a' }, { name: 'Owner', value: 'b' } ]);
      await click(section(panels).querySelector('.ajs-properties-manager-open'));

      // a boolean has one value
      await select('Owner', 'Type', 'boolean');
      expect(row('Owner').textContent).toContain('Several values on: Business Role');
      expect(row('Owner').querySelector('.ajs-select').value).toBe('string');
      expect(() => modeling.updatePropertyType('Owner', 'boolean')).toThrow();
      expect(() => modeling.updatePropertyFormat('Owner', '0.00')).toThrow();

      await select('Owner', 'Type', 'url');
      expect(definition('Owner')).toMatchObject({ type: 'string', dataType: 'url' });
      expect(row('Owner').querySelector('.bio-properties-panel-error')).toBeNull();

      await select('Price', 'Separators', '# ##0,');
      await select('Price', 'Number of decimals', '2');
      expect(definition('Price').format).toBe('# ##0,00');

      // a new property, that no object has yet
      await click(manager().querySelector('.ajs-properties-manager-add'));
      await keys('Price{Enter}');
      expect(manager().querySelector('form .bio-properties-panel-error').textContent).toBe('Another property has this name.');
      await userEvent.fill(manager().querySelector('form input'), 'Go-live');
      await choose(manager().querySelector('form [aria-label="Type"]'), 'date');
      await choose(manager().querySelector('form [aria-label="Format"]'), 'D MMM YYYY');
      await click(manager().querySelector('[type="submit"]'));
      expect(row('Go-live').querySelector('.bio-properties-panel-list-badge').textContent).toBe('0');
      expect(manager().querySelector('form')).toBeNull();

      // they come back with the file
      const xml = await save(panels.diagram);
      const { propertyDefinitions } = (await open(xml)).diagram.getModel();
      expect(propertyDefinitions.propertyDefinition.map(other => [ getPropertyType(other), getPropertyFormat(other) ])).toEqual([
        [ 'url', undefined ], [ 'real', '# ##0,00' ], [ 'date', 'D MMM YYYY' ]
      ]);

      // another type loses the format
      await select('Price', 'Type', 'integer');
      expect(definition('Price').format).toBeUndefined();
      panels.get('commandStack').undo();
      expect(definition('Price')).toMatchObject({ type: 'number', format: '# ##0,00' });
      expect(definition('Price').dataType).toBeUndefined();

      await click(manager().querySelector('.bio-properties-panel-popup__close'));
    });
  });

  it('lists the views and the relationships of an element or a relationship', async () => {

    // a relationship with a name, and one that ends on it
    const panels = await open(simpleModel.replace('</relationships>',
      '<relationship xsi:type="Association" identifier="named" source="role" target="app"><name>Uses</name></relationship>' +
      '<relationship xsi:type="Association" identifier="onNamed" source="actor" target="named" /></relationships>'));

    const list = (id) => {
      const entry = panels.details.querySelector(`[data-entry-id="${ id }"]`);

      const badge = entry.querySelector('.bio-properties-panel-list-badge');

      return [ entry.querySelector('.bio-properties-panel-collapsible-entry-header-title span').textContent, badge && badge.textContent ]
        .concat([ ...entry.querySelectorAll('li') ].map(row => row.textContent));
    };

    await panels.select('view-1-app');
    expect(list('usedInViews')).toEqual([ 'Used in views', '2', 'Application View', 'Main View' ]);
    expect(list('modelRelations')).toEqual([ 'Model relations', '2',
      'Serving [Application Component -> System Software]', 'Uses [Business Role -> Application Component]' ]);

    // closed at first, as the properties
    const header = panels.details.querySelector('[data-entry-id="modelRelations"] .bio-properties-panel-collapsible-entry-header');
    await panels.click(panels.details.querySelector('[data-group-id="group-analysis"] .bio-properties-panel-group-header'));
    expect(panels.details.querySelector('.ajs-analysis-list [data-object-id="named"]').offsetHeight).toBe(0);
    await panels.click(header);

    const row = panels.details.querySelector('.ajs-analysis-list [data-object-id="named"]');
    expect(row.offsetHeight).toBeGreaterThan(0);
    row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await rendered();

    expect(panels.field('name').value).toBe('Uses');
    expect(list('usedInViews')).toEqual([ 'Used in views', null ]);
    expect(list('modelRelations')).toEqual([ 'Model relations', '1', 'Association [Business Actor -> Uses]' ]);
  });

  it('opens a view from the analysis, with the element selected', async () => {
    const panels = await open(simpleModel);
    await panels.select('view-1-app');

    panels.details.querySelector('.ajs-analysis-list [data-object-id="view-2"]')
      .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await rendered();

    expect(panels.get('canvas').getRootElement().businessObject.id).toBe('view-2');
    expect(panels.get('selection').get()[0].businessObject.elementRef.id).toBe('app');
  });

  it('shows whose documentation is in the large editor', async () => {
    const panels = await open(simpleModel.replace('</relationships>',
      '<relationship xsi:type="Association" identifier="named" source="role" target="app"><name>Uses</name></relationship></relationships>'));

    const title = async (panel, id) => {
      await panels.click(panel.querySelector(`[data-entry-id="${ id }"] .bio-properties-panel-open-feel-popup`));

      const popup = document.querySelector('.bio-properties-panel-popup'),
            text = popup.querySelector('.bio-properties-panel-popup__title').textContent;

      panels.diagram.get('eventBus').fire('propertiesPanel.closePopup');
      await rendered();

      return text;
    };

    expect(await title(panels.model, 'model-documentation')).toBe('Test model - Documentation');
    expect(await title(panels.details, 'documentation')).toBe('Main View - Documentation');

    await panels.select('view-1-actor');
    expect(await title(panels.details, 'documentation')).toBe('Business Actor - Documentation');

    // without a name, the type
    await panels.type('name', '');
    expect(await title(panels.details, 'documentation')).toBe('Business Actor - Documentation');
    await panels.select('view-1-serving');
    expect(await title(panels.details, 'documentation')).toBe('Serving - Documentation');
    await panels.click(panels.row('named'));
    expect(await title(panels.details, 'documentation')).toBe('Uses - Documentation');
    panels.get('modeling').updateConcept(panels.diagram.getModel(), { name: '' });
    await rendered();
    expect(panels.model.querySelector('.ajs-panel-name').textContent).toBe('Model');
    expect(await title(panels.model, 'model-documentation')).toBe('Model - Documentation');
  });

  it('shows the view again when the selected element is removed', async () => {
    const panels = await open(simpleModel);
    await panels.select('view-1-actor');

    panels.get('modeling').removeElements([ panels.element('view-1-actor') ]);
    await rendered();

    expect(panels.field('name').value).toBe('Main View');
  });

  it('is read-only in a viewer', async () => {
    const panels = await open(await withProperty(), NavigatedViewer);
    await panels.select('view-1-actor');

    const fields = [ ...panels.details.querySelectorAll('input, textarea, .ajs-select') ];
    expect(fields.length).toBeGreaterThan(5);
    expect(fields.every(field => field.disabled)).toBe(true);
    expect(panels.field('model-documentation').disabled).toBe(true);

    expect(panels.model.querySelector('.ajs-edit-button:not(.ajs-tree-open)')).toBeNull();
    panels.model.querySelector('.ajs-panel-name').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await rendered();
    expect(panels.model.querySelector('.ajs-name-input')).toBeNull();

    await panels.click(panels.details.querySelector('.ajs-property .bio-properties-panel-collapsible-entry-arrow'));
    const value = panels.details.querySelector('.ajs-property .ajs-editable');
    expect(value.textContent).toBe('Ann');
    value.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await rendered();
    expect(panels.details.querySelector('.ajs-property :is(input, .ajs-select, .bio-properties-panel-remove-entry, .ajs-property-add)')).toBeNull();
    expect(panels.details.querySelector('.bio-properties-panel-add-entry')).toBeNull();
  });
});
