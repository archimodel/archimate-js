import { h } from '@bpmn-io/properties-panel/preact';
import { useEffect, useReducer, useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { CreateIcon, DeleteIcon, Popup } from '@bpmn-io/properties-panel';

import { isRedo, isUndo } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

import { getNameOrType } from '../../util/ConceptUtil';
import { getShownImage } from '../../util/FigureUtil';
import { getSpecializations } from '../../util/SpecializationUtil';
import {
  IMAGE_TYPES,
  canMoveToFolder,
  getFolderPath,
  getImageFolders,
  getImageUrl,
  getImages,
  readImageFile
} from '../../util/ImageUtil';
import { normalize } from '../../util/TextUtil';
import { getNodes } from '../../util/UsageUtil';

import { setupKeyboard } from './BasePanel';
import { FolderIcon } from './Icons';

// the type of this window for the `feelPopup` service, as the PropertiesManager
export const IMAGE_LIBRARY = 'imageLibrary';

const WIDTH = 640,
      HEIGHT = 440;

const ERRORS = {
  type: '{name}: only SVG, PNG and JPEG files.',
  content: '{name}: this file cannot be read.',
  size: '{name}: this image is too large.'
};

/**
 * @param {EventBus} eventBus
 * @param {Object} options
 * @param {djs.model.Base} options.element
 * @param {() => ModdleElement|undefined} options.getImage the current image of the node or of the specialization
 * @param {(image: ModdleElement) => void} options.onApply gives it another one
 * @param {Function} [options.onClosed] called after the window is closed
 * @param {HTMLElement} [options.sourceElement] gets the focus back
 */
export function openImageLibrary(eventBus, options) {
  eventBus.fire('propertiesPanel.openPopup', {
    ...options,
    type: IMAGE_LIBRARY,
    entryId: IMAGE_LIBRARY
  });
}

/**
 * The window of the images of the model: load, rename, remove, see how many nodes show each one,
 * file them in folders (drag and drop), and choose the one of a node or of a specialization. A click on an image, or a load, only picks it:
 * the Apply button gives it. The changes of the library itself are immediate, and undoable.
 *
 * @param {Object} props the options of openImageLibrary, and:
 * @param {Injector} props.injector
 * @param {EventBus} props.eventBus
 * @param {Function} props.onClose
 * @param {number} [props.width]
 * @param {number} [props.height]
 * @param {{ top: number, left: number }} [props.position]
 */
export default function ImageLibrary(props) {
  const { injector, eventBus, getImage, onApply, onClosed, width = WIDTH, height = HEIGHT, position } = props;

  const onClose = () => {
    props.onClose();

    if (onClosed) {
      onClosed();
    }
  };

  const translate = injector.get('translate'),
        modeling = injector.get('modeling'),
        model = injector.get('archimatejs').getModel(),
        title = getNameOrType(model) + ' - ' + translate('Image Library');

  const ref = useRef(null),
        fileRef = useRef(null),
        isOpen = useRef(true),
        [ , update ] = useReducer(count => count + 1, 0),
        [ filter, setFilter ] = useState(''),
        [ errors, setErrors ] = useState([]),
        [ picked, setPicked ] = useState(null),
        [ openFolder, setOpenFolder ] = useState(() => getImage()?.folderRef || null),
        newFolder = useRef(null),
        [ dragged, setDragged ] = useState(null);

  useEffect(() => {
    const events = [ 'commandStack.changed', 'import.render.complete' ];

    eventBus.on(events, update);

    // the keys of the window do not reach the panels
    setupKeyboard(ref.current, injector);
    ref.current.focus();

    return () => {
      isOpen.current = false;
      eventBus.off(events, update);
    };
  }, []);

  const images = getImages(model),
        folders = getImageFolders(model),

        // not one that was removed since
        folder = folders.includes(openFolder) ? openFolder : null,
        text = normalize(filter.trim()),

        // the filter looks in all the folders
        isShown = (object) => text ? normalize(object.name).includes(text) : (object.folderRef || null) === folder,
        shown = images.filter(isShown),
        shownFolders = folders.filter(isShown).sort((a, b) => a.name.localeCompare(b.name)),
        uses = countUses(model),
        current = getImage();

  // the image that Apply would give; not one that was removed since
  const newImage = picked !== current && images.includes(picked) ? picked : null;

  // the buttons take some height, and a loaded image is at the end of the list
  useEffect(() => {
    if (newImage) {
      ref.current.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
    }
  }, [ newImage ]);

  // the name of a new folder is ready to be typed
  useEffect(() => {
    const input = newFolder.current &&
      ref.current.querySelector(`[data-folder-id="${ newFolder.current.id }"] input`);

    if (input) {
      newFolder.current = null;
      input.focus();
      input.select();
    }
  });

  const load = async (event) => {
    const files = [ ...event.target.files ],
          newErrors = [],
          loaded = [];

    // the same file can be chosen again
    event.target.value = '';

    for (const file of files) {
      try {
        const image = await readImageFile(file);

        // closed, or another model opened, while the file was read
        if (!isOpen.current || injector.get('archimatejs').getModel() !== model) {
          return;
        }

        loaded.push(modeling.addImage({ ...image, folder }));
      } catch (error) {
        if (!ERRORS[error.code]) {
          throw error;
        }

        newErrors.push(translate(ERRORS[error.code], { name: file.name }));
      }
    }

    setFilter('');
    setErrors(newErrors);

    if (loaded.length) {
      setPicked(loaded[0]);

      // an image that was already in the library can be in another folder
      setOpenFolder(loaded[0].folderRef || null);
    }
  };

  const apply = () => {
    props.onClose();
    onApply(newImage);

    if (onClosed) {
      onClosed();
    }
  };

  const open = (newOpenFolder) => {
    setFilter('');
    setOpenFolder(newOpenFolder);

    // the button that had the focus is removed
    ref.current.focus();
  };

  const createFolder = () => {
    setFilter('');
    newFolder.current = modeling.addImageFolder(translate('New folder'), folder);
  };

  const remove = (object) => {
    if (folders.includes(object)) {
      modeling.removeImageFolder(object);
    } else {
      modeling.removeImage(object);
    }

    ref.current.focus();
  };

  const getDragProps = (object) => ({
    draggable: true,
    onDragStart: (event) => {

      // Firefox starts no drag without data; not a text, that a field would take
      event.dataTransfer.setData('application/x-archimodel-image', object.id);
      event.dataTransfer.effectAllowed = 'move';
      setDragged(object);
    },
    onDragEnd: () => setDragged(null)
  });

  // a folder, or null for the root
  const getDropProps = (target) => dragged && canMoveToFolder(dragged, target) ? {
    'data-drop': true,
    onDragOver: (event) => event.preventDefault(),
    onDrop: (event) => {
      event.preventDefault();
      setDragged(null);
      modeling.moveImage(dragged, target);
    }
  } : {};

  return h(Popup, {
    className: 'ajs-image-library',
    title,
    width,
    height,
    position,
    resizable: true,
    returnFocus: false,
    delayInitialFocus: false,
    onClose
  },
  h(Popup.Title, {
    title,
    showCloseButton: true,
    closeButtonTooltip: translate('Close'),
    onClose,
    draggable: true
  }),
  h(Popup.Body, null,

    // the class of the panels gives the colours of the fields
    h('div', { class: 'bio-properties-panel ajs-image-library-content', tabIndex: -1, ref },
      h('div', { class: 'ajs-image-library-bar' },
        h('input', {
          type: 'search',
          class: 'bio-properties-panel-input',
          placeholder: translate('Filter by name'),
          'aria-label': translate('Filter by name'),
          value: filter,
          onInput: (event) => setFilter(event.target.value)
        }),
        h('button', {
          type: 'button',
          class: 'ajs-image-library-button ajs-image-library-load',
          title: translate('SVG, PNG or JPEG files'),
          onClick: () => fileRef.current.click()
        }, h(CreateIcon), translate('Load images')),
        h('input', { ref: fileRef, type: 'file', accept: IMAGE_TYPES.join(','), multiple: true, hidden: true, onChange: load })
      ),
      folder && !text && h('nav', { class: 'ajs-image-library-path', 'aria-label': translate('Folder') },
        [ null, ...getFolderPath(folder) ].map((step) => h('button', {
          key: step ? step.id : 'root',
          type: 'button',
          'aria-current': step === folder ? 'true' : undefined,
          onClick: () => step !== folder && open(step),
          ...getDropProps(step)
        }, step ? step.name : translate('Library')))
      ),
      errors.length > 0 && h('div', { class: 'ajs-image-library-errors', role: 'alert' },
        errors.map((error) => h('div', { key: error }, error))
      ),
      !shown.length && !shownFolders.length && h('p', null, translate(getEmptyText(text, folder))),
      shown.length + shownFolders.length > 0 && h('ul', { class: 'ajs-image-library-grid' }, shownFolders.map((object) => h(FolderTile, {
        key: object.id,
        folder: object,
        dragProps: getDragProps(object),
        dropProps: getDropProps(object),
        onOpen: () => open(object),
        onRename: (name) => modeling.renameImage(object, name),
        onLeave: () => ref.current.focus(),
        onRemove: () => remove(object),
        translate
      })), shown.map((image) => h(ImageTile, {
        key: image.id,
        image,
        count: uses.get(image) || 0,
        isInSpecialization: getSpecializations(model).some(({ imageRef }) => imageRef === image),
        isChosen: (newImage || current) === image,
        dragProps: getDragProps(image),
        onChoose: () => setPicked(image),
        onRename: (name) => modeling.renameImage(image, name),
        onLeave: () => ref.current.focus(),
        onRemove: () => remove(image),
        translate
      }))),
      h('div', { class: 'ajs-image-library-actions' },
        h('button', {
          type: 'button',
          class: 'ajs-image-library-button ajs-image-library-create-folder',
          onClick: createFolder
        }, h(CreateIcon), translate('Create a folder')),
        newImage && h('button', { type: 'button', class: 'ajs-image-library-button ajs-image-library-apply', onClick: apply }, translate('Apply')),
        newImage && h('button', { type: 'button', class: 'ajs-image-library-button ajs-image-library-cancel', onClick: onClose }, translate('Cancel'))
      )
    )
  ));
}

function ImageTile({ image, count, isInSpecialization, isChosen, dragProps, onChoose, onRename, onLeave, onRemove, translate }) {
  return h('li', { 'data-image-id': image.id },
    h(TileButton, {
      title: translate('Select this image'),
      'aria-label': translate('Select the image {name}', { name: image.name }),
      'aria-pressed': String(isChosen),
      onClick: onChoose,
      ...dragProps
    },
    h('img', { src: getImageUrl(image), alt: '', draggable: false }),
    h('span', {
      class: 'bio-properties-panel-list-badge',
      title: translate('Nodes that show this image: {count}', { count })
    }, count)
    ),
    h(RemoveButton, {
      title: translate(
        isInSpecialization ? 'Delete this image: its nodes and specializations show the icon of their type again' :
          count ? 'Delete this image: its nodes show the icon of their element again' : 'Delete this image'
      ),
      onClick: onRemove
    }),
    h(NameField, { name: image.name, onRename, onLeave, translate })
  );
}

function FolderTile({ folder, dragProps, dropProps, onOpen, onRename, onLeave, onRemove, translate }) {
  return h('li', { 'data-folder-id': folder.id },
    h(TileButton, {
      title: translate('Open this folder'),
      'aria-label': translate('Open the folder {name}', { name: folder.name }),
      onClick: onOpen,
      ...dragProps,
      ...dropProps
    }, h(FolderIcon)),
    h(RemoveButton, {
      title: translate('Delete this folder: what it holds goes to the folder above it'),
      onClick: onRemove
    }),
    h(NameField, { name: folder.name, onRename, onLeave, translate })
  );
}

// not a <button>: Firefox does not drag it
function TileButton({ children, onClick, ...props }) {
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick();
    }
  };

  return h('div', {
    class: 'ajs-image-library-choose',
    role: 'button',
    tabIndex: 0,
    onClick,
    onKeyDown: handleKeyDown,
    ...props
  }, children);
}

