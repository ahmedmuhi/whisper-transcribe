/**
 * @fileoverview A local record of how the last recordings used the microphone.
 *
 * Microphone failures come and go (a stuck level, audio that cannot be
 * decoded), so each recording leaves one record: which microphone was asked
 * for and which one the browser opened, how long after a microphone was
 * plugged in or unplugged, the track's state and settings, a summary of the
 * input level, and how the recording ended. The record opens when Record is
 * pressed and notes each step of the start, so a start that freezes is kept
 * as an unfinished record that shows the last step it reached. The last records stay in this
 * browser's localStorage, and the User copies them from Settings to report a
 * failure. A record never holds audio, a transcript, a token, or a Target URI.
 */

import { APP_EVENTS, eventBus } from './event-bus.js';
import { RECORDING_STATES, STORAGE_KEYS } from './constants.js';

/** Records kept; older ones are dropped. */
export const MICROPHONE_DIAGNOSTICS_LIMIT = 20;

/** A level sample at or above this counts as pinned at full. */
const PINNED_LEVEL = 0.99;

/** A level sample below this counts as silent. */
const SILENT_LEVEL = 0.02;

/** Error text is cut to this length before it is kept. */
const MAX_ERROR_TEXT = 200;

/** Any address in error text, which a server message could carry. */
const URL_PATTERN = /\b(?:https?|wss?):\/\/\S+/gi;

/**
 * Keeps error text safe to store and copy: every address, such as a Target
 * URI echoed back by a server, is replaced before the text is cut.
 */
function safeErrorText(text) {
    return String(text).replace(URL_PATTERN, '[address removed]').slice(0, MAX_ERROR_TEXT);
}

let lastDeviceChangeAt = null;
let current = null;
let listening = false;
const unsubscribers = [];

function readRecords() {
    try {
        const records = JSON.parse(localStorage.getItem(STORAGE_KEYS.MICROPHONE_DIAGNOSTICS) || '[]');
        return Array.isArray(records) ? records : [];
    } catch {
        return [];
    }
}

function writeRecords(records) {
    try {
        localStorage.setItem(
            STORAGE_KEYS.MICROPHONE_DIAGNOSTICS,
            JSON.stringify(records.slice(-MICROPHONE_DIAGNOSTICS_LIMIT))
        );
    } catch {
        // A full or blocked storage must never break a recording.
    }
}

function round(value, digits = 3) {
    return Math.round(value * 10 ** digits) / 10 ** digits;
}

function summarizeLevels(levels) {
    return levels.samples === 0 ? null : {
        samples: levels.samples,
        average: round(levels.sum / levels.samples),
        pinnedShare: round(levels.pinned / levels.samples),
        silentShare: round(levels.silent / levels.samples)
    };
}

/**
 * Writes the open record, or replaces its earlier copy, so a start that never
 * finishes, or a page that is reloaded while stuck, still leaves its record.
 */
function save(record) {
    const records = readRecords();
    // Another tab may have added records since, so the copy is not always last.
    const index = records.findIndex(({ startedAt, outcome }) =>
        startedAt === record.startedAt && outcome === 'unfinished');
    if (index === -1) records.push(record);
    else records[index] = record;
    writeRecords(records);
}

function saveOpen() {
    const { levels, ...record } = current;
    save({ ...record, outcome: 'unfinished', level: summarizeLevels(levels) });
}

function finish(outcome, detail = {}) {
    if (!current) return;
    const { levels, ...record } = current;
    current = null;
    record.endedAt = new Date().toISOString();
    record.outcome = outcome;
    if (detail.error) record.error = safeErrorText(detail.error);
    record.level = summarizeLevels(levels);
    save(record);
}

function openRecord() {
    current = {
        startedAt: new Date().toISOString(),
        msSinceDeviceChange: lastDeviceChangeAt === null ? null : Date.now() - lastDeviceChangeAt,
        timings: {},
        events: [],
        levels: { samples: 0, sum: 0, pinned: 0, silent: 0 }
    };
}

/**
 * Starts listening for microphone changes and for how recordings end.
 * Safe to call more than once.
 */
