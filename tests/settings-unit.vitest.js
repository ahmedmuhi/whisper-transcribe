/**
 * @fileoverview Unit tests for keyless Settings helpers and instant-apply controls.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    DEFAULT_THEME_PALETTE,
    ID,
    MAI_TRANSCRIBE_STYLES,
    MESSAGES,
    MODEL_TYPES,
    RECORDING_ENVIRONMENTS,
    STORAGE_KEYS
} from '../js/constants.js';
import { APP_EVENTS, eventBus } from '../js/event-bus.js';

function modelOptions() {
    return `
        <option value="${MODEL_TYPES.WHISPER}">Azure Whisper</option>
        <option value="${MODEL_TYPES.MAI_TRANSCRIBE_1_5}">MAI-Transcribe 1.5</option>
    `;
}

function installSettingsDom() {
    document.body.innerHTML = `
        <div id="${ID.STATUS}"></div>
        <select id="${ID.MODEL_SELECT}">${modelOptions()}</select>
        <label id="${ID.QUICK_TRANSCRIBE_STYLE_FIELD}" hidden>
            <select id="${ID.QUICK_TRANSCRIBE_STYLE_SELECT}">
                <option value="readability">Clean</option>
                <option value="verbatim">Verbatim</option>
            </select>
        </label>
        <input type="checkbox" id="${ID.QUICK_NOISE_TOGGLE}" role="switch">
        <input type="radio" name="theme-mode-quick" value="auto">
        <input type="radio" name="theme-mode-quick" value="light">
        <input type="radio" name="theme-mode-quick" value="dark">
        <dialog id="${ID.SETTINGS_MODAL}">
            <select id="${ID.SETTINGS_MODEL_SELECT}">${modelOptions()}</select>
            <div id="${ID.TRANSCRIBE_STYLE_SETTING}" class="settings-row" data-settings-row="transcribeStyle">
                <select id="${ID.TRANSCRIBE_STYLE_SELECT}">
                    <option value="readability">Clean</option>
                    <option value="verbatim">Verbatim</option>
                </select>
            </div>
            <select id="${ID.INPUT_DEVICE}"><option value="">System default</option></select>
            <span id="${ID.INPUT_DEVICE_PREFERRED_MARK}" hidden>✓</span>
            <button id="${ID.COPY_MICROPHONE_DIAGNOSTICS}" type="button"><span class="btn-label">Copy</span></button>
            <input type="checkbox" id="${ID.NOISE_TOGGLE}" role="switch">
            <div id="${ID.PALETTE_GRID}" role="radiogroup">
                <button type="button" role="radio" aria-checked="true" tabindex="0" data-palette-value="coastal"></button>
                <button type="button" role="radio" aria-checked="false" tabindex="-1" data-palette-value="organic"></button>
                <button type="button" role="radio" aria-checked="false" tabindex="-1" data-palette-value="industry"></button>
                <button type="button" role="radio" aria-checked="false" tabindex="-1" data-palette-value="broadsheet"></button>
            </div>
            <input type="radio" name="theme-mode" value="auto">
            <input type="radio" name="theme-mode" value="light">
            <input type="radio" name="theme-mode" value="dark">
            <input type="url" id="${ID.WHISPER_URI}">
            <span id="${ID.WHISPER_URI_BADGE}" class="uri-badge"></span>
            <input type="url" id="${ID.MAI_TRANSCRIBE_URI}">
            <span id="${ID.MAI_URI_BADGE}" class="uri-badge"></span>
        </dialog>
        <input type="hidden" id="${ID.RECORDING_ENVIRONMENT}" value="quiet">
    `;
    document.getElementById = (id) => document.querySelector(`#${id}`);
}

/** Fires the instant-apply event a real user interaction would fire. */
function fire(element, type) {
    element.dispatchEvent(new Event(type, { bubbles: true }));
}

function badgeOf(element) {
    return { text: element.textContent, className: element.className };
}

let Settings;

