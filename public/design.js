/* === DESIGN STUDIO JS === */

// ==================== STATE ====================
const EditorState = {
    elements: [],
    selectedId: null,
    undoStack: [],
    redoStack: [],
    showGrid: true,
    canvasSize: { w: 500, h: 400 },
    nextId: 1,
    presetCode: ''
};

function genId() {
    return 'el-' + (EditorState.nextId++);
}

// ==================== TABS ====================
document.querySelectorAll('.design-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.design-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.design-tab-content').forEach(c => c.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.dataset.tab;
        const map = { gallery: 'galleryTab', editor: 'editorTab', code: 'codeTab' };
        document.getElementById(map[target]).classList.add('active');
    });
});

// ==================== FILTERS ====================
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderTemplateGallery(btn.dataset.filter);
    });
});

// ==================== TEMPLATE GALLERY ====================
function renderTemplateGallery(filter = 'all') {
    const grid = document.getElementById('templateGrid');
    grid.innerHTML = '';
    const templates = filter === 'all'
        ? DESIGN_TEMPLATES
        : DESIGN_TEMPLATES.filter(t => t.category === filter);

    templates.forEach(tmpl => {
        const card = document.createElement('div');
        card.className = 'template-card';
        card.innerHTML = `
            <div class="template-preview" id="preview-${tmpl.id}"></div>
            <div class="template-info">
                <span class="template-icon">${tmpl.icon}</span>
                <h3>${tmpl.name}</h3>
                <p>${tmpl.description}</p>
                <span class="template-category-tag ${tmpl.category}">${tmpl.category === 'roblox' ? 'Roblox GUI' : 'General UI'}</span>
            </div>
        `;
        card.addEventListener('click', () => loadTemplate(tmpl));
        grid.appendChild(card);

        // Render mini preview
        renderMiniPreview(tmpl, document.getElementById(`preview-${tmpl.id}`));
    });
}

function renderMiniPreview(tmpl, container) {
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    const scaleX = container.offsetWidth / tmpl.canvasSize.w;
    const scaleY = 160 / tmpl.canvasSize.h;
    const scale = Math.min(scaleX, scaleY, 1) * 0.85;

    const wrapper = document.createElement('div');
    wrapper.style.cssText = `transform:scale(${scale});transform-origin:top left;position:absolute;top:50%;left:50%;width:${tmpl.canvasSize.w}px;height:${tmpl.canvasSize.h}px;margin-left:${-tmpl.canvasSize.w * scale / 2}px;margin-top:${-tmpl.canvasSize.h * scale / 2}px;pointer-events:none;`;

    const rootEls = tmpl.elements.filter(e => !e.parent && !MODIFIER_TYPES.includes(e.type));
    rootEls.forEach(el => {
        const elDiv = buildPreviewElement(el, tmpl.elements);
        if (elDiv) wrapper.appendChild(elDiv);
    });
    container.appendChild(wrapper);
}

function buildPreviewElement(el, allElements) {
    if (isModifier(el.type)) return null;
    const div = document.createElement('div');
    div.style.position = 'absolute';
    div.style.left = el.x + 'px';
    div.style.top = el.y + 'px';
    div.style.width = el.w + 'px';
    div.style.height = el.h + 'px';
    applyProps(div, el.props, el.type);
    applyModifiersToDivFromArray(div, el.id, allElements);

    const children = allElements.filter(c => c.parent === el.id && !MODIFIER_TYPES.includes(c.type));
    children.forEach(child => {
        const childDiv = buildPreviewElement(child, allElements);
        if (childDiv) div.appendChild(childDiv);
    });
    return div;
}

// ==================== LOAD TEMPLATE ====================
function loadTemplate(tmpl) {
    EditorState.elements = [];
    EditorState.selectedId = null;
    EditorState.undoStack = [];
    EditorState.redoStack = [];
    EditorState.canvasSize = { ...tmpl.canvasSize };
    EditorState.nextId = 1;
    EditorState.presetCode = tmpl.presetCode || '';

    tmpl.elements.forEach(el => {
        EditorState.elements.push({
            id: el.id,
            type: el.type,
            label: el.label,
            x: el.x,
            y: el.y,
            w: el.w,
            h: el.h,
            props: { ...el.props },
            parent: el.parent || null
        });
    });
    // Set nextId above any existing
    EditorState.nextId = EditorState.elements.length + 100;

    // Switch to editor tab
    document.querySelectorAll('.design-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.design-tab-content').forEach(c => c.classList.remove('active'));
    document.querySelectorAll('.design-tab')[1].classList.add('active');
    document.getElementById('editorTab').classList.add('active');

    renderCanvas();
    renderLayers();
    updatePropertiesPanel();
}

function startBlank() {
    EditorState.elements = [];
    EditorState.selectedId = null;
    EditorState.undoStack = [];
    EditorState.redoStack = [];
    EditorState.canvasSize = { w: 500, h: 400 };
    EditorState.presetCode = '';
    EditorState.nextId = 1;

    document.querySelectorAll('.design-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.design-tab-content').forEach(c => c.classList.remove('active'));
    document.querySelectorAll('.design-tab')[1].classList.add('active');
    document.getElementById('editorTab').classList.add('active');

    renderCanvas();
    renderLayers();
    updatePropertiesPanel();
}

// ==================== CANVAS RENDERING ====================
function renderCanvas() {
    const canvas = document.getElementById('designCanvas');
    canvas.style.width = EditorState.canvasSize.w + 'px';
    canvas.style.height = EditorState.canvasSize.h + 'px';

    // Clear all except canvas-empty
    Array.from(canvas.children).forEach(ch => {
        if (!ch.classList.contains('canvas-empty') && !ch.classList.contains('resize-handle')) {
            ch.remove();
        }
    });
    // Remove old resize handles
    canvas.querySelectorAll('.resize-handle').forEach(h => h.remove());

    const emptyMsg = document.getElementById('canvasEmpty');
    if (EditorState.elements.length === 0) {
        emptyMsg.style.display = 'flex';
        return;
    }
    emptyMsg.style.display = 'none';

    // Build root elements
    const rootEls = EditorState.elements.filter(e => !e.parent);
    rootEls.forEach(el => {
        canvas.appendChild(buildCanvasElement(el));
    });

    // Show resize handles on selected
    if (EditorState.selectedId) {
        showResizeHandles();
    }
}

function buildCanvasElement(elData) {
    const div = document.createElement('div');
    div.className = 'canvas-element';
    div.dataset.id = elData.id;
    div.style.position = 'absolute';
    div.style.left = elData.x + 'px';
    div.style.top = elData.y + 'px';
    div.style.width = elData.w + 'px';
    div.style.height = elData.h + 'px';
    applyProps(div, elData.props, elData.type, elData.id);

    if (elData.id === EditorState.selectedId) {
        div.classList.add('selected');
    }

    // Event listeners
    div.addEventListener('mousedown', (e) => onElementMouseDown(e, elData.id));
    div.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    // Build children (skip modifiers — they don't render visually on canvas)
    const children = EditorState.elements.filter(c => c.parent === elData.id && !isModifier(c.type));
    children.forEach(child => {
        div.appendChild(buildCanvasElement(child));
    });

    return div;
}

const MODIFIER_TYPES = ['UICorner', 'UIStroke', 'UIGradient', 'UIPadding', 'UIListLayout', 'UIGridLayout', 'UIAspectRatioConstraint', 'UISizeConstraint', 'UIScale', 'UIFlexItem'];
const TEXT_TYPES = ['TextLabel', 'TextButton', 'TextBox'];
const IMAGE_TYPES = ['ImageLabel', 'ImageButton'];

function isModifier(type) { return MODIFIER_TYPES.includes(type); }

