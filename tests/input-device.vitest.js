/**
 * @fileoverview Which microphone a recording uses, and the saved preferred microphone.
 */

import {
    findSystemDefaultInputDevice,
    readPreferredInputDevice,
    resolveInputDevice,
    savePreferredInputDevice
} from '../js/input-device.js';
import { vi } from 'vitest';
import { INPUT_DEVICE_SETTLE_MS, STORAGE_KEYS } from '../js/constants.js';

const macDevices = [
    { deviceId: 'default', label: 'Default - Fixture Built-in Microphone', groupId: 'g-built-in' },
    { deviceId: 'built-in-id', label: 'Fixture Built-in Microphone', groupId: 'g-built-in' },
    { deviceId: 'usb-id', label: 'Fixture USB Mic', groupId: 'g-usb' }
];

describe('input device resolution', () => {
    beforeEach(() => localStorage.clear());

    it('uses the preferred microphone while it is connected', () => {
        expect(resolveInputDevice(macDevices, { deviceId: 'usb-id', label: 'Fixture USB Mic' }))
            .toEqual({ device: macDevices[2], preferredConnected: true });
    });

    it('matches the preferred microphone by label when its id has changed', () => {
        const result = resolveInputDevice(macDevices, { deviceId: 'old-id', label: 'Fixture USB Mic' });
        expect(result).toEqual({ device: macDevices[2], preferredConnected: true });
    });

    it('falls back to the real microphone behind the default alias while the preferred one is unplugged', () => {
        const unplugged = macDevices.slice(0, 2);
        expect(resolveInputDevice(unplugged, { deviceId: 'usb-id', label: 'Fixture USB Mic' }))
            .toEqual({ device: unplugged[1], preferredConnected: false });
    });

    it('finds the default microphone by label when the browser gives no groupId', () => {
        const devices = [
            { deviceId: 'default', label: 'Default - Microphone (Fixture Built-in)' },
            { deviceId: 'communications', label: 'Communications - Microphone (Fixture USB Mic)' },
            { deviceId: 'usb-id', label: 'Microphone (Fixture USB Mic)' },
            { deviceId: 'array-id', label: 'Microphone (Fixture Built-in)' }
        ];
        expect(findSystemDefaultInputDevice(devices)).toBe(devices[3]);
    });

    it('takes the first microphone when the browser lists no default alias', () => {
        const devices = [
            { deviceId: 'built-in-id', label: 'Fixture Built-in Microphone' },
            { deviceId: 'usb-id', label: 'Fixture USB Mic' }
        ];
        expect(findSystemDefaultInputDevice(devices)).toBe(devices[0]);
    });

    it('names no microphone when none is connected', () => {
        expect(resolveInputDevice([], null)).toEqual({ device: null, preferredConnected: false });
    });

    it('saves and reads the preferred microphone with its label', () => {
        savePreferredInputDevice({ deviceId: 'usb-id', label: 'Fixture USB Mic' });
        expect(readPreferredInputDevice()).toEqual({ deviceId: 'usb-id', label: 'Fixture USB Mic' });
    });

    it('clears an old alias choice such as Communications', () => {
        localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, 'communications');
        expect(readPreferredInputDevice()).toBeNull();
        expect(localStorage.getItem(STORAGE_KEYS.INPUT_DEVICE)).toBeNull();
    });
});

describe('waiting for microphones to settle after a change', () => {
    let changeListeners;

    beforeEach(() => {
        vi.useFakeTimers();
        changeListeners = [];
        navigator.mediaDevices.addEventListener = vi.fn((type, listener) => {
            if (type === 'devicechange') changeListeners.push(listener);
        });
    });

    afterEach(async () => {
        // Let any recent change age out so the next test starts settled.
        await vi.advanceTimersByTimeAsync(INPUT_DEVICE_SETTLE_MS);
        vi.useRealTimers();
    });

    async function loadFreshModule() {
        vi.resetModules();
        const module = await import('../js/input-device.js');
        module.watchInputDeviceChanges();
        return module;
    }

    it('does not wait when no microphone has changed', async () => {
        const { waitForInputDevicesToSettle } = await loadFreshModule();
        await expect(waitForInputDevicesToSettle()).resolves.toBe(false);
    });

    it('waits until the settle time has passed since a microphone was unplugged', async () => {
        const { waitForInputDevicesToSettle } = await loadFreshModule();
        changeListeners.forEach((listener) => listener());
        vi.advanceTimersByTime(500);

        let settled = false;
        const waiting = waitForInputDevicesToSettle().then((waited) => { settled = waited; });
        await vi.advanceTimersByTimeAsync(INPUT_DEVICE_SETTLE_MS - 501);
        expect(settled).toBe(false);

        await vi.advanceTimersByTimeAsync(1);
        await waiting;
        expect(settled).toBe(true);
    });

    it('waits again when another change arrives while it waits', async () => {
        const { waitForInputDevicesToSettle } = await loadFreshModule();
        changeListeners.forEach((listener) => listener());

        let done = false;
        const waiting = waitForInputDevicesToSettle().then(() => { done = true; });
        await vi.advanceTimersByTimeAsync(1_000);
        changeListeners.forEach((listener) => listener());
        await vi.advanceTimersByTimeAsync(INPUT_DEVICE_SETTLE_MS - 1);
        expect(done).toBe(false);

        await vi.advanceTimersByTimeAsync(1);
        await waiting;
        expect(done).toBe(true);
    });
});
