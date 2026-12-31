# archimate-js

Create an ArchiMate® diagrams modeler builds on [diagram-js](https://github.com/bpmn-io/diagram-js) modeler engine from [bpmn.io](https://bpmn.io/) project.

ArchiMate® is a registered trademark of [The Open Group](https://www.opengroup.org/archimate-forum/archimate-overview).

## Features

* Create/modify ArchiMate® models and views
* Import/export ArchiMate® 3.2 models in the [ArchiMate Model Exchange File Format](https://www.opengroup.org/xsd/archimate/) of The Open Group (validated against its XSD 3.1 schemas, see `resources/xsd`)

* Optional panels, built on [@bpmn-io/properties-panel](https://github.com/bpmn-io/properties-panel): "Model" (name, documentation, properties, tree of the folders, elements, relationships and views) and "Details" (attributes of the selection)
* Optional tabs of the open views

## Panels

```js
import Modeler from 'archimate-js/lib/Modeler';
import ModelPanelModule from 'archimate-js/lib/features/model-panel';

import 'archimate-js/assets/archimate-js.css';
import 'archimate-js/assets/properties-panel.css';

const modeler = new Modeler({
  container: '#canvas',
  additionalModules: [ ModelPanelModule ],
  modelPanel: { parent: '#model', width: 320 },
  propertiesPanel: { parent: '#details' }
});
```

`lib/features/properties-panel` alone gives the "Details" panel. The panels stand at the right of the canvas; their left edge changes their width. In a `Viewer`, they are read-only. As in bpmn-js-properties-panel, `propertiesPanel.registerProvider` adds groups to "Details".

`lib/features/view-tabs` gives a tab to each open view, in the node `viewTabs: { parent: '#tabs' }`. `modeler.showView(view)` shows a view and keeps the other ones, with their zoom and one history of the changes for all; `modeler.openView(view)` only keeps the view it opens, and empties the history.

The page in `example/` (`npm start`) shows archimate-js on its own: an empty view, buttons for a new model, to open an XML file, to export to XML, SVG and PNG, to show a grid and a minimap, for the full screen, and to open or close the panels. The grid and the minimap are two modules of bpmn.io, to install and to add to `additionalModules`: [diagram-js-grid](https://github.com/bpmn-io/diagram-js-grid) and [diagram-js-minimap](https://github.com/bpmn-io/diagram-js-minimap).

The texts use [Quicksand](https://github.com/andrew-paglinawan/QuicksandFamily), which is in the package: no internet access is needed. `example/model.xml` is a model to open.

## Development

Node.js 24 (see `.nvmrc`).

```sh
npm ci
npx playwright install chromium   # once: browser used by the tests
npm start                         # the example page
npm run lint
npm test                          # runs the tests in headless Chromium
npm run all                       # lint, then test
```

The tests (`test/spec`) use [Vitest](https://vitest.dev/) in browser mode: archimate-js renders SVG, so they run in a real browser. `test/fixtures` holds sample models.

## Releases

Each release is tagged `vX.Y.Z` on `main`. The [ArchiModel](https://github.com/archimodel/archimodel-src) frontend pins this repository as a git submodule on a release tag.