function applyProps(div, props, type, elId) {
    if (isModifier(type)) return;

    if (props.backgroundColor && props.backgroundColor !== 'transparent') {
        div.style.backgroundColor = props.backgroundColor;
    } else if (props.backgroundColor === 'transparent') {
        div.style.backgroundColor = 'transparent';
    }
    if (props.borderRadius) {
        div.style.borderRadius = props.borderRadius + 'px';
    }
    if (props.borderColor && props.borderWidth) {
        div.style.border = props.borderWidth + 'px solid ' + props.borderColor;
    }

    // Text-based elements
    if (props.text && TEXT_TYPES.includes(type)) {
        div.style.display = 'flex';
        div.style.alignItems = 'center';
        div.style.justifyContent = 'center';
        div.style.textAlign = 'center';
        div.style.color = props.textColor || '#fff';
        div.style.fontSize = (props.textSize || 14) + 'px';
        div.style.fontWeight = props.fontWeight || 'normal';
        div.style.fontFamily = "'Inter', sans-serif";
        div.style.overflow = 'hidden';
        div.style.wordBreak = 'break-word';
        div.textContent = props.text;
    }
    if (type === 'TextButton' || type === 'ImageButton') {
        div.style.cursor = 'pointer';
    }
    if (type === 'TextBox') {
        div.style.border = div.style.border || '1px solid #555';
        div.style.cursor = 'text';
    }

    // Image-based elements
    if (IMAGE_TYPES.includes(type)) {
        if (!props.backgroundColor || props.backgroundColor === 'transparent') {
            div.style.backgroundColor = '#3d3d5c';
        }
        div.style.display = 'flex';
        div.style.alignItems = 'center';
        div.style.justifyContent = 'center';
        div.style.color = '#666';
        div.style.fontSize = '10px';
        div.textContent = type === 'ImageButton' ? 'IMG BTN' : 'IMG';
    }

    // ScrollingFrame
    if (type === 'ScrollingFrame') {
        div.style.overflow = 'auto';
        if (!props.backgroundColor || props.backgroundColor === 'transparent') {
            div.style.backgroundColor = 'rgba(255,255,255,0.02)';
        }
        div.style.border = div.style.border || '1px solid #444';
    }

    // ViewportFrame
    if (type === 'ViewportFrame') {
        if (!props.backgroundColor || props.backgroundColor === 'transparent') {
            div.style.backgroundColor = '#1a1a2e';
        }
        div.style.display = 'flex';
        div.style.alignItems = 'center';
        div.style.justifyContent = 'center';
        div.style.color = '#555';
        div.style.fontSize = '10px';
        div.style.fontFamily = "'Inter', sans-serif";
        div.textContent = '3D Viewport';
    }

    // CanvasGroup
    if (type === 'CanvasGroup') {
        if (!props.backgroundColor || props.backgroundColor === 'transparent') {
            div.style.backgroundColor = 'rgba(255,255,255,0.02)';
        }
        div.style.border = div.style.border || '1px dashed #444';
    }

    // VideoFrame
    if (type === 'VideoFrame') {
        if (!props.backgroundColor || props.backgroundColor === 'transparent') {
            div.style.backgroundColor = '#111';
        }
        div.style.display = 'flex';
        div.style.alignItems = 'center';
        div.style.justifyContent = 'center';
        div.style.color = '#555';
        div.style.fontSize = '10px';
        div.style.fontFamily = "'Inter', sans-serif";
        div.textContent = 'Video';
    }

    // Apply modifier children visually
    if (elId) {
        applyModifiersToDiv(div, elId);
    }
}

function applyModifiersToDiv(div, parentId) {
    const modifiers = EditorState.elements.filter(e => e.parent === parentId && isModifier(e.type));
    modifiers.forEach(mod => {
        const p = mod.props;
        switch (mod.type) {
            case 'UICorner':
                div.style.borderRadius = (p.cornerRadius || 8) + 'px';
                break;
            case 'UIStroke':
                div.style.outline = (p.strokeThickness || 1) + 'px solid ' + (p.strokeColor || '#6c5ce7');
                div.style.outlineOffset = p.applyStrokeMode === 'Border' ? '0px' : '-' + (p.strokeThickness || 1) + 'px';
                if (p.strokeTransparency) {
                    div.style.outlineColor = p.strokeColor || '#6c5ce7';
                }
                break;
            case 'UIGradient': {
                const c1 = p.gradientColor1 || '#6c5ce7';
                const c2 = p.gradientColor2 || '#00cec9';
                const rot = p.gradientRotation || 0;
                // Apply gradient as overlay, preserving background color
                const bg = div.style.backgroundColor || 'transparent';
                if (bg && bg !== 'transparent') {
                    div.style.background = `linear-gradient(${rot}deg, ${c1}, ${c2})`;
                }
                break;
            }
            case 'UIPadding':
                div.style.paddingTop = (p.paddingTop || 0) + 'px';
                div.style.paddingBottom = (p.paddingBottom || 0) + 'px';
                div.style.paddingLeft = (p.paddingLeft || 0) + 'px';
                div.style.paddingRight = (p.paddingRight || 0) + 'px';
                break;
            case 'UIScale':
                div.style.transform = (div.style.transform || '') + ` scale(${p.scale || 1})`;
                break;
        }
    });
}

// Version for previews that reads from template array instead of EditorState
function applyModifiersToDivFromArray(div, parentId, allElements) {
    const modifiers = allElements.filter(e => e.parent === parentId && MODIFIER_TYPES.includes(e.type));
    modifiers.forEach(mod => {
        const p = mod.props;
        switch (mod.type) {
            case 'UICorner':
                div.style.borderRadius = (p.cornerRadius || 8) + 'px';
                break;
            case 'UIStroke':
                div.style.outline = (p.strokeThickness || 1) + 'px solid ' + (p.strokeColor || '#6c5ce7');
                div.style.outlineOffset = p.applyStrokeMode === 'Border' ? '0px' : '-' + (p.strokeThickness || 1) + 'px';
                break;
            case 'UIGradient': {
                const c1 = p.gradientColor1 || '#6c5ce7';
                const c2 = p.gradientColor2 || '#00cec9';
                const rot = p.gradientRotation || 0;
                const bg = div.style.backgroundColor || 'transparent';
                if (bg && bg !== 'transparent') {
                    div.style.background = `linear-gradient(${rot}deg, ${c1}, ${c2})`;
                }
                break;
            }
            case 'UIPadding':
                div.style.paddingTop = (p.paddingTop || 0) + 'px';
                div.style.paddingBottom = (p.paddingBottom || 0) + 'px';
                div.style.paddingLeft = (p.paddingLeft || 0) + 'px';
                div.style.paddingRight = (p.paddingRight || 0) + 'px';
                break;
            case 'UIScale':
                div.style.transform = (div.style.transform || '') + ` scale(${p.scale || 1})`;
                break;
        }
    });
}

// ==================== SELECTION ====================
document.getElementById('designCanvas').addEventListener('mousedown', (e) => {
    if (e.target === e.currentTarget || e.target.classList.contains('canvas-empty')) {
        EditorState.selectedId = null;
        renderCanvas();
        renderLayers();
        updatePropertiesPanel();
    }
});

function selectElement(id) {
    EditorState.selectedId = id;
    renderCanvas();
    renderLayers();
    updatePropertiesPanel();
}

// ==================== DRAG ====================
let dragState = null;

