const STYLE_ID = 'guide-engine-steps-widget-style';

function ensureStyle() {
    if (document.getElementById(STYLE_ID)) {
        return;
    }

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
        .ge-launcher {
            position: fixed;
            right: 20px;
            bottom: 20px;
            z-index: 9999;
            border: none;
            border-radius: 999px;
            padding: 10px 14px;
            background: #2563eb;
            color: #fff;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
        }

        .ge-panel {
            position: fixed;
            right: 20px;
            bottom: 72px;
            width: min(360px, calc(100vw - 40px));
            max-height: 70vh;
            z-index: 9999;
            overflow: auto;
            border: 1px solid #d1d5db;
            border-radius: 12px;
            background: #fff;
            color: #111827;
            box-shadow: 0 16px 50px rgba(0, 0, 0, 0.25);
        }

        .ge-panel[data-open="false"] {
            display: none;
        }

        .ge-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 12px 14px;
            border-bottom: 1px solid #e5e7eb;
            font-size: 14px;
            font-weight: 700;
        }

        .ge-content {
            padding: 12px 14px;
            display: grid;
            gap: 10px;
        }

        .ge-field {
            display: grid;
            gap: 4px;
            font-size: 12px;
        }

        .ge-field input {
            height: 34px;
            padding: 0 10px;
            border: 1px solid #d1d5db;
            border-radius: 8px;
            font-size: 12px;
        }

        .ge-row {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
        }

        .ge-btn {
            border: 1px solid #d1d5db;
            background: #f9fafb;
            border-radius: 8px;
            padding: 7px 10px;
            font-size: 12px;
            cursor: pointer;
        }

        .ge-btn-primary {
            border: none;
            background: #2563eb;
            color: #fff;
        }

        .ge-list {
            display: grid;
            gap: 6px;
            max-height: 180px;
            overflow: auto;
        }

        .ge-workflow {
            width: 100%;
            text-align: left;
            border: 1px solid #e5e7eb;
            background: #fff;
            border-radius: 8px;
            padding: 8px 10px;
            font-size: 12px;
            cursor: pointer;
        }

        .ge-workflow:hover {
            background: #eff6ff;
            border-color: #bfdbfe;
        }

        .ge-status {
            font-size: 12px;
            color: #4b5563;
        }
    `;

    document.head.appendChild(style);
}

function escapeHtml(text) {
    return String(text)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function lookupElement(step, tagMap) {
    if (!step || !step.highlight_key) {
        return null;
    }

    const tag = tagMap.get(step.highlight_key);
    const selector = tag?.selector || `[data-guide="${step.highlight_key}"]`;

    const element = document.querySelector(selector) || document.querySelector(`[data-guide="${step.highlight_key}"]`);

    if (!(element instanceof HTMLElement)) {
        return null;
    }

    return {element, selector};
}

function highlightElement(target) {
    const previous = document.querySelector('[data-ge-highlight="true"]');

    if (previous instanceof HTMLElement) {
        previous.style.outline = '';
        previous.style.outlineOffset = '';
        previous.removeAttribute('data-ge-highlight');
    }

    if (!target) {
        return;
    }

    target.element.setAttribute('data-ge-highlight', 'true');
    target.element.style.outline = '3px solid #2563eb';
    target.element.style.outlineOffset = '2px';
    target.element.scrollIntoView({behavior: 'smooth', block: 'center'});
}

export function mountGuideEngineStepsWidget() {
    ensureStyle();

    const panel = document.createElement('div');
    panel.className = 'ge-panel';
    panel.dataset.open = 'false';

    const launcher = document.createElement('button');
    launcher.className = 'ge-launcher';
    launcher.type = 'button';
    launcher.textContent = 'Guide Engine';

    const state = {
        workflows: [],
        activeWorkflowIndex: null,
        stepIndex: 0,
        tagMap: new Map(),
    };

    const lsKeyApi = 'ge.apiKey';
    const lsKeyUrl = 'ge.backendUrl';

    const getBackendUrl = () => localStorage.getItem(lsKeyUrl) || 'http://localhost:8000';
    const getApiKey = () => localStorage.getItem(lsKeyApi) || '';

    panel.innerHTML = `
        <div class="ge-header">
            <span>Guide Engine (Steps)</span>
            <button class="ge-btn" type="button" data-action="close">Close</button>
        </div>
        <div class="ge-content">
            <label class="ge-field">
                <span>Backend URL</span>
                <input data-role="backend-url" value="${escapeHtml(getBackendUrl())}" />
            </label>
            <label class="ge-field">
                <span>API Key</span>
                <input data-role="api-key" value="${escapeHtml(getApiKey())}" />
            </label>
            <div class="ge-row">
                <button class="ge-btn ge-btn-primary" type="button" data-action="load">Load Guides</button>
                <button class="ge-btn" type="button" data-action="clear-highlight">Clear Highlight</button>
            </div>
            <div class="ge-status" data-role="status">Load workflows to begin.</div>
            <div class="ge-list" data-role="workflow-list"></div>
            <div data-role="step-area"></div>
        </div>
    `;

    document.body.appendChild(panel);
    document.body.appendChild(launcher);

    const backendInput = panel.querySelector('[data-role="backend-url"]');
    const apiKeyInput = panel.querySelector('[data-role="api-key"]');
    const statusEl = panel.querySelector('[data-role="status"]');
    const workflowListEl = panel.querySelector('[data-role="workflow-list"]');
    const stepAreaEl = panel.querySelector('[data-role="step-area"]');

    const setStatus = (text) => {
        statusEl.textContent = text;
    };

    const renderStep = () => {
        if (state.activeWorkflowIndex === null) {
            stepAreaEl.innerHTML = '';
            return;
        }

        const workflow = state.workflows[state.activeWorkflowIndex];
        const steps = [...(workflow.steps || [])].sort((a, b) => a.step_order - b.step_order);
        const step = steps[state.stepIndex];

        if (!step) {
            stepAreaEl.innerHTML = '<div class="ge-status">No steps in this workflow.</div>';
            return;
        }

        stepAreaEl.innerHTML = `
            <div class="ge-field">
                <span><strong>${escapeHtml(workflow.name || 'Workflow')}</strong></span>
                <span>Step ${state.stepIndex + 1} / ${steps.length}</span>
                <span>${escapeHtml(step.voice_instruction || '')}</span>
                <span class="ge-status">Target: ${escapeHtml(step.highlight_key || 'none')}</span>
            </div>
            <div class="ge-row">
                <button class="ge-btn" type="button" data-action="prev-step">Prev</button>
                <button class="ge-btn" type="button" data-action="highlight-step">Highlight</button>
                <button class="ge-btn" type="button" data-action="click-step">Click</button>
                <button class="ge-btn" type="button" data-action="next-step">Next</button>
            </div>
        `;

        const target = lookupElement(step, state.tagMap);

        if (target) {
            highlightElement(target);
            setStatus(`Highlighted: ${step.highlight_key}`);
        } else {
            highlightElement(null);
            setStatus(`Could not find element for ${step.highlight_key || 'step target'}.`);
        }
    };

    const renderWorkflowList = () => {
        if (!state.workflows.length) {
            workflowListEl.innerHTML = '<div class="ge-status">No workflows returned.</div>';
            return;
        }

        workflowListEl.innerHTML = state.workflows.map((wf, idx) => `
            <button class="ge-workflow" type="button" data-action="pick-workflow" data-index="${idx}">
                ${escapeHtml(wf.name || `Workflow ${idx + 1}`)}
            </button>
        `).join('');
    };

    const loadGuides = async () => {
        const backend = backendInput.value.trim().replace(/\/$/, '');
        const apiKey = apiKeyInput.value.trim();

        localStorage.setItem(lsKeyUrl, backend);
        localStorage.setItem(lsKeyApi, apiKey);

        if (!backend || !apiKey) {
            setStatus('Backend URL and API key are required.');
            return;
        }

        setStatus('Loading workflows...');

        try {
            const response = await fetch(`${backend}/api/customer-config/${apiKey}`);

            if (!response.ok) {
                setStatus(`Failed to load workflows (${response.status}).`);
                return;
            }

            const payload = await response.json();

            state.workflows = payload.workflows || [];
            state.tagMap = new Map((payload.element_tags || []).map(tag => [tag.key, tag]));
            state.activeWorkflowIndex = null;
            state.stepIndex = 0;

            renderWorkflowList();
            renderStep();
            setStatus(`Loaded ${state.workflows.length} workflow(s).`);
        } catch (error) {
            setStatus(`Error loading workflows: ${error?.message || 'unknown error'}`);
        }
    };

    const openPanel = () => {
        panel.dataset.open = panel.dataset.open === 'true' ? 'false' : 'true';
    };

    launcher.addEventListener('click', openPanel);

    panel.addEventListener('click', event => {
        const target = event.target;

        if (!(target instanceof HTMLElement)) {
            return;
        }

        const action = target.dataset.action;

        if (!action) {
            return;
        }

        if (action === 'close') {
            panel.dataset.open = 'false';
            return;
        }

        if (action === 'load') {
            loadGuides();
            return;
        }

        if (action === 'clear-highlight') {
            highlightElement(null);
            setStatus('Highlight cleared.');
            return;
        }

        if (action === 'pick-workflow') {
            const index = Number(target.dataset.index);

            if (Number.isNaN(index)) {
                return;
            }

            state.activeWorkflowIndex = index;
            state.stepIndex = 0;
            renderStep();
            return;
        }

        if (state.activeWorkflowIndex === null) {
            setStatus('Pick a workflow first.');
            return;
        }

        const workflow = state.workflows[state.activeWorkflowIndex];
        const steps = [...(workflow.steps || [])].sort((a, b) => a.step_order - b.step_order);

        if (action === 'prev-step') {
            state.stepIndex = Math.max(0, state.stepIndex - 1);
            renderStep();
            return;
        }

        if (action === 'next-step') {
            state.stepIndex = Math.min(steps.length - 1, state.stepIndex + 1);
            renderStep();
            return;
        }

        const step = steps[state.stepIndex];
        const el = lookupElement(step, state.tagMap);

        if (action === 'highlight-step') {
            highlightElement(el);
            setStatus(el ? `Highlighted: ${step.highlight_key}` : `Element not found for ${step.highlight_key}`);
            return;
        }

        if (action === 'click-step') {
            if (el) {
                el.element.click();
                setStatus(`Clicked: ${step.highlight_key}`);
            } else {
                setStatus(`Element not found for ${step.highlight_key}`);
            }
        }
    });

    return {
        destroy() {
            highlightElement(null);
            launcher.removeEventListener('click', openPanel);
            panel.remove();
            launcher.remove();
        },
    };
}
