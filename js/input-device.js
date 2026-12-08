/**
 * @fileoverview The preferred microphone and which microphone a recording uses.
 *
 * The User's preferred microphone is the one they last picked in the Input
 * device list. It is remembered while it is unplugged. A recording uses it when
 * it is connected and the system default input otherwise. The preference is
 * matched by device id first and by label second, because Windows can give the
 * same microphone a new id on another USB port.
 */

import { STORAGE_KEYS, INPUT_DEVICE_ALIAS_IDS } from './constants.js';

/**
 * Reads the saved preferred microphone. An alias id saved by an older version
 * ('default' or 'communications') no longer names a list entry, so it is
 * cleared and the User has no preference.
 *
 * @returns {{deviceId: string, label: string}|null}
 */
export function readPreferredInputDevice() {
    const deviceId = localStorage.getItem(STORAGE_KEYS.INPUT_DEVICE) || '';
    if (!deviceId) return null;
    if (INPUT_DEVICE_ALIAS_IDS.includes(deviceId)) {
        clearPreferredInputDevice();
        return null;
    }
    return { deviceId, label: localStorage.getItem(STORAGE_KEYS.INPUT_DEVICE_LABEL) || '' };
}

/**
 * Saves the microphone the User picked as the preferred microphone.
 *
 * @param {{deviceId: string, label?: string}} device
 */
export function savePreferredInputDevice({ deviceId, label = '' }) {
    localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, deviceId);
    if (label) localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE_LABEL, label);
    else localStorage.removeItem(STORAGE_KEYS.INPUT_DEVICE_LABEL);
}

/** Removes the preference, so recordings follow the system default input. */
export function clearPreferredInputDevice() {
    localStorage.removeItem(STORAGE_KEYS.INPUT_DEVICE);
    localStorage.removeItem(STORAGE_KEYS.INPUT_DEVICE_LABEL);
}

/**
 * Finds the real microphone behind the browser's 'default' alias. Chromium
 * gives the alias the same groupId as the real device and labels it
 * "Default - <label>". Browsers without the alias list the default first.
 *
 * @param {Array<{deviceId: string, label: string, groupId?: string}>} devices - audio inputs
 * @returns {{deviceId: string, label: string}|null}
 */
export function findSystemDefaultInputDevice(devices) {
    const realDevices = devices.filter((device) => !INPUT_DEVICE_ALIAS_IDS.includes(device.deviceId));
    const alias = devices.find((device) => device.deviceId === 'default');
    if (alias) {
        const byGroup = alias.groupId
            ? realDevices.filter((device) => device.groupId === alias.groupId)
            : [];
        if (byGroup.length === 1) return byGroup[0];
        const byLabel = realDevices.find((device) => device.label && alias.label.endsWith(` - ${device.label}`));
        if (byLabel) return byLabel;
    }
    return realDevices[0] || null;
}

/**
 * Decides which microphone the next recording uses.
 *
 * @param {Array<{deviceId: string, label: string, groupId?: string}>} devices - audio inputs
 * @param {{deviceId: string, label: string}|null} preferred
 * @returns {{device: {deviceId: string, label: string}|null, preferredConnected: boolean}}
 *   `device` is null when no microphone can be named, and the browser then
 *   picks the system default itself.
 */
export function resolveInputDevice(devices, preferred) {
    const realDevices = devices.filter((device) => !INPUT_DEVICE_ALIAS_IDS.includes(device.deviceId));
    if (preferred) {
        const match = realDevices.find((device) => device.deviceId === preferred.deviceId)
            || (preferred.label && realDevices.find((device) => device.label === preferred.label));
        if (match) return { device: match, preferredConnected: true };
    }
    return { device: findSystemDefaultInputDevice(devices), preferredConnected: false };
}