function onElementMouseDown(e, id) {
    e.stopPropagation();

    // Don't drag if clicking a resize handle
    if (e.target.classList.contains('resize-handle')) return;

    selectElement(id);

    const el = EditorState.elements.find(x => x.id === id);
    if (!el) return;

    const canvas = document.getElementById('designCanvas');
    const canvasRect = canvas.getBoundingClientRect();

    // Find the element's absolute position on screen
    const elDiv = canvas.querySelector(`[data-id="${id}"]`);
    if (!elDiv) return;
    const elRect = elDiv.getBoundingClientRect();

    dragState = {
        id,
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startElX: el.x,
        startElY: el.y,
        parentId: el.parent
    };

    pushUndo();

    const onMove = (ev) => {
        if (!dragState) return;
        const dx = ev.clientX - dragState.startMouseX;
        const dy = ev.clientY - dragState.startMouseY;
        const element = EditorState.elements.find(x => x.id === dragState.id);
        if (!element) return;

        let newX = dragState.startElX + dx;
        let newY = dragState.startElY + dy;

        // Get parent bounds for constraining
        if (element.parent) {
            const parent = EditorState.elements.find(x => x.id === element.parent);
            if (parent) {
                newX = Math.max(0, Math.min(newX, parent.w - element.w));
                newY = Math.max(0, Math.min(newY, parent.h - element.h));
            }
        } else {
            newX = Math.max(0, Math.min(newX, EditorState.canvasSize.w - element.w));
            newY = Math.max(0, Math.min(newY, EditorState.canvasSize.h - element.h));
        }

        // Grid snapping
        if (EditorState.showGrid) {
            newX = Math.round(newX / 10) * 10;
            newY = Math.round(newY / 10) * 10;
        }

        element.x = newX;
        element.y = newY;
        renderCanvas();
    };

    const onUp = () => {
        dragState = null;
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        updatePropertiesPanel();
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
}

// ==================== RESIZE HANDLES ====================
function showResizeHandles() {
    const canvas = document.getElementById('designCanvas');
    const el = EditorState.elements.find(x => x.id === EditorState.selectedId);
    if (!el || isModifier(el.type)) return;

    // Find the actual DOM element to get its absolute position within canvas
    const elDiv = canvas.querySelector(`[data-id="${el.id}"]`);
    if (!elDiv) return;

    // Get position relative to canvas
    const canvasRect = canvas.getBoundingClientRect();
    const elRect = elDiv.getBoundingClientRect();
    const absX = elRect.left - canvasRect.left;
    const absY = elRect.top - canvasRect.top;
    const absW = elRect.width;
    const absH = elRect.height;

    const handleSize = 8;
    const positions = [
        { cursor: 'nw-resize', x: absX - handleSize / 2, y: absY - handleSize / 2, dx: -1, dy: -1 },
        { cursor: 'n-resize', x: absX + absW / 2 - handleSize / 2, y: absY - handleSize / 2, dx: 0, dy: -1 },
        { cursor: 'ne-resize', x: absX + absW - handleSize / 2, y: absY - handleSize / 2, dx: 1, dy: -1 },
        { cursor: 'w-resize', x: absX - handleSize / 2, y: absY + absH / 2 - handleSize / 2, dx: -1, dy: 0 },
        { cursor: 'e-resize', x: absX + absW - handleSize / 2, y: absY + absH / 2 - handleSize / 2, dx: 1, dy: 0 },
        { cursor: 'sw-resize', x: absX - handleSize / 2, y: absY + absH - handleSize / 2, dx: -1, dy: 1 },
        { cursor: 's-resize', x: absX + absW / 2 - handleSize / 2, y: absY + absH - handleSize / 2, dx: 0, dy: 1 },
        { cursor: 'se-resize', x: absX + absW - handleSize / 2, y: absY + absH - handleSize / 2, dx: 1, dy: 1 },
    ];

    positions.forEach(pos => {
        const handle = document.createElement('div');
        handle.className = 'resize-handle';
        handle.style.left = pos.x + 'px';
        handle.style.top = pos.y + 'px';
        handle.style.width = handleSize + 'px';
        handle.style.height = handleSize + 'px';
        handle.style.cursor = pos.cursor;
        handle.addEventListener('mousedown', (e) => onResizeMouseDown(e, pos.dx, pos.dy));
        canvas.appendChild(handle);
    });
}

function onResizeMouseDown(e, dx, dy) {
    e.stopPropagation();
    e.preventDefault();

    const el = EditorState.elements.find(x => x.id === EditorState.selectedId);
    if (!el) return;

    pushUndo();

    const startX = e.clientX;
    const startY = e.clientY;
    const startW = el.w;
    const startH = el.h;
    const startElX = el.x;
    const startElY = el.y;

    const onMove = (ev) => {
        const deltaX = ev.clientX - startX;
        const deltaY = ev.clientY - startY;

        let newW = startW;
        let newH = startH;
        let newX = startElX;
        let newY = startElY;

        if (dx === 1) newW = Math.max(20, startW + deltaX);
        if (dx === -1) { newW = Math.max(20, startW - deltaX); newX = startElX + (startW - newW); }
        if (dy === 1) newH = Math.max(20, startH + deltaY);
        if (dy === -1) { newH = Math.max(20, startH - deltaY); newY = startElY + (startH - newH); }

        if (EditorState.showGrid) {
            newW = Math.round(newW / 10) * 10 || 20;
            newH = Math.round(newH / 10) * 10 || 20;
            newX = Math.round(newX / 10) * 10;
            newY = Math.round(newY / 10) * 10;
        }

        el.w = newW;
        el.h = newH;
        el.x = newX;
        el.y = newY;

        renderCanvas();
    };

    const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        updatePropertiesPanel();
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
}

// ==================== PROPERTIES PANEL ====================
function updatePropertiesPanel() {
    const container = document.getElementById('propsContent');
    const el = EditorState.elements.find(x => x.id === EditorState.selectedId);

    if (!el) {
        container.className = 'props-empty';
        container.textContent = 'Select an element to edit its properties';
        return;
    }

    const isMod = isModifier(el.type);
    container.className = '';
    container.innerHTML = `
        <div class="prop-group">
            <label class="tool-label">Name</label>
            <input class="tool-input prop-input" data-prop="label" value="${escHtml(el.label)}">
        </div>
        <div class="prop-group">
            <label class="tool-label">Type</label>
            <div class="prop-type-badge">${el.type}</div>
        </div>
        ${!isMod ? `
        <div class="prop-group">
            <label class="tool-label">Position</label>
            <div class="prop-row-2">
                <div><label class="prop-mini-label">X</label><input class="tool-input prop-input" type="number" data-prop="x" value="${el.x}"></div>
                <div><label class="prop-mini-label">Y</label><input class="tool-input prop-input" type="number" data-prop="y" value="${el.y}"></div>
            </div>
        </div>
        <div class="prop-group">
            <label class="tool-label">Size</label>
            <div class="prop-row-2">
                <div><label class="prop-mini-label">W</label><input class="tool-input prop-input" type="number" data-prop="w" value="${el.w}"></div>
                <div><label class="prop-mini-label">H</label><input class="tool-input prop-input" type="number" data-prop="h" value="${el.h}"></div>
            </div>
        </div>
        <div class="prop-group">
            <label class="tool-label">Background</label>
            <div class="prop-color-row">
                <input type="color" class="prop-color-input" data-prop="backgroundColor"
                    value="${toHexColor(el.props.backgroundColor)}">
                <input class="tool-input prop-input" data-prop="backgroundColor"
                    value="${escHtml(el.props.backgroundColor || '#333333')}" style="flex:1">
            </div>
        </div>
        <div class="prop-group">
            <label class="tool-label">Border Radius</label>
            <input class="tool-input prop-input" type="number" data-prop="borderRadius" value="${el.props.borderRadius || 0}">
        </div>
        <div class="prop-group">
            <label class="tool-label">Border</label>
            <div class="prop-row-2">
                <div>
                    <label class="prop-mini-label">Width</label>
                    <input class="tool-input prop-input" type="number" data-prop="borderWidth" value="${el.props.borderWidth || 0}">
                </div>
                <div>
                    <label class="prop-mini-label">Color</label>
                    <input type="color" class="prop-color-input" data-prop="borderColor"
                        value="${toHexColor(el.props.borderColor)}">
                </div>
            </div>
        </div>
        ` : ''}
        ${TEXT_TYPES.includes(el.type) ? `
        <div class="prop-group">
            <label class="tool-label">Text</label>
            <input class="tool-input prop-input" data-prop="text" value="${escHtml(el.props.text || '')}">
        </div>
        <div class="prop-group">
            <label class="tool-label">Text Color</label>
            <div class="prop-color-row">
                <input type="color" class="prop-color-input" data-prop="textColor"
                    value="${toHexColor(el.props.textColor)}">
                <input class="tool-input prop-input" data-prop="textColor"
                    value="${escHtml(el.props.textColor || '#ffffff')}" style="flex:1">
            </div>
        </div>
        <div class="prop-group">
            <label class="tool-label">Text Size</label>
            <input class="tool-input prop-input" type="number" data-prop="textSize" value="${el.props.textSize || 14}">
        </div>
        <div class="prop-group">
            <label class="tool-label">Font Weight</label>
            <select class="tool-input prop-input" data-prop="fontWeight">
                <option value="normal" ${(el.props.fontWeight || 'normal') === 'normal' ? 'selected' : ''}>Normal</option>
                <option value="bold" ${el.props.fontWeight === 'bold' ? 'selected' : ''}>Bold</option>
            </select>
        </div>
        ` : ''}
        ${el.type === 'TextBox' ? `
        <div class="prop-group">
            <label class="tool-label">Placeholder Color</label>
            <div class="prop-color-row">
                <input type="color" class="prop-color-input" data-prop="placeholderColor"
                    value="${toHexColor(el.props.placeholderColor)}">
                <input class="tool-input prop-input" data-prop="placeholderColor"
                    value="${escHtml(el.props.placeholderColor || '#555555')}" style="flex:1">
            </div>
        </div>
        <div class="prop-group">
            <label class="tool-label">Clear On Focus</label>
            <select class="tool-input prop-input" data-prop="clearTextOnFocus">
                <option value="true" ${el.props.clearTextOnFocus ? 'selected' : ''}>Yes</option>
                <option value="false" ${!el.props.clearTextOnFocus ? 'selected' : ''}>No</option>
            </select>
        </div>
        ` : ''}
        ${IMAGE_TYPES.includes(el.type) ? `
        <div class="prop-group">
            <label class="tool-label">Image Asset ID</label>
            <input class="tool-input prop-input" data-prop="image" value="${escHtml(el.props.image || '')}" placeholder="rbxassetid://...">
        </div>
        ` : ''}
        ${el.type === 'ScrollingFrame' ? `
        <div class="prop-group">
            <label class="tool-label">Canvas Height</label>
            <input class="tool-input prop-input" type="number" data-prop="canvasHeight" value="${el.props.canvasHeight || 400}">
        </div>
        <div class="prop-group">
            <label class="tool-label">Scrollbar Color</label>
            <div class="prop-color-row">
                <input type="color" class="prop-color-input" data-prop="scrollBarColor"
                    value="${toHexColor(el.props.scrollBarColor)}">
                <input class="tool-input prop-input" data-prop="scrollBarColor"
                    value="${escHtml(el.props.scrollBarColor || '#6c5ce7')}" style="flex:1">
            </div>
        </div>
        <div class="prop-group">
            <label class="tool-label">Scrollbar Thickness</label>
            <input class="tool-input prop-input" type="number" data-prop="scrollBarThickness" value="${el.props.scrollBarThickness || 6}">
        </div>
        ` : ''}
        ${el.type === 'CanvasGroup' ? `
        <div class="prop-group">
            <label class="tool-label">Group Transparency</label>
            <input class="tool-input prop-input" type="number" data-prop="groupTransparency" value="${el.props.groupTransparency || 0}" min="0" max="1" step="0.1">
        </div>
        ` : ''}
        ${el.type === 'VideoFrame' ? `
        <div class="prop-group">
            <label class="tool-label">Video Asset ID</label>
            <input class="tool-input prop-input" data-prop="video" value="${escHtml(el.props.video || '')}" placeholder="rbxassetid://...">
        </div>
        <div class="prop-group">
            <label class="tool-label">Looped</label>
            <select class="tool-input prop-input" data-prop="looped">
                <option value="true" ${el.props.looped ? 'selected' : ''}>Yes</option>
                <option value="false" ${!el.props.looped ? 'selected' : ''}>No</option>
            </select>
        </div>
        ` : ''}
        ${buildModifierProps(el)}
    `;

    // Attach change listeners
    container.querySelectorAll('.prop-input').forEach(input => {
        input.addEventListener('input', (e) => onPropChange(e));
        input.addEventListener('change', (e) => onPropChange(e));
    });
    container.querySelectorAll('.prop-color-input').forEach(input => {
        input.addEventListener('input', (e) => onColorPropChange(e));
    });
}

function buildModifierProps(el) {
    if (!isModifier(el.type)) return '';
    const p = el.props;
    switch (el.type) {
        case 'UICorner': return `
            <div class="prop-group"><label class="tool-label">Corner Radius</label>
            <input class="tool-input prop-input" type="number" data-prop="cornerRadius" value="${p.cornerRadius || 0}"></div>`;
        case 'UIStroke': return `
            <div class="prop-group"><label class="tool-label">Stroke Color</label>
            <div class="prop-color-row"><input type="color" class="prop-color-input" data-prop="strokeColor" value="${toHexColor(p.strokeColor)}">
            <input class="tool-input prop-input" data-prop="strokeColor" value="${escHtml(p.strokeColor || '#6c5ce7')}" style="flex:1"></div></div>
            <div class="prop-group"><label class="tool-label">Thickness</label>
            <input class="tool-input prop-input" type="number" data-prop="strokeThickness" value="${p.strokeThickness || 1}"></div>
            <div class="prop-group"><label class="tool-label">Transparency</label>
            <input class="tool-input prop-input" type="number" data-prop="strokeTransparency" value="${p.strokeTransparency || 0}" min="0" max="1" step="0.1"></div>
            <div class="prop-group"><label class="tool-label">Apply Mode</label>
            <select class="tool-input prop-input" data-prop="applyStrokeMode">
                <option value="Contextual" ${p.applyStrokeMode === 'Contextual' ? 'selected' : ''}>Contextual</option>
                <option value="Border" ${p.applyStrokeMode === 'Border' ? 'selected' : ''}>Border</option>
            </select></div>`;
        case 'UIGradient': return `
            <div class="prop-group"><label class="tool-label">Color 1</label>
            <div class="prop-color-row"><input type="color" class="prop-color-input" data-prop="gradientColor1" value="${toHexColor(p.gradientColor1)}">
            <input class="tool-input prop-input" data-prop="gradientColor1" value="${escHtml(p.gradientColor1 || '#6c5ce7')}" style="flex:1"></div></div>
            <div class="prop-group"><label class="tool-label">Color 2</label>
            <div class="prop-color-row"><input type="color" class="prop-color-input" data-prop="gradientColor2" value="${toHexColor(p.gradientColor2)}">
            <input class="tool-input prop-input" data-prop="gradientColor2" value="${escHtml(p.gradientColor2 || '#00cec9')}" style="flex:1"></div></div>
            <div class="prop-group"><label class="tool-label">Rotation</label>
            <input class="tool-input prop-input" type="number" data-prop="gradientRotation" value="${p.gradientRotation || 0}" min="0" max="360"></div>`;
        case 'UIPadding': return `
            <div class="prop-group"><label class="tool-label">Padding</label>
            <div class="prop-row-2">
                <div><label class="prop-mini-label">Top</label><input class="tool-input prop-input" type="number" data-prop="paddingTop" value="${p.paddingTop || 0}"></div>
                <div><label class="prop-mini-label">Bottom</label><input class="tool-input prop-input" type="number" data-prop="paddingBottom" value="${p.paddingBottom || 0}"></div>
            </div>
            <div class="prop-row-2" style="margin-top:0.3rem">
                <div><label class="prop-mini-label">Left</label><input class="tool-input prop-input" type="number" data-prop="paddingLeft" value="${p.paddingLeft || 0}"></div>
                <div><label class="prop-mini-label">Right</label><input class="tool-input prop-input" type="number" data-prop="paddingRight" value="${p.paddingRight || 0}"></div>
            </div></div>`;
        case 'UIListLayout': return `
            <div class="prop-group"><label class="tool-label">Direction</label>
            <select class="tool-input prop-input" data-prop="layoutDirection">
                <option value="Vertical" ${p.layoutDirection === 'Vertical' ? 'selected' : ''}>Vertical</option>
                <option value="Horizontal" ${p.layoutDirection === 'Horizontal' ? 'selected' : ''}>Horizontal</option>
            </select></div>
            <div class="prop-group"><label class="tool-label">Padding</label>
            <input class="tool-input prop-input" type="number" data-prop="layoutPadding" value="${p.layoutPadding || 0}"></div>
            <div class="prop-group"><label class="tool-label">H Alignment</label>
            <select class="tool-input prop-input" data-prop="horizontalAlignment">
                <option value="Left" ${p.horizontalAlignment === 'Left' ? 'selected' : ''}>Left</option>
                <option value="Center" ${p.horizontalAlignment === 'Center' ? 'selected' : ''}>Center</option>
                <option value="Right" ${p.horizontalAlignment === 'Right' ? 'selected' : ''}>Right</option>
            </select></div>
            <div class="prop-group"><label class="tool-label">Sort Order</label>
            <select class="tool-input prop-input" data-prop="sortOrder">
                <option value="LayoutOrder" ${p.sortOrder === 'LayoutOrder' ? 'selected' : ''}>LayoutOrder</option>
                <option value="Name" ${p.sortOrder === 'Name' ? 'selected' : ''}>Name</option>
            </select></div>`;
        case 'UIGridLayout': return `
            <div class="prop-group"><label class="tool-label">Cell Size</label>
            <div class="prop-row-2">
                <div><label class="prop-mini-label">W</label><input class="tool-input prop-input" type="number" data-prop="cellSizeX" value="${p.cellSizeX || 50}"></div>
                <div><label class="prop-mini-label">H</label><input class="tool-input prop-input" type="number" data-prop="cellSizeY" value="${p.cellSizeY || 50}"></div>
            </div></div>
            <div class="prop-group"><label class="tool-label">Cell Padding</label>
            <input class="tool-input prop-input" type="number" data-prop="cellPadding" value="${p.cellPadding || 5}"></div>
            <div class="prop-group"><label class="tool-label">Fill Direction</label>
            <select class="tool-input prop-input" data-prop="fillDirection">
                <option value="Horizontal" ${p.fillDirection === 'Horizontal' ? 'selected' : ''}>Horizontal</option>
                <option value="Vertical" ${p.fillDirection === 'Vertical' ? 'selected' : ''}>Vertical</option>
            </select></div>
            <div class="prop-group"><label class="tool-label">Sort Order</label>
            <select class="tool-input prop-input" data-prop="sortOrder">
                <option value="LayoutOrder" ${p.sortOrder === 'LayoutOrder' ? 'selected' : ''}>LayoutOrder</option>
                <option value="Name" ${p.sortOrder === 'Name' ? 'selected' : ''}>Name</option>
            </select></div>`;
        case 'UIAspectRatioConstraint': return `
            <div class="prop-group"><label class="tool-label">Aspect Ratio</label>
            <input class="tool-input prop-input" type="number" data-prop="aspectRatio" value="${p.aspectRatio || 1}" step="0.1"></div>
            <div class="prop-group"><label class="tool-label">Aspect Type</label>
            <select class="tool-input prop-input" data-prop="aspectType">
                <option value="FitWithinMaxSize" ${p.aspectType === 'FitWithinMaxSize' ? 'selected' : ''}>FitWithinMaxSize</option>
                <option value="ScaleWithParentSize" ${p.aspectType === 'ScaleWithParentSize' ? 'selected' : ''}>ScaleWithParentSize</option>
            </select></div>
            <div class="prop-group"><label class="tool-label">Dominant Axis</label>
            <select class="tool-input prop-input" data-prop="dominantAxis">
                <option value="Width" ${p.dominantAxis === 'Width' ? 'selected' : ''}>Width</option>
                <option value="Height" ${p.dominantAxis === 'Height' ? 'selected' : ''}>Height</option>
            </select></div>`;
        case 'UISizeConstraint': return `
            <div class="prop-group"><label class="tool-label">Min Size</label>
            <div class="prop-row-2">
                <div><label class="prop-mini-label">W</label><input class="tool-input prop-input" type="number" data-prop="minSizeX" value="${p.minSizeX || 0}"></div>
                <div><label class="prop-mini-label">H</label><input class="tool-input prop-input" type="number" data-prop="minSizeY" value="${p.minSizeY || 0}"></div>
            </div></div>
            <div class="prop-group"><label class="tool-label">Max Size</label>
            <div class="prop-row-2">
                <div><label class="prop-mini-label">W</label><input class="tool-input prop-input" type="number" data-prop="maxSizeX" value="${p.maxSizeX || 9999}"></div>
                <div><label class="prop-mini-label">H</label><input class="tool-input prop-input" type="number" data-prop="maxSizeY" value="${p.maxSizeY || 9999}"></div>
            </div></div>`;
        case 'UIScale': return `
            <div class="prop-group"><label class="tool-label">Scale</label>
            <input class="tool-input prop-input" type="number" data-prop="scale" value="${p.scale || 1}" step="0.1" min="0.1"></div>`;
        case 'UIFlexItem': return `
            <div class="prop-group"><label class="tool-label">Flex Mode</label>
            <select class="tool-input prop-input" data-prop="flexMode">
                <option value="None" ${p.flexMode === 'None' ? 'selected' : ''}>None</option>
                <option value="Grow" ${p.flexMode === 'Grow' ? 'selected' : ''}>Grow</option>
                <option value="Shrink" ${p.flexMode === 'Shrink' ? 'selected' : ''}>Shrink</option>
                <option value="Fill" ${p.flexMode === 'Fill' ? 'selected' : ''}>Fill</option>
                <option value="Custom" ${p.flexMode === 'Custom' ? 'selected' : ''}>Custom</option>
            </select></div>
            <div class="prop-group"><label class="tool-label">Grow Ratio</label>
            <input class="tool-input prop-input" type="number" data-prop="growRatio" value="${p.growRatio || 0}" step="0.1"></div>
            <div class="prop-group"><label class="tool-label">Shrink Ratio</label>
            <input class="tool-input prop-input" type="number" data-prop="shrinkRatio" value="${p.shrinkRatio || 0}" step="0.1"></div>`;
        default: return '';
    }
}

function onPropChange(e) {
    const el = EditorState.elements.find(x => x.id === EditorState.selectedId);
    if (!el) return;

    const prop = e.target.dataset.prop;
    let val = e.target.value;

    pushUndo();

    const intProps = ['x', 'y', 'w', 'h'];
    const intPropValues = ['borderRadius', 'borderWidth', 'textSize', 'cornerRadius', 'strokeThickness',
        'gradientRotation', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight',
        'layoutPadding', 'cellSizeX', 'cellSizeY', 'cellPadding', 'minSizeX', 'minSizeY',
        'maxSizeX', 'maxSizeY', 'canvasHeight', 'scrollBarThickness'];
    const floatProps = ['strokeTransparency', 'gradientTransparency', 'aspectRatio', 'scale',
        'growRatio', 'shrinkRatio', 'groupTransparency'];
    const boolProps = ['clearTextOnFocus', 'looped', 'playing'];

    if (intProps.includes(prop)) {
        el[prop] = parseInt(val) || 0;
    } else if (prop === 'label') {
        el.label = val;
        renderLayers();
    } else if (intPropValues.includes(prop)) {
        el.props[prop] = parseInt(val) || 0;
    } else if (floatProps.includes(prop)) {
        el.props[prop] = parseFloat(val) || 0;
    } else if (boolProps.includes(prop)) {
        el.props[prop] = val === 'true';
    } else {
        el.props[prop] = val;
    }

    renderCanvas();
}

function onColorPropChange(e) {
    const el = EditorState.elements.find(x => x.id === EditorState.selectedId);
    if (!el) return;
    const prop = e.target.dataset.prop;

    pushUndo();
    el.props[prop] = e.target.value;

    // Also update the text input next to it
    const textInput = e.target.parentElement.querySelector('.prop-input[data-prop="' + prop + '"]');
    if (textInput) textInput.value = e.target.value;

    renderCanvas();
}

function toHexColor(color) {
    if (!color || color === 'transparent' || color.startsWith('rgba')) return '#333333';
    if (color.startsWith('#') && color.length === 7) return color;
    if (color.startsWith('#') && color.length === 4) {
        return '#' + color[1] + color[1] + color[2] + color[2] + color[3] + color[3];
    }
    return '#333333';
}

function escHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ==================== LAYERS ====================
function renderLayers() {
    const list = document.getElementById('layerList');
    list.innerHTML = '';

    // Show root elements and their children in tree order
    const rootEls = EditorState.elements.filter(e => !e.parent);
    rootEls.forEach(el => renderLayerItem(el, list, 0));
}

function renderLayerItem(el, container, depth) {
    const item = document.createElement('div');
    item.className = 'layer-item' + (el.id === EditorState.selectedId ? ' active' : '');
    item.style.paddingLeft = (8 + depth * 16) + 'px';
    item.innerHTML = `<span class="layer-type">${typeIcon(el.type)}</span><span class="layer-name">${escHtml(el.label)}</span>`;
    item.addEventListener('click', () => selectElement(el.id));
    container.appendChild(item);

    const children = EditorState.elements.filter(c => c.parent === el.id);
    children.forEach(child => renderLayerItem(child, container, depth + 1));
}

function typeIcon(type) {
    switch (type) {
        case 'Frame': return '&#9634;';
        case 'TextLabel': return 'T';
        case 'TextButton': return '&#9744;';
        case 'TextBox': return '&#9998;';
        case 'ImageLabel': return '&#9724;';
        case 'ImageButton': return '&#9745;';
        case 'ScrollingFrame': return '&#8661;';
        case 'ViewportFrame': return '&#9635;';
        case 'CanvasGroup': return '&#9633;';
        case 'VideoFrame': return '&#9654;';
        case 'UICorner': return '&#9711;';
        case 'UIStroke': return '&#9633;';
        case 'UIGradient': return '&#9680;';
        case 'UIPadding': return '&#8703;';
        case 'UIListLayout': return '&#9776;';
        case 'UIGridLayout': return '&#9638;';
        case 'UIAspectRatioConstraint': return '&#8596;';
        case 'UISizeConstraint': return '&#8697;';
        case 'UIScale': return '&#8593;';
        case 'UIFlexItem': return '&#8651;';
        default: return '?';
    }
}

// ==================== ADD ELEMENT ====================
function addElement(type) {
    pushUndo();

    const id = genId();
    const defaults = {
        Frame: { w: 100, h: 80, props: { backgroundColor: '#2d2d44', borderRadius: 8, borderColor: '#444466', borderWidth: 1 } },
        TextLabel: { w: 120, h: 30, props: { backgroundColor: 'transparent', text: 'Label', textColor: '#ffffff', textSize: 14 } },
        TextButton: { w: 120, h: 40, props: { backgroundColor: '#6c5ce7', borderRadius: 8, text: 'Button', textColor: '#ffffff', textSize: 14, fontWeight: 'bold' } },
        TextBox: { w: 150, h: 36, props: { backgroundColor: '#1a1a2e', borderRadius: 6, borderColor: '#555555', borderWidth: 1, text: 'Enter text...', textColor: '#aaaaaa', textSize: 14, placeholderColor: '#555555', clearTextOnFocus: true } },
        ImageLabel: { w: 80, h: 80, props: { backgroundColor: '#3d3d5c', borderRadius: 8, image: '' } },
        ImageButton: { w: 80, h: 80, props: { backgroundColor: '#3d3d5c', borderRadius: 8, image: '' } },
        ScrollingFrame: { w: 200, h: 200, props: { backgroundColor: '#1a1a2e', borderRadius: 8, borderColor: '#333355', borderWidth: 1, canvasHeight: 400, scrollBarColor: '#6c5ce7', scrollBarThickness: 6 } },
        ViewportFrame: { w: 160, h: 160, props: { backgroundColor: '#0a0a1a', borderRadius: 8, borderColor: '#333355', borderWidth: 1 } },
        CanvasGroup: { w: 200, h: 150, props: { backgroundColor: 'transparent', groupTransparency: 0 } },
        VideoFrame: { w: 200, h: 120, props: { backgroundColor: '#111111', borderRadius: 8, video: '', looped: false, playing: false } },
    };
    const def = defaults[type];

    EditorState.elements.push({
        id,
        type,
        label: type + '_' + id.split('-')[1],
        x: Math.round((EditorState.canvasSize.w - def.w) / 2 / 10) * 10,
        y: Math.round((EditorState.canvasSize.h - def.h) / 2 / 10) * 10,
        w: def.w,
        h: def.h,
        props: { ...def.props },
        parent: null
    });

    EditorState.selectedId = id;
    renderCanvas();
    renderLayers();
    updatePropertiesPanel();
}

// ==================== ADD MODIFIER ====================
function addModifier(type) {
    // Modifiers must be added as children of the selected element (or if none, show alert)
    const parentId = EditorState.selectedId;
    if (!parentId) {
        alert('Select a GUI element first, then add a modifier to it.');
        return;
    }
    const parentEl = EditorState.elements.find(x => x.id === parentId);
    if (!parentEl || isModifier(parentEl.type)) {
        alert('Modifiers can only be added to GUI elements, not to other modifiers.');
        return;
    }

    // Check if parent already has this modifier type
    const existing = EditorState.elements.find(e => e.parent === parentId && e.type === type);
    if (existing) {
        alert(`This element already has a ${type}. Select it in the layers to edit it.`);
        return;
    }

    pushUndo();
    const id = genId();

    const modifierDefaults = {
        UICorner: { props: { cornerRadius: 8 } },
        UIStroke: { props: { strokeColor: '#6c5ce7', strokeThickness: 2, strokeTransparency: 0, applyStrokeMode: 'Contextual' } },
        UIGradient: { props: { gradientColor1: '#6c5ce7', gradientColor2: '#00cec9', gradientRotation: 0, gradientTransparency: 0 } },
        UIPadding: { props: { paddingTop: 0, paddingBottom: 0, paddingLeft: 0, paddingRight: 0 } },
        UIListLayout: { props: { layoutDirection: 'Vertical', layoutPadding: 5, horizontalAlignment: 'Center', verticalAlignment: 'Top', sortOrder: 'LayoutOrder' } },
        UIGridLayout: { props: { cellSizeX: 50, cellSizeY: 50, cellPadding: 5, sortOrder: 'LayoutOrder', fillDirection: 'Horizontal' } },
        UIAspectRatioConstraint: { props: { aspectRatio: 1, aspectType: 'FitWithinMaxSize', dominantAxis: 'Width' } },
        UISizeConstraint: { props: { minSizeX: 0, minSizeY: 0, maxSizeX: 9999, maxSizeY: 9999 } },
        UIScale: { props: { scale: 1 } },
        UIFlexItem: { props: { flexMode: 'Fill', growRatio: 1, shrinkRatio: 0, itemLineAlignment: 'Automatic' } },
    };

    const def = modifierDefaults[type];

    EditorState.elements.push({
        id,
        type,
        label: type,
        x: 0, y: 0,
        w: 60, h: 18,
        props: { ...def.props },
        parent: parentId
    });

    EditorState.selectedId = id;
    renderCanvas();
    renderLayers();
    updatePropertiesPanel();
}

// ==================== DELETE / DUPLICATE ====================
function deleteSelected() {
    if (!EditorState.selectedId) return;
    pushUndo();

    // Delete element and all its descendants
    const toDelete = new Set();
    function collectDescendants(id) {
        toDelete.add(id);
        EditorState.elements.filter(e => e.parent === id).forEach(e => collectDescendants(e.id));
    }
    collectDescendants(EditorState.selectedId);

    EditorState.elements = EditorState.elements.filter(e => !toDelete.has(e.id));
    EditorState.selectedId = null;
    renderCanvas();
    renderLayers();
    updatePropertiesPanel();
}

function duplicateSelected() {
    if (!EditorState.selectedId) return;
    const el = EditorState.elements.find(x => x.id === EditorState.selectedId);
    if (!el) return;

    pushUndo();

    const newId = genId();
    EditorState.elements.push({
        id: newId,
        type: el.type,
        label: el.label + '_copy',
        x: el.x + 20,
        y: el.y + 20,
        w: el.w,
        h: el.h,
        props: { ...el.props },
        parent: el.parent
    });

    EditorState.selectedId = newId;
    renderCanvas();
    renderLayers();
    updatePropertiesPanel();
}

// ==================== UNDO / REDO ====================
function pushUndo() {
    EditorState.undoStack.push(JSON.stringify(EditorState.elements));
    EditorState.redoStack = [];
    // Limit stack
    if (EditorState.undoStack.length > 50) EditorState.undoStack.shift();
}

function editorUndo() {
    if (EditorState.undoStack.length === 0) return;
    EditorState.redoStack.push(JSON.stringify(EditorState.elements));
    EditorState.elements = JSON.parse(EditorState.undoStack.pop());
    EditorState.selectedId = null;
    renderCanvas();
    renderLayers();
    updatePropertiesPanel();
}

function editorRedo() {
    if (EditorState.redoStack.length === 0) return;
    EditorState.undoStack.push(JSON.stringify(EditorState.elements));
    EditorState.elements = JSON.parse(EditorState.redoStack.pop());
    EditorState.selectedId = null;
    renderCanvas();
    renderLayers();
    updatePropertiesPanel();
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (e.ctrlKey && e.key === 'z') { e.preventDefault(); editorUndo(); }
    if (e.ctrlKey && e.key === 'y') { e.preventDefault(); editorRedo(); }
    if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelected(); }
});

