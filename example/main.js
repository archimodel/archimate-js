/**
 * How to use archimate-js in a page: an empty view to draw on, a model opened from an XML
 * file, a tab for each open view, exports, a grid, a minimap, and the "Model" and "Details" panels.
 *
 * `npm start`, then http://localhost:5174/example/index.html
 */
import GridModule from 'diagram-js-grid';
import MinimapModule from 'diagram-js-minimap';

import Modeler from '../lib/Modeler';
import ModelPanelModule from '../lib/features/model-panel';
import ViewTabsModule from '../lib/features/view-tabs';

import { download, toPNG, toStandaloneSVG } from './export';

const byId = (id) => document.getElementById(id);

const modeler = new Modeler({
  container: '#canvas',
  additionalModules: [ ModelPanelModule, ViewTabsModule, GridModule, MinimapModule ],
  viewTabs: { parent: '#tabs' },
  modelPanel: { parent: '#model' },
  propertiesPanel: { parent: '#details' }
});

/** Run an action of the page, and tell the user when it fails */
async function run(failure, action) {
  byId('message').textContent = '';

  try {
    await action();
  } catch (error) {
    console.error(error);

    // the details (line, column) are in the console
    byId('message').textContent = failure + ': ' + error.message.split('\n')[0];
  }
}

// new, open //////////////////////

byId('new').addEventListener('click', () => {
  const isChanged = modeler.get('commandStack').canUndo();

  if (isChanged && !window.confirm('Create a new model? The changes that you have not exported will be lost.')) {
    return;
  }

  run('No new model', () => modeler.createNewModel());
});

byId('open').addEventListener('click', () => byId('file').click());

byId('file').addEventListener('change', ({ target }) => {
  const file = target.files[0];

  if (!file) {
    return;
  }

  run('This file cannot be opened', async () => {
    const xml = await file.text();

    // the same file can be chosen again
    target.value = '';

    await modeler.importXML(xml);
    showWholeView();
  });
});

// the other views of the model
modeler.on('view.opened', showWholeView);

// the whole view, beside the palette and not under it
function showWholeView() {
  const canvas = modeler.get('canvas'),
        { inner, outer } = canvas.viewbox(),
        left = 140,
        margin = 30;

  if (!inner.width || !inner.height) {
    return;
  }

  const scale = Math.min(
    1,
    (outer.width - left - margin) / inner.width,
    (outer.height - 2 * margin) / inner.height
  );

  canvas.viewbox({
    x: inner.x - left / scale,
    y: inner.y - margin / scale,
    width: outer.width / scale,
    height: outer.height / scale
  });
}

// export //////////////////////

byId('export-xml').addEventListener('click', () => run('The export failed', async () => {
  const { xml } = await modeler.saveXML({ format: true });

  download(new Blob([ xml ], { type: 'application/xml' }), modeler.getModel().name, 'xml');
}));

byId('export-svg').addEventListener('click', () => run('The export failed', async () => {
  const svg = await getSVG();

  download(new Blob([ svg ], { type: 'image/svg+xml' }), getViewName(), 'svg');
}));

byId('export-png').addEventListener('click', () => run('The export failed', async () => {
  download(await toPNG(await getSVG()), getViewName(), 'png');
}));

async function getSVG() {
  const { svg } = await modeler.saveSVG();

  return toStandaloneSVG(svg);
}

function getViewName() {
  return modeler.get('canvas').getRootElement().businessObject.name;
}

// grid, minimap, full screen //////////////////////

const grid = modeler.get('grid');

function toggleGrid(visible) {
  grid.toggle(visible);
  byId('toggle-grid').setAttribute('aria-pressed', String(grid.isVisible()));
}

byId('toggle-grid').addEventListener('click', () => toggleGrid());

// the module shows it at first
toggleGrid(false);

const minimap = modeler.get('minimap');

function toggleMinimap(active) {
  byId('canvas').classList.toggle('no-minimap', !active);
  byId('toggle-minimap').setAttribute('aria-pressed', String(active));
}

byId('toggle-minimap').addEventListener('click', () => {
  const active = byId('canvas').classList.contains('no-minimap');

  toggleMinimap(active);
  minimap.toggle(active);
});

// at first, only its button is on the canvas
toggleMinimap(true);

byId('toggle-full-screen').addEventListener('click', () => run('No full screen', () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
));

// also left with Escape
document.addEventListener('fullscreenchange', updateFullScreen);

function updateFullScreen() {
  byId('toggle-full-screen').setAttribute('aria-pressed', String(!!document.fullscreenElement));
}

updateFullScreen();

// panels //////////////////////

[
  [ 'toggle-model', 'modelPanel' ],
  [ 'toggle-details', 'propertiesPanel' ]
].forEach(([ id, name ]) => {
  const button = byId(id),
        panel = modeler.get(name);

  const update = () => {
    button.setAttribute('aria-expanded', String(panel.isOpen()));
    button.title = (panel.isOpen() ? 'Close' : 'Open') + ' the ' + button.textContent + ' panel';
  };

  button.addEventListener('click', () => panel.toggle());

  // also closed with the cross of the panel
  modeler.on(name + '.toggle', update);

  update();
});

// start with an empty view
run('The modeler cannot start', () => modeler.createNewModel());
