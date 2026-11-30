# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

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