// ==================== GRID ====================
function toggleGrid() {
    EditorState.showGrid = !EditorState.showGrid;
    const btn = document.getElementById('gridToggle');
    btn.textContent = 'Grid: ' + (EditorState.showGrid ? 'On' : 'Off');
    const canvas = document.getElementById('designCanvas');
    canvas.classList.toggle('no-grid', !EditorState.showGrid);
}

// ==================== LUA CODE GENERATION ====================
function generateLua() {
    const preview = document.getElementById('luaPreview');
    if (EditorState.elements.length === 0) {
        document.getElementById('luaCodeBlock').textContent = '-- No elements to generate code for.\n-- Add elements or load a template first.';
        preview.style.display = 'block';
        return;
    }

    const rootEls = EditorState.elements.filter(e => !e.parent);
    let lines = [];
    lines.push('-- Generated by Game-Hub Design Studio');
    lines.push('-- Paste this into a LocalScript inside StarterPlayerScripts\n');
    lines.push('local Players = game:GetService("Players")');
    lines.push('local player = Players.LocalPlayer');
    lines.push('local playerGui = player:WaitForChild("PlayerGui")\n');
    lines.push('local screenGui = Instance.new("ScreenGui")');
    lines.push('screenGui.Name = "GeneratedUI"');
    lines.push('screenGui.ResetOnSpawn = false');
    lines.push('screenGui.Parent = playerGui\n');

    rootEls.forEach(el => {
        buildLuaLines(el, 'screenGui', lines);
    });

    if (EditorState.presetCode) {
        lines.push('\n-- ==================== FUNCTIONALITY ====================');
        lines.push(EditorState.presetCode);
    }

    document.getElementById('luaCodeBlock').textContent = lines.join('\n');
    preview.style.display = 'block';
}

