# archimate-js

Create an ArchiMate® diagrams modeler builds on [diagram-js](https://github.com/bpmn-io/diagram-js) modeler engine from [bpmn.io](https://bpmn.io/) project.

ArchiMate® is a registered trademark of [The Open Group](https://www.opengroup.org/archimate-forum/archimate-overview).

## Features

* Create/modify ArchiMate® models and views
* Import/export ArchiMate® 3.2 models in the [ArchiMate Model Exchange File Format](https://www.opengroup.org/xsd/archimate/) of The Open Group (validated against its XSD 3.1 schemas, see `resources/xsd`)

## Development

Node.js 24 (see `.nvmrc`).

```sh
npm ci
npx playwright install chromium   # once: browser used by the tests
npm run lint
npm test                          # runs the tests in headless Chromium
npm run all                       # lint, then test
```

The tests (`test/spec`) use [Vitest](https://vitest.dev/) in browser mode: archimate-js renders SVG, so they run in a real browser. `test/fixtures` holds sample models.

## Releases

Each release is tagged `vX.Y.Z` on `main`. The [ArchiModel](https://github.com/archimodel/archimodel-src) frontend pins this repository as a git submodule on a release tag.
