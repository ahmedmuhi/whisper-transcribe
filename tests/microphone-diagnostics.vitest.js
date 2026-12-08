/**
 * @fileoverview The local record of how recordings used the microphone.
 */

import { vi } from 'vitest';
import { APP_EVENTS, eventBus } from '../js/event-bus.js';
import { RECORDING_STATES, STORAGE_KEYS } from '../js/constants.js';
import {
    MICROPHONE_DIAGNOSTICS_LIMIT,
    beginMicrophoneRecord,
    formatMicrophoneDiagnostics,
    initMicrophoneDiagnostics,
    noteMicrophoneEvent,
    noteMicrophoneLevel,
    noteMicrophoneTimings,
    readMicrophoneDiagnostics,
    stopMicrophoneDiagnostics
} from '../js/microphone-diagnostics.js';

function streamWith(track) {
    return { getAudioTracks: () => [track] };
}

const builtInTrack = {
    label: 'Microphone Array (Fixture Built-in)',
    readyState: 'live',
    muted: false,
    getSettings: () => ({
        sampleRate: 48000,
        channelCount: 1,
        autoGainControl: false,
        noiseSuppression: false,
        echoCancellation: false
    })
};

describe('microphone diagnostics', () => {
    let deviceChangeListeners;

    beforeEach(() => {
        localStorage.clear();
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-08T05:00:00Z'));
        deviceChangeListeners = new Set();
        navigator.mediaDevices.addEventListener = vi.fn((type, listener) => {
            if (type === 'devicechange') deviceChangeListeners.add(listener);
        });
        navigator.mediaDevices.removeEventListener = vi.fn((type, listener) => deviceChangeListeners.delete(listener));
        initMicrophoneDiagnostics();
    });

    afterEach(() => {
        stopMicrophoneDiagnostics();
        vi.useRealTimers();
        delete navigator.mediaDevices.addEventListener;
        delete navigator.mediaDevices.removeEventListener;
    });

    it('records which microphone was asked for and opened, and how long after a microphone change', () => {
        deviceChangeListeners.forEach((listener) => listener());
        vi.advanceTimersByTime(3000);

        beginMicrophoneRecord({ stream: streamWith(builtInTrack), requested: 'system-default', requestedLabel: 'Microphone Array (Fixture Built-in)' });
        eventBus.emit(APP_EVENTS.UI_TRANSCRIPTION_READY, { text: 'never kept' });

        const [record] = readMicrophoneDiagnostics();
        expect(record).toMatchObject({
            msSinceDeviceChange: 3000,
            requested: 'system-default',
            openedLabel: 'Microphone Array (Fixture Built-in)',
            usedBrowserDefaults: false,
            track: { readyState: 'live', muted: false, sampleRate: 48000, echoCancellation: false },
            outcome: 'transcribed'
        });
        expect(JSON.stringify(record)).not.toContain('never kept');
    });

    it('summarises the level so stuck bars show as a pinned share', () => {
        beginMicrophoneRecord({ stream: streamWith(builtInTrack), requested: 'preferred' });
        [1, 1, 1, 0].forEach(noteMicrophoneLevel);
        eventBus.emit(APP_EVENTS.UI_TRANSCRIPTION_READY, { text: '' });

        expect(readMicrophoneDiagnostics()[0].level).toEqual({
            samples: 4,
            average: 0.75,
            pinnedShare: 0.75,
            silentShare: 0.25
        });
    });

    it('keeps the error and the events of a failed recording', () => {
        beginMicrophoneRecord({ stream: streamWith(builtInTrack), requested: 'system-default' });
        vi.advanceTimersByTime(1200);
        noteMicrophoneEvent('pieces-capture-incomplete');
        eventBus.emit(APP_EVENTS.RECORDING_STATE_CHANGED, {
            newState: RECORDING_STATES.ERROR,
            oldState: RECORDING_STATES.PROCESSING,
            error: 'The selected audio could not be decoded. Choose another file.'
        });

        const [record] = readMicrophoneDiagnostics();
        expect(record.outcome).toBe('error');
        expect(record.error).toBe('The selected audio could not be decoded. Choose another file.');
        expect(record.events).toEqual([{ event: 'pieces-capture-incomplete', atMs: 1200 }]);
    });

    it('records how long each step took before the recording started', () => {
        beginMicrophoneRecord({ stream: streamWith(builtInTrack), requested: 'preferred', browserGrantMs: 812.4 });
        noteMicrophoneTimings({ signInCheckMs: 40.2, microphoneMs: 900.6, captureSetupMs: 120, totalMs: 1070.9 });
        eventBus.emit(APP_EVENTS.UI_TRANSCRIPTION_READY, { text: '' });

        expect(readMicrophoneDiagnostics()[0].timings).toEqual({
            browserGrantMs: 812,
            signInCheckMs: 40,
            microphoneMs: 901,
            captureSetupMs: 120,
            totalMs: 1071
        });
    });

    it('removes any address from the error text before keeping it', () => {
        beginMicrophoneRecord({ stream: streamWith(builtInTrack), requested: 'preferred' });
        eventBus.emit(APP_EVENTS.RECORDING_STATE_CHANGED, {
            newState: RECORDING_STATES.ERROR,
            oldState: RECORDING_STATES.PROCESSING,
            error: 'Request to https://fixture.invalid/speech?x=1 failed'
        });

        expect(readMicrophoneDiagnostics()[0].error).toBe('Request to [address removed] failed');
    });

    it('keeps the error of a recorder failure that passes through a cancel on its way to ERROR', () => {
        beginMicrophoneRecord({ stream: streamWith(builtInTrack), requested: 'preferred' });
        noteMicrophoneEvent('recorder-error');
        eventBus.emit(APP_EVENTS.RECORDING_STATE_CHANGED, { newState: RECORDING_STATES.IDLE, oldState: RECORDING_STATES.CANCELLING });
        eventBus.emit(APP_EVENTS.RECORDING_STATE_CHANGED, {
            newState: RECORDING_STATES.ERROR,
            oldState: RECORDING_STATES.IDLE,
            error: 'MediaRecorder error'
        });

        const records = readMicrophoneDiagnostics();
        expect(records).toHaveLength(1);
        expect(records[0]).toMatchObject({ outcome: 'error', error: 'MediaRecorder error' });
    });

    it('records an ordinary cancel as cancelled', () => {
        beginMicrophoneRecord({ stream: streamWith(builtInTrack), requested: 'preferred' });
        eventBus.emit(APP_EVENTS.RECORDING_STATE_CHANGED, { newState: RECORDING_STATES.IDLE, oldState: RECORDING_STATES.CANCELLING });

        expect(readMicrophoneDiagnostics()[0].outcome).toBe('cancelled');
    });

    it('keeps only the last records', () => {
        for (let i = 0; i < MICROPHONE_DIAGNOSTICS_LIMIT + 5; i++) {
            beginMicrophoneRecord({ stream: streamWith(builtInTrack), requested: 'preferred', requestedLabel: `mic ${i}` });
            eventBus.emit(APP_EVENTS.UI_TRANSCRIPTION_READY, { text: '' });
        }

        const records = readMicrophoneDiagnostics();
        expect(records).toHaveLength(MICROPHONE_DIAGNOSTICS_LIMIT);
        expect(records.at(-1).requestedLabel).toBe(`mic ${MICROPHONE_DIAGNOSTICS_LIMIT + 4}`);
    });

    it('ignores a transcript that arrives with no open record, such as an uploaded file', () => {
        eventBus.emit(APP_EVENTS.UI_TRANSCRIPTION_READY, { text: '' });
        expect(readMicrophoneDiagnostics()).toEqual([]);
    });

    it('survives unreadable stored records', () => {
        localStorage.setItem(STORAGE_KEYS.MICROPHONE_DIAGNOSTICS, 'not json');
        expect(readMicrophoneDiagnostics()).toEqual([]);
        expect(JSON.parse(formatMicrophoneDiagnostics()).records).toEqual([]);
    });
});