export function initMicrophoneDiagnostics() {
    if (listening) return;
    listening = true;
    const onDeviceChange = () => { lastDeviceChangeAt = Date.now(); };
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);
    unsubscribers.push(
        () => navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange),
        eventBus.on(APP_EVENTS.UI_TRANSCRIPTION_READY, () => finish('transcribed')),
        eventBus.on(APP_EVENTS.RECORDING_STATE_CHANGED, ({ newState, oldState, error } = {}) => {
            if (newState === RECORDING_STATES.ERROR) finish('error', { error });
            else if (newState === RECORDING_STATES.IDLE && oldState === RECORDING_STATES.INITIALIZING) {
                finish('not-started');
            }
            else if (newState === RECORDING_STATES.IDLE && oldState === RECORDING_STATES.CANCELLING
                && !current?.events.some(({ event }) => event === 'recorder-error')) finish('cancelled');
        })
    );
}

/** Stops listening. For tests and teardown. */
export function stopMicrophoneDiagnostics() {
    unsubscribers.splice(0).forEach((off) => off?.());
    listening = false;
    lastDeviceChangeAt = null;
    current = null;
}

/**
 * Opens a record the moment Record is pressed, before any step that could
 * hang. Each step then notes itself as it finishes, so a start that freezes
 * shows the last step it reached. An earlier record still open is closed as
 * superseded.
 */
export function startMicrophoneAttempt() {
    if (current) finish('superseded');
    openRecord();
    saveOpen();
}

/**
 * Adds what the browser opened once it has handed over its stream.
 *
 * @param {Object} details
 * @param {MediaStream} details.stream - The stream the browser opened
 * @param {string} details.requested - 'preferred' or 'system-default'
 * @param {string} [details.requestedLabel] - Label of the microphone asked for
 * @param {boolean} [details.usedBrowserDefaults] - True when the app's constraints were rejected
 * @param {number} [details.browserGrantMs] - How long the browser took to hand over the microphone
 */
export function beginMicrophoneRecord({
    stream, requested, requestedLabel = '', usedBrowserDefaults = false, browserGrantMs = null
}) {
    if (!current) openRecord();
    const track = stream?.getAudioTracks?.()?.[0];
    const settings = track?.getSettings?.() || {};
    Object.assign(current, {
        requested,
        requestedLabel,
        openedLabel: track?.label || '',
        usedBrowserDefaults,
        track: {
            readyState: track?.readyState ?? null,
            muted: track?.muted ?? null,
            sampleRate: settings.sampleRate ?? null,
            channelCount: settings.channelCount ?? null,
            autoGainControl: settings.autoGainControl ?? null,
            noiseSuppression: settings.noiseSuppression ?? null,
            echoCancellation: settings.echoCancellation ?? null
        }
    });
    current.timings.browserGrantMs = browserGrantMs === null ? null : Math.round(browserGrantMs);
    saveOpen();
}

/**
 * Adds one input level sample, 0 to 1, from the level bars.
 * @param {number} level
 */
export function noteMicrophoneLevel(level) {
    if (!current || !Number.isFinite(level)) return;
    const levels = current.levels;
    levels.samples += 1;
    levels.sum += level;
    if (level >= PINNED_LEVEL) levels.pinned += 1;
    if (level < SILENT_LEVEL) levels.silent += 1;
}

/**
 * Adds how long each step took between pressing Record and the recording
 * starting: the sign-in check, getting the microphone (which includes the
 * browser's grant), and setting up the capture.
 *
 * @param {Object<string, number>} timings - Durations in milliseconds
 */
export function noteMicrophoneTimings(timings) {
    if (!current) return;
    for (const [name, ms] of Object.entries(timings)) {
        if (Number.isFinite(ms)) current.timings[name] = Math.round(ms);
    }
    saveOpen();
}

/**
 * Notes a step of the start, or something that happened during the
 * recording, with its time from pressing Record.
 * @param {string} event - A short fixed name, such as 'microphone-granted' or 'track-ended'
 */
export function noteMicrophoneEvent(event) {
    if (!current) return;
    current.events.push({ event, atMs: Date.now() - Date.parse(current.startedAt) });
    saveOpen();
}

/** @returns {Array<Object>} The kept records, oldest first. */
export function readMicrophoneDiagnostics() {
    return readRecords();
}

/** @returns {string} The kept records as text to paste into a report. */
export function formatMicrophoneDiagnostics() {
    return JSON.stringify({
        app: 'whisper-transcribe',
        copiedAt: new Date().toISOString(),
        userAgent: navigator.userAgent,
        records: readRecords()
    }, null, 2);
}
