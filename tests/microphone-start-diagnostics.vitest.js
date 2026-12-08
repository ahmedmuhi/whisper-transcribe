/**
 * @fileoverview The diagnostics record of a start that has not finished:
 * opened at the click, saved at each step, and kept when the start hangs.
 */

import { vi } from 'vitest';
import { APP_EVENTS, eventBus } from '../js/event-bus.js';
import { RECORDING_STATES, STORAGE_KEYS } from '../js/constants.js';
import {
    beginMicrophoneRecord,
    formatMicrophoneDiagnostics,
    initMicrophoneDiagnostics,
    noteMicrophoneEvent,
    readMicrophoneDiagnostics,
    startMicrophoneAttempt,
    stopMicrophoneDiagnostics
} from '../js/microphone-diagnostics.js';

const stream = {
    getAudioTracks: () => [{
        label: 'Microphone Array (Fixture Built-in)',
        readyState: 'live',
        muted: false,
        getSettings: () => ({ sampleRate: 48000 })
    }]
};

function events(record) {
    return record.events.map(({ event }) => event);
}

describe('microphone start diagnostics', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-08T05:00:00Z'));
        initMicrophoneDiagnostics();
    });

    afterEach(() => {
        stopMicrophoneDiagnostics();
        vi.useRealTimers();
    });

    it('keeps a start that hangs as an unfinished record showing the last step it reached', () => {
        startMicrophoneAttempt();
        vi.advanceTimersByTime(40);
        noteMicrophoneEvent('signed-in');
        noteMicrophoneEvent('permission-checked');
        vi.advanceTimersByTime(1500);
        noteMicrophoneEvent('devices-listed');
        noteMicrophoneEvent('microphone-requested');

        const [record] = readMicrophoneDiagnostics();
        expect(record.outcome).toBe('unfinished');
        expect(events(record)).toEqual(['signed-in', 'permission-checked', 'devices-listed', 'microphone-requested']);
        expect(record.events.at(-1).atMs).toBe(1540);
        expect(JSON.parse(formatMicrophoneDiagnostics()).records).toEqual([record]);
    });

    it('replaces the unfinished copy when the recording finishes, leaving one record', () => {
        startMicrophoneAttempt();
        noteMicrophoneEvent('microphone-requested');
        beginMicrophoneRecord({ stream, requested: 'system-default', browserGrantMs: 120 });
        noteMicrophoneEvent('recording');
        eventBus.emit(APP_EVENTS.UI_TRANSCRIPTION_READY, { text: 'fixture' });

        const records = readMicrophoneDiagnostics();
        expect(records).toHaveLength(1);
        expect(records[0]).toMatchObject({
            outcome: 'transcribed',
            requested: 'system-default',
            openedLabel: 'Microphone Array (Fixture Built-in)',
            timings: { browserGrantMs: 120 }
        });
        expect(events(records[0])).toEqual(['microphone-requested', 'recording']);
    });

    it('records a start that gives up before recording as not started', () => {
        startMicrophoneAttempt();
        noteMicrophoneEvent('permission-checked');
        eventBus.emit(APP_EVENTS.RECORDING_STATE_CHANGED, {
            newState: RECORDING_STATES.IDLE, oldState: RECORDING_STATES.INITIALIZING
        });

        const [record] = readMicrophoneDiagnostics();
        expect(record.outcome).toBe('not-started');
        expect(events(record)).toEqual(['permission-checked']);
    });

    it('closes a start still open as superseded when Record is pressed again', () => {
        startMicrophoneAttempt();
        noteMicrophoneEvent('microphone-requested');
        vi.advanceTimersByTime(5000);
        startMicrophoneAttempt();

        const records = readMicrophoneDiagnostics();
        expect(records.map(({ outcome }) => outcome)).toEqual(['superseded', 'unfinished']);
        expect(events(records[0])).toEqual(['microphone-requested']);
    });

    it('keeps the unfinished record when the page is reloaded during a stuck start', () => {
        startMicrophoneAttempt();
        noteMicrophoneEvent('microphone-requested');
        // A reload clears the module state but not the stored records.
        stopMicrophoneDiagnostics();
        initMicrophoneDiagnostics();
        vi.advanceTimersByTime(30_000);
        startMicrophoneAttempt();

        const records = readMicrophoneDiagnostics();
        expect(records.map(({ outcome }) => outcome)).toEqual(['unfinished', 'unfinished']);
        expect(events(records[0])).toEqual(['microphone-requested']);
    });

    it('replaces its own unfinished copy when another tab saved a record after it', () => {
        startMicrophoneAttempt();
        noteMicrophoneEvent('microphone-requested');
        const otherTab = { startedAt: '2026-12-08T05:00:00.500Z', outcome: 'unfinished', events: [] };
        localStorage.setItem(STORAGE_KEYS.MICROPHONE_DIAGNOSTICS, JSON.stringify([...readMicrophoneDiagnostics(), otherTab]));
        noteMicrophoneEvent('microphone-granted');
        eventBus.emit(APP_EVENTS.UI_TRANSCRIPTION_READY, { text: 'fixture' });

        const records = readMicrophoneDiagnostics();
        expect(records).toHaveLength(2);
        expect(records[0].outcome).toBe('transcribed');
        expect(events(records[0])).toEqual(['microphone-requested', 'microphone-granted']);
        expect(records[1]).toEqual(otherTab);
    });
});