beforeEach(async () => {
    vi.restoreAllMocks();
    localStorage.clear();
    eventBus.clear();
    installSettingsDom();
    ({ Settings } = await import('../js/settings.js'));
});

describe('Settings DOM caching', () => {
    it('queries the DOM only during construction', () => {
        const getElementById = vi.spyOn(document, 'getElementById');
        const settings = new Settings();
        expect(getElementById).toHaveBeenCalled();

        getElementById.mockClear();
        settings.updateTranscribeStyleVisibility();
        settings.loadTranscribeStyle();
        settings.loadTargetUris();
        settings.loadThemeMode();
        settings.loadNoiseToggle();
        settings.renderUriBadges();
        settings.getModelConfig();

        expect(getElementById).not.toHaveBeenCalled();
        settings.destroy();
    });
});

describe('Settings instant-apply surface', () => {
    it('exposes no draft, commit, or save API', () => {
        const settings = new Settings();

        expect(settings.saveSettings).toBeUndefined();
        expect(settings.getValidationErrors).toBeUndefined();
        expect(settings.getSettingsFocusTarget).toBeUndefined();
        expect(settings.setUserMenu).toBeUndefined();
        expect(settings.prepareSettingsDraft).toBeUndefined();
        expect(settings.discardSettingsDraft).toBeUndefined();
        expect(document.getElementById('save-settings')).toBeNull();

        settings.destroy();
    });

    it('routes modal open and close through the settings surface', () => {
        const settings = new Settings();
        const surface = { openModal: vi.fn(), closeModal: vi.fn() };
        settings.setSurface(surface);
        const opened = vi.fn();
        const closed = vi.fn();
        eventBus.on(APP_EVENTS.UI_SETTINGS_OPENED, opened);
        eventBus.on(APP_EVENTS.UI_SETTINGS_CLOSED, closed);
        const invoker = document.getElementById(ID.MODEL_SELECT);

        settings.openSettingsModal(invoker);
        settings.closeSettingsModal();

        expect(surface.openModal).toHaveBeenCalledWith({ category: 'connection', invoker });
        expect(surface.closeModal).toHaveBeenCalledTimes(1);
        // The surface owns the open/closed announcements (emitted from its own
        // openModal/close path); the Settings wrapper must not emit a duplicate.
        expect(opened).not.toHaveBeenCalled();
        expect(closed).not.toHaveBeenCalled();
        settings.destroy();
    });
});

describe('Settings model defaults', () => {
    it('defaults to MAI-Transcribe 2 when no model is saved', () => {
        const settings = new Settings();
        expect(settings.modelSelect.value).toBe(MODEL_TYPES.MAI_TRANSCRIBE_2);
        expect(settings.settingsModelSelect.value).toBe(MODEL_TYPES.MAI_TRANSCRIBE_2);
        settings.destroy();
    });

    it('resets a removed saved model and persists the correction', () => {
        localStorage.setItem(STORAGE_KEYS.MODEL, 'removed-model');
        const setItem = vi.spyOn(localStorage, 'setItem');

        const settings = new Settings();

        expect(settings.modelSelect.value).toBe(MODEL_TYPES.MAI_TRANSCRIBE_2);
        expect(setItem).toHaveBeenCalledWith(STORAGE_KEYS.MODEL, MODEL_TYPES.MAI_TRANSCRIBE_2);
        settings.destroy();
    });
});