function getLuaCode() {
    if (EditorState.elements.length === 0) return '-- No elements';
    const rootEls = EditorState.elements.filter(e => !e.parent);
    let lines = [];
    lines.push('-- Generated by Game-Hub Design Studio');
    lines.push('-- Paste this into a LocalScript inside StarterPlayerScripts\n');
    lines.push('local Players = game:GetService("Players")');
    lines.push('local player = Players.LocalPlayer');
    lines.push('local playerGui = player:WaitForChild("PlayerGui")\n');
    lines.push('local screenGui = Instance.new("ScreenGui")');
    lines.push('screenGui.Name = "GeneratedUI"');
    lines.push('screenGui.ResetOnSpawn = false');
    lines.push('screenGui.Parent = playerGui\n');
    rootEls.forEach(el => buildLuaLines(el, 'screenGui', lines));
    if (EditorState.presetCode) {
        lines.push('\n-- ==================== FUNCTIONALITY ====================');
        lines.push(EditorState.presetCode);
    }
    return lines.join('\n');
}

function buildLuaLines(el, parentVar, lines) {
    const varName = sanitizeVarName(el.label);

    lines.push(`local ${varName} = Instance.new("${el.type}")`);
    lines.push(`${varName}.Name = "${escLua(el.label)}"`);

    // Modifiers don't have Position/Size
    if (isModifier(el.type)) {
        buildModifierLua(el, varName, parentVar, lines);
        return;
    }

    lines.push(`${varName}.Position = UDim2.new(0, ${el.x}, 0, ${el.y})`);
    lines.push(`${varName}.Size = UDim2.new(0, ${el.w}, 0, ${el.h})`);

    // Background
    if (el.props.backgroundColor && el.props.backgroundColor !== 'transparent' && !el.props.backgroundColor.startsWith('rgba')) {
        const rgb = hexToRgb(el.props.backgroundColor);
        if (rgb) {
            lines.push(`${varName}.BackgroundColor3 = Color3.fromRGB(${rgb.r}, ${rgb.g}, ${rgb.b})`);
        }
    } else {
        lines.push(`${varName}.BackgroundTransparency = 1`);
    }

    // Border
    if (el.props.borderWidth && el.props.borderWidth > 0) {
        lines.push(`${varName}.BorderSizePixel = ${el.props.borderWidth}`);
        if (el.props.borderColor) {
            const brgb = hexToRgb(el.props.borderColor);
            if (brgb) {
                lines.push(`${varName}.BorderColor3 = Color3.fromRGB(${brgb.r}, ${brgb.g}, ${brgb.b})`);
            }
        }
    } else {
        lines.push(`${varName}.BorderSizePixel = 0`);
    }

    // Border Radius (auto UICorner from the borderRadius prop on GUI elements)
    if (el.props.borderRadius && el.props.borderRadius > 0) {
        // Only add auto-corner if there's no explicit UICorner child
        const hasUICorner = EditorState.elements.some(c => c.parent === el.id && c.type === 'UICorner');
        if (!hasUICorner) {
            lines.push(`local ${varName}Corner = Instance.new("UICorner")`);
            lines.push(`${varName}Corner.CornerRadius = UDim.new(0, ${el.props.borderRadius})`);
            lines.push(`${varName}Corner.Parent = ${varName}`);
        }
    }

    // Text properties (TextLabel, TextButton, TextBox)
    if (TEXT_TYPES.includes(el.type)) {
        lines.push(`${varName}.Text = "${escLua(el.props.text || '')}"`);
        if (el.props.textColor) {
            const trgb = hexToRgb(el.props.textColor);
            if (trgb) {
                lines.push(`${varName}.TextColor3 = Color3.fromRGB(${trgb.r}, ${trgb.g}, ${trgb.b})`);
            }
        }
        lines.push(`${varName}.TextSize = ${el.props.textSize || 14}`);
        lines.push(`${varName}.Font = Enum.Font.${el.props.fontWeight === 'bold' ? 'GothamBold' : 'Gotham'}`);
        if (el.type === 'TextLabel') {
            lines.push(`${varName}.BackgroundTransparency = ${(!el.props.backgroundColor || el.props.backgroundColor === 'transparent') ? 1 : 0}`);
        }
    }

    // TextBox specific
    if (el.type === 'TextBox') {
        lines.push(`${varName}.PlaceholderText = "${escLua(el.props.text || 'Enter text...')}"`);
        if (el.props.placeholderColor) {
            const prgb = hexToRgb(el.props.placeholderColor);
            if (prgb) {
                lines.push(`${varName}.PlaceholderColor3 = Color3.fromRGB(${prgb.r}, ${prgb.g}, ${prgb.b})`);
            }
        }
        lines.push(`${varName}.ClearTextOnFocus = ${el.props.clearTextOnFocus ? 'true' : 'false'}`);
    }

    // Image elements
    if (IMAGE_TYPES.includes(el.type)) {
        lines.push(`${varName}.Image = "${escLua(el.props.image || '')}" -- Set your asset ID`);
    }

    // ScrollingFrame
    if (el.type === 'ScrollingFrame') {
        lines.push(`${varName}.CanvasSize = UDim2.new(0, 0, 0, ${el.props.canvasHeight || 400})`);
        if (el.props.scrollBarColor) {
            const srgb = hexToRgb(el.props.scrollBarColor);
            if (srgb) {
                lines.push(`${varName}.ScrollBarImageColor3 = Color3.fromRGB(${srgb.r}, ${srgb.g}, ${srgb.b})`);
            }
        }
        lines.push(`${varName}.ScrollBarThickness = ${el.props.scrollBarThickness || 6}`);
    }

    // CanvasGroup
    if (el.type === 'CanvasGroup') {
        lines.push(`${varName}.GroupTransparency = ${el.props.groupTransparency || 0}`);
    }

    // VideoFrame
    if (el.type === 'VideoFrame') {
        lines.push(`${varName}.Video = "${escLua(el.props.video || '')}" -- Set your asset ID`);
        lines.push(`${varName}.Looped = ${el.props.looped ? 'true' : 'false'}`);
    }

    lines.push(`${varName}.Parent = ${parentVar}\n`);

    // Children
    const children = EditorState.elements.filter(c => c.parent === el.id);
    children.forEach(child => {
        buildLuaLines(child, varName, lines);
    });
}