function RemoveButton(props) {
  return h('button', { type: 'button', class: 'bio-properties-panel-remove-entry', ...props }, h(DeleteIcon));
}

function NameField({ name, onRename, onLeave, translate }) {

  // the text being typed, saved with Enter or when the field loses the focus
  const [ text, setText ] = useState(null);

  // an empty name is not saved: the old one comes back
  const save = () => {
    const newName = (text ?? '').trim();

    setText(null);

    if (newName && newName !== name) {
      onRename(newName);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {

      // the field is left, which saves the text. The focus goes to the window, and the same key
      // clicks no button there
      event.preventDefault();
      onLeave();
    } else if (text !== null && event.key === 'Escape') {

      // the first Escape cancels the text, the next one closes the window
      event.stopPropagation();
      setText(null);
    } else if (text !== null && (isUndo(event) || isRedo(event))) {

      // the undo of the field itself
      event.stopPropagation();
    }
  };

  return h('input', {
    type: 'text',
    class: 'bio-properties-panel-input ajs-image-library-name',
    'aria-label': translate('Name'),
    title: name,
    spellCheck: false,
    autoComplete: 'off',
    value: text ?? name,
    onInput: (event) => setText(event.target.value),
    onKeyDown: handleKeyDown,
    onBlur: save
  });
}

function getEmptyText(filter, folder) {
  if (filter) {
    return 'No image matches the filter.';
  }

  return folder ? 'No image in this folder' : 'No image in the model library';
}

function countUses(model) {
  const uses = new Map();

  getNodes(model).forEach((node) => {
    const image = getShownImage(node);

    if (image) {
      uses.set(image, (uses.get(image) || 0) + 1);
    }
  });

  return uses;
}