describe('Settings instant model change', () => {
    let settings;

    beforeEach(() => {
        localStorage.setItem(STORAGE_KEYS.MODEL, MODEL_TYPES.MAI_TRANSCRIBE_1_5);
        settings = new Settings();
    });

    it('persists the quick-settings choice at once and syncs the modal select', () => {
        const emit = vi.spyOn(eventBus, 'emit');

        settings.modelSelect.value = MODEL_TYPES.WHISPER;
        fire(settings.modelSelect, 'change');

        expect(localStorage.getItem(STORAGE_KEYS.MODEL)).toBe(MODEL_TYPES.WHISPER);
        expect(settings.settingsModelSelect.value).toBe(MODEL_TYPES.WHISPER);
        expect(settings.getCurrentModel()).toBe(MODEL_TYPES.WHISPER);
        expect(emit.mock.calls.map(([name]) => name)).toEqual([
            APP_EVENTS.UI_MODEL_SWITCHED,
            APP_EVENTS.SETTINGS_MODEL_CHANGED,
            APP_EVENTS.SETTINGS_SAVED,
            APP_EVENTS.SETTINGS_LOADED,
            APP_EVENTS.SETTINGS_UPDATED
        ]);
    });

    it('persists the modal choice at once and syncs the quick-settings select', () => {
        settings.settingsModelSelect.value = MODEL_TYPES.WHISPER;
        fire(settings.settingsModelSelect, 'change');

        expect(localStorage.getItem(STORAGE_KEYS.MODEL)).toBe(MODEL_TYPES.WHISPER);
        expect(settings.modelSelect.value).toBe(MODEL_TYPES.WHISPER);
    });

    it('reports the switch payload with the previous model and stored Target URI state', () => {
        localStorage.setItem(STORAGE_KEYS.WHISPER_URI, 'https://target.invalid/transcribe');
        const switched = vi.fn();
        const changed = vi.fn();
        const saved = vi.fn();
        eventBus.on(APP_EVENTS.UI_MODEL_SWITCHED, switched);
        eventBus.on(APP_EVENTS.SETTINGS_MODEL_CHANGED, changed);
        eventBus.on(APP_EVENTS.SETTINGS_SAVED, saved);

        settings.modelSelect.value = MODEL_TYPES.WHISPER;
        fire(settings.modelSelect, 'change');

        expect(switched).toHaveBeenCalledWith({
            model: MODEL_TYPES.WHISPER,
            savedModel: MODEL_TYPES.MAI_TRANSCRIBE_1_5
        });
        expect(changed).toHaveBeenCalledWith({
            model: MODEL_TYPES.WHISPER,
            previousModel: MODEL_TYPES.MAI_TRANSCRIBE_1_5
        });
        expect(saved).toHaveBeenCalledWith({ model: MODEL_TYPES.WHISPER, hasUri: true });
    });

    it('announces the switch but skips the change events when the model is unchanged', () => {
        const emit = vi.spyOn(eventBus, 'emit');

        fire(settings.modelSelect, 'change');

        expect(emit.mock.calls.map(([name]) => name)).toEqual([APP_EVENTS.UI_MODEL_SWITCHED]);
        expect(localStorage.getItem(STORAGE_KEYS.MODEL)).toBe(MODEL_TYPES.MAI_TRANSCRIBE_1_5);
    });

    it('refreshes transcription style visibility through the surface when one is connected', () => {
        const surface = { refreshRows: vi.fn() };
        settings.setSurface(surface);

        settings.modelSelect.value = MODEL_TYPES.WHISPER;
        fire(settings.modelSelect, 'change');

        expect(surface.refreshRows).toHaveBeenCalled();
        expect(settings.transcribeStyleSetting.hidden).toBe(false);
        // The surface never filters the popover, so Settings still hides that field.
        expect(settings.quickTranscribeStyleField.hidden).toBe(true);
    });
});

