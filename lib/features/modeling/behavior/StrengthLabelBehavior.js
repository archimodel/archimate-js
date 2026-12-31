import inherits from 'inherits-browser';

import { forEach } from 'min-dash';

import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

import { getMid } from 'diagram-js/lib/layout/LayoutUtil';

import {
  getNameLabel,
  getStrength,
  getStrengthBounds,
  getStrengthLabel,
  STRENGTH_LABEL,
  STRENGTH_LABEL_GAP
} from '../../../util/LabelUtil';

/**
 * The strength of an Influence relationship is shown by a label of its connexion,
 * above its label, that the user can move: created when the connexion gets a strength,
 * fitted to its text and its font, removed with the strength or with the Influence type.
 */
export default function StrengthLabelBehavior(eventBus, modeling, textRenderer) {

  CommandInterceptor.call(this, eventBus);

  function update(connection) {
    if (!connection || !connection.waypoints || !connection.parent) {
      return;
    }

    var text = getStrength(connection),
        label = getStrengthLabel(connection);

    if (text && !label) {
      var bounds = getStrengthBounds(textRenderer, connection);

      modeling.createLabel(connection, getMid(bounds), {
        id: connection.businessObject.id + '_strength',
        labelKind: STRENGTH_LABEL,
        width: bounds.width,
        height: bounds.height
      });

      return;
    }

    if (text && label) {
      modeling.resizeShape(label, getStrengthBounds(textRenderer, connection, getMid(label)), { width: 0, height: 0 });

      return;
    }

    // no strength: the label is removed, without changing the strength
    if (label) {
      modeling.removeShape(label, { unsetLabel: false });
    }
  }

  this.postExecute([
    'connection.create',
    'relationship.updateAttribute',
    'relationship.replaceType',
    'element.updateFromConcept',
    'connection.replaceRelationshipRef'
  ], function(event) {
    update(event.context.connection);
  });

  // a new label that covers the strength pushes the strength above it
  this.postExecute('element.updateLabel', function(event) {
    var connection = event.context.element,
        nameLabel = getNameLabel(connection),
        label = getStrengthLabel(connection);

    if (!label || !nameLabel || nameLabel.hidden || !overlaps(label, nameLabel)) {
      return;
    }

    var bounds = getStrengthBounds(textRenderer, connection, {
      x: nameLabel.x + nameLabel.width / 2,
      y: nameLabel.y - STRENGTH_LABEL_GAP - label.height / 2
    });

    modeling.moveShape(label, { x: bounds.x - label.x, y: bounds.y - label.y });
  });

  this.postExecute('element.updateStyle', function(event) {
    forEach(event.context.targets, function(target) {
      update(target.element);
    });
  });
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width &&
    a.y < b.y + b.height && b.y < a.y + a.height;
}

inherits(StrengthLabelBehavior, CommandInterceptor);

StrengthLabelBehavior.$inject = [
  'eventBus',
  'modeling',
  'textRenderer'
];
