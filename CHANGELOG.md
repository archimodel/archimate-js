# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

* `TEST`: conformity tests to the ArchiMate Model Exchange File Format (The Open Group, XSD 3.1):
   * the XML written by archimate-js is validated against the Open Group schemas with `xmllint-wasm`
   * the Open Group example models are test fixtures
   * the cases archimate-js does not support yet are marked `it.fails`
* `FEAT`: `resources/xsd`: the exchange format schemas, and `archimodel.xsd` for the ArchiModel extension attributes (`am:textAlign` on view nodes)

## 0.1.0

* `FEAT`: read-only `Viewer` and `NavigatedViewer`, on the bpmn-js model:
   * `Viewer`: opens a model, draws a view, selection and overlays; no editing service (`modeling`, `commandStack`, palette, context pad, direct editing…) and no navigation
   * `NavigatedViewer`: `Viewer` + navigation (move the canvas, zoom with the wheel, touch, arrow keys)
   * `Modeler`: `NavigatedViewer` + modeling, unchanged
* `BREAKING`: `Viewer` no longer includes navigation nor the modeling module: use `NavigatedViewer` for a viewer the user can move around in
* `CHORE`: `ElementFactory` and `ArchimateFactory` move to `lib/core` (import and rendering need them, not editing)

## 0.0.5

* `FIX`: open a view other than the first one (`importXML(xml, viewId)`, `openView(viewId)`)
* `FIX`: references to undefined variables (Group rendering, shape replace, direct editing, layout, label logs)
* `FIX`: `saveSVG` exported the layers in the wrong order
* `CHORE`: tests in headless Chromium (Vitest browser mode) with sample models, ESLint 9, GitHub Actions CI
* `CHORE`: remove unused development dependencies (webpack, loaders, puppeteer)

Known gap, documented by the tests: the Physical, Motivation, Implementation & Migration and Other elements (except Implementation Event) have no pictogram and cannot be drawn.

## 0.0.4

* `FEAT`: text properties supported
   * Vertical alignment
   * Horizontal alignment
   * Bold
* `CORE`: all ArchiMate elements from Strategy, Business, Application and Technolgy layers supported
* `CORE`: all ArchiMate relationships supported except Junction

## 0.0.3

Initial release

* `FEAT`: create Note
* `CORE`: ArchiMate elements supported
    * Bussiness layer : Actor, Interface, Function, Process
    * Application layer : Interface, Function, Process
    * Technology layer : Interface, Function, Process
* `CORE`: ArchiMate relationships supported
    * Association