describe('Settings MAI transcription style visibility', () => {
    it.each([
        [MODEL_TYPES.WHISPER, false],
        [MODEL_TYPES.MAI_TRANSCRIBE_2, true],
        [MODEL_TYPES.MAI_TRANSCRIBE_1_5, true],
        [MODEL_TYPES.GPT_TRANSCRIBE, false]
    ])('shows the style row and popover field for %s: %s', (model, visible) => {
        const settings = new Settings();

        settings.modelSelect.value = model;
        settings.updateTranscribeStyleVisibility();
        expect(settings.supportsTranscribeStyle()).toBe(visible);
        expect(settings.transcribeStyleSetting.hidden).toBe(!visible);
        expect(settings.quickTranscribeStyleField.hidden).toBe(!visible);
        settings.destroy();
    });

    it('adds transcribeStyle to the configuration only for models that take one', () => {
        const settings = new Settings();

        expect(settings.supportsTranscribeStyle('unknown-model')).toBe(false);
        settings.modelSelect.value = MODEL_TYPES.GPT_TRANSCRIBE;
        expect(settings.getModelConfig()).not.toHaveProperty('transcribeStyle');
        settings.modelSelect.value = MODEL_TYPES.MAI_TRANSCRIBE_2;
        expect(settings.getModelConfig().transcribeStyle).toBe(MAI_TRANSCRIBE_STYLES.READABILITY);
        settings.destroy();
    });

    it('persists the style the moment either select changes', () => {
        const settings = new Settings();

        settings.transcribeStyleSelect.value = MAI_TRANSCRIBE_STYLES.VERBATIM;
        fire(settings.transcribeStyleSelect, 'change');
        expect(localStorage.getItem(STORAGE_KEYS.MAI_TRANSCRIBE_STYLE))
            .toBe(MAI_TRANSCRIBE_STYLES.VERBATIM);
        expect(settings.getModelConfig().transcribeStyle).toBe(MAI_TRANSCRIBE_STYLES.VERBATIM);
        expect(settings.quickTranscribeStyleSelect.value).toBe(MAI_TRANSCRIBE_STYLES.VERBATIM);

        settings.quickTranscribeStyleSelect.value = MAI_TRANSCRIBE_STYLES.READABILITY;
        fire(settings.quickTranscribeStyleSelect, 'change');
        expect(settings.transcribeStyleSelect.value).toBe(MAI_TRANSCRIBE_STYLES.READABILITY);
        expect(localStorage.getItem(STORAGE_KEYS.MAI_TRANSCRIBE_STYLE))
            .toBe(MAI_TRANSCRIBE_STYLES.READABILITY);
        settings.destroy();
    });
});

describe('Settings Target URI instant apply', () => {
    let settings;

    beforeEach(() => {
        localStorage.setItem(STORAGE_KEYS.MODEL, MODEL_TYPES.WHISPER);
        settings = new Settings();
    });

    it('strips whitespace as the Target URI is typed', () => {
        settings.whisperUriInput.value = ' https://target.invalid /transcribe\n';
        fire(settings.whisperUriInput, 'input');

        expect(settings.whisperUriInput.value).toBe('https://target.invalid/transcribe');
    });

    it('persists a valid HTTPS Target URI immediately and reports the update', () => {
        const updated = vi.fn();
        eventBus.on(APP_EVENTS.SETTINGS_UPDATED, updated);

        settings.whisperUriInput.value = 'https://target.invalid/path?version=fake';
        fire(settings.whisperUriInput, 'input');

        expect(localStorage.getItem(STORAGE_KEYS.WHISPER_URI))
            .toBe('https://target.invalid/path?version=fake');
        expect(settings.getModelConfig().uri).toBe('https://target.invalid/path?version=fake');
        expect(updated).toHaveBeenCalledTimes(1);
    });

    it('writes each model Target URI to its own adapter storage key', () => {
        settings.maiTranscribeUriInput.value = 'https://mai.invalid/transcribe';
        fire(settings.maiTranscribeUriInput, 'input');

        expect(localStorage.getItem(STORAGE_KEYS.MAI_TRANSCRIBE_URI))
            .toBe('https://mai.invalid/transcribe');
        expect(localStorage.getItem(STORAGE_KEYS.WHISPER_URI)).toBeNull();
    });

    it.each([
        ['http://target.invalid/transcribe'],
        ['not-a-target-uri']
    ])('never persists the invalid Target URI %j', (uri) => {
        settings.whisperUriInput.value = uri;
        fire(settings.whisperUriInput, 'input');

        expect(localStorage.getItem(STORAGE_KEYS.WHISPER_URI)).toBeNull();
    });

    it('clears the stored Target URI when the field is emptied', () => {
        localStorage.setItem(STORAGE_KEYS.WHISPER_URI, 'https://target.invalid/transcribe');
        settings.whisperUriInput.value = '   ';
        fire(settings.whisperUriInput, 'input');

        expect(localStorage.getItem(STORAGE_KEYS.WHISPER_URI)).toBeNull();
    });

    it('loads each stored Target URI back into its field on construction', () => {
        localStorage.setItem(STORAGE_KEYS.WHISPER_URI, 'https://whisper.invalid/transcribe');
        localStorage.setItem(STORAGE_KEYS.MAI_TRANSCRIBE_URI, 'https://mai.invalid/transcribe');

        const reloaded = new Settings();

        expect(reloaded.whisperUriInput.value).toBe('https://whisper.invalid/transcribe');
        expect(reloaded.maiTranscribeUriInput.value).toBe('https://mai.invalid/transcribe');
        reloaded.destroy();
    });

    it('rejects adapters without Target URI storage metadata', () => {
        settings.adapterRegistry = new Map([['broken-model', {
            id: 'broken-model',
            storageKeys: Object.freeze({})
        }]]);
        expect(() => settings._getTargetUriStorageKey('broken-model'))
            .toThrow('Target URI storage metadata is missing for model "broken-model"');
    });

    it('handles a missing URI input without throwing', () => {
        settings.whisperUriInput = null;
        expect(() => settings.renderUriBadges()).not.toThrow();
        expect(() => settings.loadTargetUris()).not.toThrow();
    });
});