function buildModifierLua(el, varName, parentVar, lines) {
    const p = el.props;

    switch (el.type) {
        case 'UICorner':
            lines.push(`${varName}.CornerRadius = UDim.new(0, ${p.cornerRadius || 8})`);
            break;
        case 'UIStroke':
            if (p.strokeColor) {
                const rgb = hexToRgb(p.strokeColor);
                if (rgb) lines.push(`${varName}.Color = Color3.fromRGB(${rgb.r}, ${rgb.g}, ${rgb.b})`);
            }
            lines.push(`${varName}.Thickness = ${p.strokeThickness || 1}`);
            if (p.strokeTransparency) lines.push(`${varName}.Transparency = ${p.strokeTransparency}`);
            lines.push(`${varName}.ApplyStrokeMode = Enum.ApplyStrokeMode.${p.applyStrokeMode || 'Contextual'}`);
            break;
        case 'UIGradient': {
            const c1 = hexToRgb(p.gradientColor1);
            const c2 = hexToRgb(p.gradientColor2);
            if (c1 && c2) {
                lines.push(`${varName}.Color = ColorSequence.new(Color3.fromRGB(${c1.r}, ${c1.g}, ${c1.b}), Color3.fromRGB(${c2.r}, ${c2.g}, ${c2.b}))`);
            }
            lines.push(`${varName}.Rotation = ${p.gradientRotation || 0}`);
            break;
        }
        case 'UIPadding':
            lines.push(`${varName}.PaddingTop = UDim.new(0, ${p.paddingTop || 0})`);
            lines.push(`${varName}.PaddingBottom = UDim.new(0, ${p.paddingBottom || 0})`);
            lines.push(`${varName}.PaddingLeft = UDim.new(0, ${p.paddingLeft || 0})`);
            lines.push(`${varName}.PaddingRight = UDim.new(0, ${p.paddingRight || 0})`);
            break;
        case 'UIListLayout':
            lines.push(`${varName}.FillDirection = Enum.FillDirection.${p.layoutDirection || 'Vertical'}`);
            lines.push(`${varName}.Padding = UDim.new(0, ${p.layoutPadding || 0})`);
            lines.push(`${varName}.HorizontalAlignment = Enum.HorizontalAlignment.${p.horizontalAlignment || 'Center'}`);
            lines.push(`${varName}.SortOrder = Enum.SortOrder.${p.sortOrder || 'LayoutOrder'}`);
            break;
        case 'UIGridLayout':
            lines.push(`${varName}.CellSize = UDim2.new(0, ${p.cellSizeX || 50}, 0, ${p.cellSizeY || 50})`);
            lines.push(`${varName}.CellPadding = UDim2.new(0, ${p.cellPadding || 5}, 0, ${p.cellPadding || 5})`);
            lines.push(`${varName}.FillDirection = Enum.FillDirection.${p.fillDirection || 'Horizontal'}`);
            lines.push(`${varName}.SortOrder = Enum.SortOrder.${p.sortOrder || 'LayoutOrder'}`);
            break;
        case 'UIAspectRatioConstraint':
            lines.push(`${varName}.AspectRatio = ${p.aspectRatio || 1}`);
            lines.push(`${varName}.AspectType = Enum.AspectType.${p.aspectType || 'FitWithinMaxSize'}`);
            lines.push(`${varName}.DominantAxis = Enum.DominantAxis.${p.dominantAxis || 'Width'}`);
            break;
        case 'UISizeConstraint':
            lines.push(`${varName}.MinSize = Vector2.new(${p.minSizeX || 0}, ${p.minSizeY || 0})`);
            lines.push(`${varName}.MaxSize = Vector2.new(${p.maxSizeX || 9999}, ${p.maxSizeY || 9999})`);
            break;
        case 'UIScale':
            lines.push(`${varName}.Scale = ${p.scale || 1}`);
            break;
        case 'UIFlexItem':
            lines.push(`${varName}.FlexMode = Enum.UIFlexMode.${p.flexMode || 'None'}`);
            lines.push(`${varName}.GrowRatio = ${p.growRatio || 0}`);
            lines.push(`${varName}.ShrinkRatio = ${p.shrinkRatio || 0}`);
            break;
    }

    lines.push(`${varName}.Parent = ${parentVar}\n`);
}

