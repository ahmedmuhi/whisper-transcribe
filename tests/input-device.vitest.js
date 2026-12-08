/**
 * @fileoverview Which microphone a recording uses, and the saved preferred microphone.
 */

import {
    findSystemDefaultInputDevice,
    readPreferredInputDevice,
    resolveInputDevice,
    savePreferredInputDevice
} from '../js/input-device.js';
import { STORAGE_KEYS } from '../js/constants.js';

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