describe('Settings Target URI badges', () => {
    let settings;

    beforeEach(() => {
        localStorage.setItem(STORAGE_KEYS.MODEL, MODEL_TYPES.WHISPER);
        settings = new Settings();
    });

    it('marks the active model empty field as required and the other as not set', () => {
        expect(badgeOf(settings.whisperUriBadge)).toEqual({
            text: 'Required for the active model',
            className: 'uri-badge uri-badge--warn'
        });
        expect(badgeOf(settings.maiUriBadge)).toEqual({
            text: 'Not set',
            className: 'uri-badge uri-badge--muted'
        });
    });

    it.each([
        ['https://target.invalid/transcribe', '✓ Valid HTTPS', 'uri-badge uri-badge--valid'],
        ['http://target.invalid/transcribe', 'Must be HTTPS', 'uri-badge uri-badge--error'],
        ['not-a-target-uri', MESSAGES.INVALID_URI_FORMAT, 'uri-badge uri-badge--error']
    ])('renders %j as %j', (uri, text, className) => {
        settings.whisperUriInput.value = uri;
        fire(settings.whisperUriInput, 'input');

        expect(badgeOf(settings.whisperUriBadge)).toEqual({ text, className });
    });

    it('moves the required badge to the model that becomes active', () => {
        settings.settingsModelSelect.value = MODEL_TYPES.MAI_TRANSCRIBE_1_5;
        fire(settings.settingsModelSelect, 'change');

        expect(settings.maiUriBadge.textContent).toBe('Required for the active model');
        expect(settings.whisperUriBadge.textContent).toBe('Not set');
    });
});

describe('Settings noise cancellation', () => {
    it('keeps the popover switch, the modal switch, and the legacy field in step', () => {
        const settings = new Settings();

        settings.quickNoiseToggle.checked = true;
        fire(settings.quickNoiseToggle, 'change');

        expect(localStorage.getItem(STORAGE_KEYS.RECORDING_ENVIRONMENT))
            .toBe(RECORDING_ENVIRONMENTS.NOISY);
        expect(settings.noiseToggle.checked).toBe(true);
        expect(settings.recordingEnvironmentSelect.value).toBe(RECORDING_ENVIRONMENTS.NOISY);

        settings.noiseToggle.checked = false;
        fire(settings.noiseToggle, 'change');

        expect(localStorage.getItem(STORAGE_KEYS.RECORDING_ENVIRONMENT))
            .toBe(RECORDING_ENVIRONMENTS.QUIET);
        expect(settings.quickNoiseToggle.checked).toBe(false);
        expect(settings.recordingEnvironmentSelect.value).toBe(RECORDING_ENVIRONMENTS.QUIET);
        settings.destroy();
    });

    it('restores the stored environment into both switches on construction', () => {
        localStorage.setItem(STORAGE_KEYS.RECORDING_ENVIRONMENT, RECORDING_ENVIRONMENTS.NOISY);

        const settings = new Settings();

        expect(settings.noiseToggle.checked).toBe(true);
        expect(settings.quickNoiseToggle.checked).toBe(true);
        settings.destroy();
    });
});

