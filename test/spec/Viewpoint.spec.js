import { beforeEach, describe, expect, it } from 'vitest';

import Modeler from '../../lib/Modeler';
import Viewer from '../../lib/Viewer';
import ModelPanelModule from '../../lib/features/model-panel';
import { VIEWPOINT_CATEGORIES, isInViewpoint } from '../../lib/metamodel/Viewpoints';
import { FULL_ELEMENT_MAP } from '../../lib/util/ModelUtil';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';
import viewSchema from '../../resources/xsd/archimate3_View.xsd?raw';

const withViewpoint = (viewpoint) =>
  simpleModel.replace('identifier="view-1"', `identifier="view-1" viewpoint="${ viewpoint }"`);

async function open(xml, Diagram = Modeler) {
  const container = createContainer(),
        details = createContainer();

  const diagram = new Diagram({
    container,
    additionalModules: [ ModelPanelModule ],
    debounceInput: false,
    propertiesPanel: { parent: details }
  });

  await diagram.importXML(xml);
  await rendered();

  const registry = diagram.get('elementRegistry');

  return {
    diagram,
    field: () => details.querySelector('#bio-properties-panel-viewpoint'),
    palette: () => [ ...container.querySelectorAll('.djs-palette .entry[data-action^="create.archimate"]') ]
      .map(entry => entry.dataset.action.replace('create.archimate-', '')),
    headers: () => [ ...container.querySelectorAll('.djs-palette .ajs-palette-header') ].map(header => header.textContent),

    // the ids of the semi-transparent elements
    outside: () => registry.filter((element, gfx) => gfx.firstChild.hasAttribute('opacity')).map(({ id }) => id).sort()
  };
}

function rendered() {
  return new Promise(resolve => setTimeout(resolve, 60));
}

describe('viewpoints', () => {

  beforeEach(() => localStorage.clear());

  it('are named as in the exchange format, with known element types', () => {
    const viewpoints = VIEWPOINT_CATEGORIES.flatMap(category => Object.entries(category.viewpoints));

    expect(viewpoints).toHaveLength(25);

    viewpoints.forEach(([ name, types ]) => {
      expect(viewSchema).toContain(`<xs:enumeration value="${ name }" />`);
      expect(types.filter(type => !FULL_ELEMENT_MAP.has(type))).toEqual([]);
      expect(new Set(types).size).toBe(types.length);
    });
  });

  it('have the elements of the specification', () => {
    expect(isInViewpoint('Organization', 'BusinessActor')).toBe(true);
    expect(isInViewpoint('Organization', 'BusinessProcess')).toBe(false);
    expect(isInViewpoint('Technology Usage', 'DataObject')).toBe(true);
    expect(isInViewpoint('Layered', 'Material')).toBe(true);
    expect(isInViewpoint('Layered', 'Goal')).toBe(false);

    // in all the viewpoints
    [ 'Grouping', 'AndJunction', 'OrJunction', 'Label' ].forEach(type =>
      expect(isInViewpoint('Migration', type)).toBe(true));

    // no viewpoint, or one that the specification does not describe
    [ undefined, 'Principles', 'My viewpoint' ].forEach(viewpoint =>
      expect(isInViewpoint(viewpoint, 'BusinessActor')).toBe(true));
  });

  it('is chosen in the details of the view, and can be undone', async () => {
    const { diagram, field, palette, headers, outside } = await open(simpleModel);
    const all = palette(),
          before = (await diagram.saveXML({ format: true })).xml;

    expect(field().value).toBe('');
    expect(outside()).toEqual([]);

    field().click();
    await rendered();
    expect([ ...document.querySelectorAll('.ajs-suggest-group > span') ].map(group => group.textContent)[0]).toBe('Basic');
    document.querySelector('.ajs-suggest-list [data-value="Organization"]').click();
    await rendered();

    expect(palette()).toEqual([
      'business-actor', 'business-role', 'business-collaboration', 'business-interface',
      'other-grouping', 'other-location'
    ]);
    expect(headers()).toEqual([ 'Business', 'Other' ]);
    expect(document.querySelector('.djs-palette').classList.contains('two-column')).toBe(true);
    expect(outside()).toEqual([ 'view-1-app', 'view-1-node', 'view-1-serving', 'view-1-system-software' ]);

    const { xml } = await diagram.saveXML({ format: true });
    expect(xml).toContain('viewpoint="Organization"');
    expect(await validate(xml)).toEqual([]);
    expect((await diagram.saveSVG()).svg).toContain('opacity="0.3"');

    diagram.get('commandStack').undo();
    expect(palette()).toEqual(all);
    expect(outside()).toEqual([]);
    expect((await diagram.saveXML({ format: true })).xml).toBe(before);
  });

  it('stays when an element is drawn again, and applies to a new element', async () => {
    const { diagram, outside } = await open(withViewpoint('Application Structure'));
    const modeling = diagram.get('modeling');
    const before = outside();
    const actor = diagram.get('elementRegistry').get('view-1-actor');

    expect(before).toContain('view-1-actor');
    expect(before).not.toContain('view-1-app');

    modeling.updateName(actor, 'Renamed');
    expect(outside()).toEqual(before);

    const shape = modeling.createShape(
      diagram.get('elementFactory').createShape({ type: 'Goal' }), { x: 600, y: 600 },
      diagram.get('canvas').getRootElement(), { attach: true });
    expect(outside()).toContain(shape.id);
  });

  it('changes with the view', async () => {
    const { diagram, palette, outside } = await open(withViewpoint('Migration'));

    expect(palette()).toEqual([ 'imp-mig-gap', 'imp-mig-plateau', 'other-grouping' ]);

    await diagram.openView('view-2');
    expect(palette().length).toBeGreaterThan(50);
    expect(outside()).toEqual([]);
  });

  it('keeps a viewpoint that is not in the list', async () => {
    const { field, outside } = await open(withViewpoint('My viewpoint'));

    expect(field().value).toBe('My viewpoint');
    expect(outside()).toEqual([]);
  });

  it('is read-only in a viewer', async () => {
    const { field, outside } = await open(withViewpoint('Organization'), Viewer);

    expect(field().disabled).toBe(true);
    expect(outside()).toContain('view-1-app');
  });
});