function sanitizeVarName(label) {
    let name = label.replace(/[^a-zA-Z0-9_]/g, '');
    if (!name || /^\d/.test(name)) name = 'element' + name;
    // camelCase
    return name.charAt(0).toLowerCase() + name.slice(1);
}

function escLua(str) {
    return String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

function hexToRgb(hex) {
    if (!hex || !hex.startsWith('#')) return null;
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    if (hex.length !== 6) return null;
    return {
        r: parseInt(hex.substring(0, 2), 16),
        g: parseInt(hex.substring(2, 4), 16),
        b: parseInt(hex.substring(4, 6), 16)
    };
}

function copyCode() {
    const code = document.getElementById('luaCodeBlock').textContent;
    copyText(code).then(() => {
        const btn = document.getElementById('copyCodeBtn');
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = 'Copy Code'; }, 2000);
    });
}

function downloadLua() {
    const code = getLuaCode();
    downloadFile('GeneratedUI.lua', code, 'text/plain');
}

// ==================== PNG EXPORT ====================
function exportPNG() {
    if (EditorState.elements.length === 0) { alert('Nothing to export. Add elements first.'); return; }

    const scale = parseInt(document.getElementById('pngScale').value) || 2;
    const bgOption = document.getElementById('pngBg').value;
    const cw = EditorState.canvasSize.w;
    const ch = EditorState.canvasSize.h;

    const canvas = document.createElement('canvas');
    canvas.width = cw * scale;
    canvas.height = ch * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // Background
    if (bgOption === 'dark') { ctx.fillStyle = '#111118'; ctx.fillRect(0, 0, cw, ch); }
    else if (bgOption === 'white') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch); }
    else if (bgOption === 'black') { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, cw, ch); }
    // transparent = do nothing

    // Draw elements in tree order
    const rootEls = EditorState.elements.filter(e => !e.parent);
    rootEls.forEach(el => drawElementToCanvas(ctx, el, 0, 0));

    canvas.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'design.png';
        a.click();
        URL.revokeObjectURL(url);
    }, 'image/png');
}