describe('Settings theme mode', () => {
    function checkedThemeValues(name) {
        return Array.from(document.querySelectorAll(`input[name="${name}"]`))
            .filter((input) => input.checked)
            .map((input) => input.value);
    }

    it('applies a popover theme choice to the modal radios and persists it', () => {
        const settings = new Settings();
        const themeChanged = vi.fn();
        eventBus.on(APP_EVENTS.UI_THEME_CHANGED, themeChanged);

        const darkQuick = document.querySelector('input[name="theme-mode-quick"][value="dark"]');
        darkQuick.checked = true;
        fire(darkQuick, 'change');

        expect(localStorage.getItem(STORAGE_KEYS.THEME_MODE)).toBe('dark');
        expect(checkedThemeValues('theme-mode')).toEqual(['dark']);
        expect(checkedThemeValues('theme-mode-quick')).toEqual(['dark']);
        expect(themeChanged).toHaveBeenCalledWith({ mode: 'dark', palette: DEFAULT_THEME_PALETTE });
        settings.destroy();
    });

    it('applies a modal theme choice to the popover radios', () => {
        const settings = new Settings();

        const lightModal = document.querySelector('input[name="theme-mode"][value="light"]');
        lightModal.checked = true;
        fire(lightModal, 'change');

        expect(checkedThemeValues('theme-mode-quick')).toEqual(['light']);
        settings.destroy();
    });

    it('restores the stored mode into both radio groups and falls back to auto', () => {
        localStorage.setItem(STORAGE_KEYS.THEME_MODE, 'nonsense');
        const settings = new Settings();

        expect(checkedThemeValues('theme-mode')).toEqual(['auto']);
        expect(checkedThemeValues('theme-mode-quick')).toEqual(['auto']);
        settings.destroy();
    });
});

describe('Settings theme palette', () => {
    function card(palette) {
        return document.querySelector(`[data-palette-value="${palette}"]`);
    }

    function checkedPalettes() {
        return Array.from(document.querySelectorAll('[data-palette-value]'))
            .filter((button) => button.getAttribute('aria-checked') === 'true')
            .map((button) => button.dataset.paletteValue);
    }

    it('applies a palette choice to the root element and persists it', () => {
        const settings = new Settings();
        const themeChanged = vi.fn();
        eventBus.on(APP_EVENTS.UI_THEME_CHANGED, themeChanged);

        card('organic').click();

        expect(localStorage.getItem(STORAGE_KEYS.THEME_PALETTE)).toBe('organic');
        expect(document.documentElement.getAttribute('data-palette')).toBe('organic');
        expect(checkedPalettes()).toEqual(['organic']);
        expect(themeChanged).toHaveBeenCalledWith({ mode: 'auto', palette: 'organic' });
        settings.destroy();
    });

    it('restores the stored palette and falls back to the default', () => {
        localStorage.setItem(STORAGE_KEYS.THEME_PALETTE, 'nonsense');
        const settings = new Settings();

        expect(checkedPalettes()).toEqual([DEFAULT_THEME_PALETTE]);
        expect(document.documentElement.getAttribute('data-palette'))
            .toBe(DEFAULT_THEME_PALETTE);
        settings.destroy();
    });
});

describe('Settings startup status', () => {
    it('asks for a Target URI when the active model has none', () => {
        const status = vi.fn();
        eventBus.on(APP_EVENTS.UI_STATUS_UPDATE, status);

        const settings = new Settings();

        expect(status).toHaveBeenCalledWith({
            message: MESSAGES.TARGET_URI_NOT_CONFIGURED,
            type: 'info'
        });
        settings.destroy();
    });

    it('reports a configured model instead of a warning', () => {
        localStorage.setItem(STORAGE_KEYS.MODEL, MODEL_TYPES.WHISPER);
        localStorage.setItem(STORAGE_KEYS.WHISPER_URI, 'https://target.invalid/transcribe');
        const status = vi.fn();
        const loaded = vi.fn();
        eventBus.on(APP_EVENTS.UI_STATUS_UPDATE, status);
        eventBus.on(APP_EVENTS.SETTINGS_LOADED, loaded);

        const settings = new Settings();

        expect(status).not.toHaveBeenCalled();
        expect(loaded).toHaveBeenCalledWith({ model: MODEL_TYPES.WHISPER, hasUri: true });
        settings.destroy();
    });
});

describe('Settings input device list', () => {
    function mockDevices(devices) {
        navigator.mediaDevices.enumerateDevices = vi.fn().mockResolvedValue(devices);
    }

    function optionsOf(select) {
        return [...select.options].map((option) => [option.value, option.textContent]);
    }

    it('lists each Windows microphone once, without the default and communications aliases', async () => {
        // Chromium on Windows adds two alias entries that point at real devices.
        mockDevices([
            { kind: 'audioinput', deviceId: 'default', label: 'Default - Microphone (Fixture USB Mic)' },
            { kind: 'audioinput', deviceId: 'communications', label: 'Communications - Microphone (Fixture USB Mic)' },
            { kind: 'audioinput', deviceId: 'array-id', label: 'Microphone Array (Fixture Built-in)' },
            { kind: 'audioinput', deviceId: 'usb-id', label: 'Microphone (Fixture USB Mic)' },
            { kind: 'audiooutput', deviceId: 'default', label: 'Default - Speakers' }
        ]);
        const settings = new Settings();

        await settings.populateDeviceList();

        expect(optionsOf(document.getElementById(ID.INPUT_DEVICE))).toEqual([
            ['', 'System default'],
            ['array-id', 'Microphone Array (Fixture Built-in)'],
            ['usb-id', 'Microphone (Fixture USB Mic)']
        ]);
        settings.destroy();
    });

    it('lists each macOS microphone once, where only the default alias exists', async () => {
        mockDevices([
            { kind: 'audioinput', deviceId: 'default', label: 'Default - Fixture USB Mic' },
            { kind: 'audioinput', deviceId: 'usb-id', label: 'Fixture USB Mic' },
            { kind: 'audioinput', deviceId: 'built-in-id', label: 'Fixture Built-in Microphone' }
        ]);
        const settings = new Settings();

        await settings.populateDeviceList();

        expect(optionsOf(document.getElementById(ID.INPUT_DEVICE))).toEqual([
            ['', 'System default'],
            ['usb-id', 'Fixture USB Mic'],
            ['built-in-id', 'Fixture Built-in Microphone']
        ]);
        settings.destroy();
    });

    describe('preferred microphone', () => {
        const builtIn = { kind: 'audioinput', deviceId: 'built-in-id', label: 'Fixture Built-in Microphone', groupId: 'g-built-in' };
        const usb = { kind: 'audioinput', deviceId: 'usb-id', label: 'Fixture USB Mic', groupId: 'g-usb' };
        const defaultAlias = { kind: 'audioinput', deviceId: 'default', label: 'Default - Fixture Built-in Microphone', groupId: 'g-built-in' };
        const mark = () => document.getElementById(ID.INPUT_DEVICE_PREFERRED_MARK);
        const select = () => document.getElementById(ID.INPUT_DEVICE);

        beforeEach(() => localStorage.clear());

        it('selects the preferred microphone and shows the check while it is connected', async () => {
            localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, 'usb-id');
            mockDevices([defaultAlias, builtIn, usb]);
            const settings = new Settings();

            await settings.populateDeviceList();

            expect(select().value).toBe('usb-id');
            expect(mark().hidden).toBe(false);
            settings.destroy();
        });

        it('selects the system default microphone and hides the check while the preferred one is unplugged', async () => {
            localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, 'usb-id');
            mockDevices([defaultAlias, builtIn]);
            const settings = new Settings();

            await settings.populateDeviceList();

            expect(optionsOf(select())).toEqual([
                ['', 'System default'],
                ['built-in-id', 'Fixture Built-in Microphone']
            ]);
            expect(select().value).toBe('built-in-id');
            expect(mark().hidden).toBe(true);
            // Showing the fallback does not replace the preference.
            expect(localStorage.getItem(STORAGE_KEYS.INPUT_DEVICE)).toBe('usb-id');
            settings.destroy();
        });

        it('shows System default without a check when there is no preference', async () => {
            mockDevices([defaultAlias, builtIn, usb]);
            const settings = new Settings();

            await settings.populateDeviceList();

            expect(select().value).toBe('');
            expect(mark().hidden).toBe(true);
            settings.destroy();
        });

        it('replaces an old Communications choice with System default', async () => {
            localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, 'communications');
            mockDevices([defaultAlias, builtIn, usb]);
            const settings = new Settings();

            await settings.populateDeviceList();

            expect(select().value).toBe('');
            expect(localStorage.getItem(STORAGE_KEYS.INPUT_DEVICE)).toBeNull();
            settings.destroy();
        });

        it('saves the picked microphone with its label and shows the check', async () => {
            mockDevices([defaultAlias, builtIn, usb]);
            const settings = new Settings();
            await settings.populateDeviceList();

            select().value = 'usb-id';
            select().dispatchEvent(new Event('change'));

            expect(localStorage.getItem(STORAGE_KEYS.INPUT_DEVICE)).toBe('usb-id');
            expect(localStorage.getItem(STORAGE_KEYS.INPUT_DEVICE_LABEL)).toBe('Fixture USB Mic');
            expect(mark().hidden).toBe(false);
            settings.destroy();
        });

        it('redraws the list when a microphone is plugged in, and stops listening once destroyed', async () => {
            localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, 'usb-id');
            const listeners = new Set();
            navigator.mediaDevices.addEventListener = vi.fn((type, listener) => {
                if (type === 'devicechange') listeners.add(listener);
            });
            navigator.mediaDevices.removeEventListener = vi.fn((type, listener) => listeners.delete(listener));
            mockDevices([defaultAlias, builtIn]);
            const settings = new Settings();
            await settings.populateDeviceList();
            expect(select().value).toBe('built-in-id');

            mockDevices([defaultAlias, builtIn, usb]);
            listeners.forEach((listener) => listener());
            await vi.waitFor(() => expect(select().value).toBe('usb-id'));
            expect(mark().hidden).toBe(false);

            settings.destroy();
            expect(listeners.size).toBe(0);
            delete navigator.mediaDevices.addEventListener;
            delete navigator.mediaDevices.removeEventListener;
        });
    });
});

describe('Settings microphone diagnostics', () => {
    it('copies the records and says so on the button', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
        localStorage.setItem(STORAGE_KEYS.MICROPHONE_DIAGNOSTICS, JSON.stringify([{ outcome: 'error' }]));
        const settings = new Settings();

        await settings.copyMicrophoneDiagnostics();

        expect(JSON.parse(writeText.mock.calls[0][0]).records).toEqual([{ outcome: 'error' }]);
        expect(document.querySelector(`#${ID.COPY_MICROPHONE_DIAGNOSTICS} .btn-label`).textContent).toBe('Copied ✓');
        settings.destroy();
    });

    it('says when the copy failed', async () => {
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
            configurable: true
        });
        const settings = new Settings();

        await settings.copyMicrophoneDiagnostics();

        expect(document.querySelector(`#${ID.COPY_MICROPHONE_DIAGNOSTICS} .btn-label`).textContent).toBe('Copy failed');
        settings.destroy();
    });
});