function drawElementToCanvas(ctx, el, offsetX, offsetY) {
    if (isModifier(el.type)) return; // Don't draw modifiers

    const x = offsetX + el.x;
    const y = offsetY + el.y;
    const w = el.w;
    const h = el.h;
    const p = el.props;
    const radius = p.borderRadius || 0;

    ctx.save();

    // Draw rounded rect path
    ctx.beginPath();
    if (radius > 0) {
        const r = Math.min(radius, w / 2, h / 2);
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
    } else {
        ctx.rect(x, y, w, h);
    }
    ctx.closePath();

    // Fill background
    if (p.backgroundColor && p.backgroundColor !== 'transparent' && !p.backgroundColor.startsWith('rgba')) {
        ctx.fillStyle = p.backgroundColor;
        ctx.fill();
    } else if (p.backgroundColor && p.backgroundColor.startsWith('rgba')) {
        ctx.fillStyle = p.backgroundColor;
        ctx.fill();
    } else if (IMAGE_TYPES.includes(el.type)) {
        ctx.fillStyle = '#3d3d5c';
        ctx.fill();
    } else if (el.type === 'ViewportFrame') {
        ctx.fillStyle = '#1a1a2e';
        ctx.fill();
    } else if (el.type === 'VideoFrame') {
        ctx.fillStyle = '#111111';
        ctx.fill();
    }

    // Border
    if (p.borderWidth && p.borderWidth > 0 && p.borderColor) {
        ctx.strokeStyle = p.borderColor;
        ctx.lineWidth = p.borderWidth;
        ctx.stroke();
    }

    // Text
    if (TEXT_TYPES.includes(el.type) && p.text) {
        ctx.fillStyle = p.textColor || '#ffffff';
        ctx.font = `${p.fontWeight === 'bold' ? 'bold ' : ''}${p.textSize || 14}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // Word wrap for long text
        wrapText(ctx, p.text, x + w / 2, y + h / 2, w - 8, (p.textSize || 14) * 1.2);
    }

    // Placeholder text for special types
    if (IMAGE_TYPES.includes(el.type)) {
        ctx.fillStyle = '#666666';
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(el.type === 'ImageButton' ? 'IMG BTN' : 'IMG', x + w / 2, y + h / 2);
    }
    if (el.type === 'ViewportFrame') {
        ctx.fillStyle = '#555555';
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('3D Viewport', x + w / 2, y + h / 2);
    }
    if (el.type === 'VideoFrame') {
        ctx.fillStyle = '#555555';
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Video', x + w / 2, y + h / 2);
    }

    ctx.restore();

    // Draw children
    const children = EditorState.elements.filter(c => c.parent === el.id);
    children.forEach(child => drawElementToCanvas(ctx, child, x, y));
}

function wrapText(ctx, text, cx, cy, maxWidth, lineHeight) {
    const words = text.split(' ');
    let lines = [];
    let currentLine = words[0] || '';

    for (let i = 1; i < words.length; i++) {
        const testLine = currentLine + ' ' + words[i];
        if (ctx.measureText(testLine).width > maxWidth && currentLine.length > 0) {
            lines.push(currentLine);
            currentLine = words[i];
        } else {
            currentLine = testLine;
        }
    }
    lines.push(currentLine);

    const totalHeight = lines.length * lineHeight;
    const startY = cy - totalHeight / 2 + lineHeight / 2;

    lines.forEach((line, i) => {
        ctx.fillText(line, cx, startY + i * lineHeight);
    });
}

// ==================== SVG EXPORT ====================
function exportSVG() {
    if (EditorState.elements.length === 0) { alert('Nothing to export. Add elements first.'); return; }

    const cw = EditorState.canvasSize.w;
    const ch = EditorState.canvasSize.h;
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" viewBox="0 0 ${cw} ${ch}">\n`;
    svg += `  <rect width="${cw}" height="${ch}" fill="#111118"/>\n`;

    const rootEls = EditorState.elements.filter(e => !e.parent);
    rootEls.forEach(el => { svg += buildSVGElement(el, 0, 0, '  '); });

    svg += '</svg>';
    downloadFile('design.svg', svg, 'image/svg+xml');
}

function buildSVGElement(el, offsetX, offsetY, indent) {
    if (isModifier(el.type)) return '';

    const x = offsetX + el.x;
    const y = offsetY + el.y;
    const w = el.w;
    const h = el.h;
    const p = el.props;
    const r = Math.min(p.borderRadius || 0, w / 2, h / 2);
    let svg = '';

    // Background rect
    const fill = (p.backgroundColor && p.backgroundColor !== 'transparent') ? p.backgroundColor : 'none';
    const stroke = (p.borderWidth && p.borderColor) ? ` stroke="${escSvg(p.borderColor)}" stroke-width="${p.borderWidth}"` : '';
    const rx = r > 0 ? ` rx="${r}"` : '';
    svg += `${indent}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${escSvg(fill)}"${rx}${stroke}/>\n`;

    // Text
    if (TEXT_TYPES.includes(el.type) && p.text) {
        const fontSize = p.textSize || 14;
        const fontWeight = p.fontWeight === 'bold' ? ' font-weight="bold"' : '';
        const textColor = p.textColor || '#ffffff';
        svg += `${indent}<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="central" fill="${escSvg(textColor)}" font-family="Inter, sans-serif" font-size="${fontSize}"${fontWeight}>${escSvg(p.text)}</text>\n`;
    }

    // Placeholder labels
    if (IMAGE_TYPES.includes(el.type)) {
        svg += `${indent}<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="central" fill="#666" font-size="10" font-family="Inter, sans-serif">${el.type === 'ImageButton' ? 'IMG BTN' : 'IMG'}</text>\n`;
    }
    if (el.type === 'ViewportFrame') {
        svg += `${indent}<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="central" fill="#555" font-size="10" font-family="Inter, sans-serif">3D Viewport</text>\n`;
    }
    if (el.type === 'VideoFrame') {
        svg += `${indent}<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="central" fill="#555" font-size="10" font-family="Inter, sans-serif">Video</text>\n`;
    }

    // Children
    const children = EditorState.elements.filter(c => c.parent === el.id);
    children.forEach(child => { svg += buildSVGElement(child, x, y, indent + '  '); });

    return svg;
}

function escSvg(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ==================== JSON EXPORT / IMPORT ====================
function exportJSON() {
    if (EditorState.elements.length === 0) { alert('Nothing to export. Add elements first.'); return; }

    const project = {
        version: 1,
        name: 'GameHub Design',
        canvasSize: EditorState.canvasSize,
        elements: EditorState.elements,
        exportedAt: new Date().toISOString()
    };

    downloadFile('design.json', JSON.stringify(project, null, 2), 'application/json');
}

function importJSON(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const project = JSON.parse(e.target.result);
            if (!project.elements || !Array.isArray(project.elements)) {
                alert('Invalid design file: missing elements array.');
                return;
            }

            pushUndo();
            EditorState.elements = project.elements;
            EditorState.canvasSize = project.canvasSize || { w: 500, h: 400 };
            EditorState.selectedId = null;
            EditorState.nextId = EditorState.elements.length + 100;

            // Switch to editor tab
            document.querySelectorAll('.design-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.design-tab-content').forEach(c => c.classList.remove('active'));
            document.querySelectorAll('.design-tab')[1].classList.add('active');
            document.getElementById('editorTab').classList.add('active');

            renderCanvas();
            renderLayers();
            updatePropertiesPanel();
        } catch (err) {
            alert('Failed to parse JSON file: ' + err.message);
        }
    };
    reader.readAsText(file);
    // Reset the input so the same file can be loaded again
    event.target.value = '';
}

// ==================== DOWNLOAD HELPER ====================
function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

// ==================== INIT ====================
renderTemplateGallery();
renderCanvas();
