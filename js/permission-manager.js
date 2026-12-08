/**
 * @fileoverview Manages microphone permissions and user notifications
 */
import { MESSAGES, DEFAULT_RESET_STATUS, STORAGE_KEYS, RECORDING_ENVIRONMENTS } from './constants.js';
import { eventBus, APP_EVENTS } from './event-bus.js';
import {
    readPreferredInputDevice,
    resolveInputDevice,
    waitForInputDevicesToSettle,
    watchInputDeviceChanges
} from './input-device.js';
import { beginMicrophoneRecord, noteMicrophoneEvent } from './microphone-diagnostics.js';
import { logger } from './logger.js';
import { errorHandler } from './error-handler.js';

/**
 * Manages microphone permission requests and status notifications.
 */
export class PermissionManager {
    constructor() {
        this.permissionStatus = null;
        this.permissionStatusResult = null;
        this.permissionStatusChangeHandler = this.handlePermissionStatusChange.bind(this);
        this.microphoneStream = null;
        watchInputDeviceChanges();
    }
    
    /**
     * Check if the browser supports the required APIs
     */
    /**
     * Check if the browser supports MediaRecorder and getUserMedia APIs.
     * @static
     * @method checkBrowserSupport
     * @returns {boolean} True if required APIs are available
     */
    /**
     * Enumerate available audio input devices.
     * Labels are only available after mic permission has been granted.
     * @static
     * @returns {Promise<Array<{deviceId: string, label: string, groupId: string}>>}
     */
    static async getAvailableDevices() {
        try {
            if (!navigator.mediaDevices?.enumerateDevices) return [];
            const devices = await navigator.mediaDevices.enumerateDevices();
            return devices
                .filter(d => d.kind === 'audioinput')
                .map((d, i) => ({
                    deviceId: d.deviceId,
                    label: d.label || `Microphone ${i + 1}`,
                    groupId: d.groupId || ''
                }));
        } catch {
            return [];
        }
    }

    static checkBrowserSupport() {
        return !!(window.MediaRecorder &&
                 navigator.mediaDevices &&
                 navigator.mediaDevices.getUserMedia);
    }
    
    /**
     * Get the current microphone permission status
     * @returns {Promise<PermissionState>} 'granted', 'denied', 'prompt', or null
     */
    /**
     * Retrieves current microphone permission status via Permissions API.
     * @async
     * @method getPermissionStatus
     * @returns {Promise<string|null>} 'granted', 'denied', 'prompt', or null if unavailable
     */
    async getPermissionStatus() {
        try {
            // Check if Permissions API is available
            if ('permissions' in navigator) {
                const result = await navigator.permissions.query({ name: 'microphone' });
                this.permissionStatus = result.state;

                if (result !== this.permissionStatusResult) {
                    if (this.permissionStatusResult) {
                        if (typeof this.permissionStatusResult.removeEventListener !== 'function') {
                            return result.state;
                        }

                        try {
                            this.permissionStatusResult.removeEventListener(
                                'change', this.permissionStatusChangeHandler
                            );
                        } catch {
                            return result.state;
                        }
                    }

                    if (typeof result.addEventListener === 'function') {
                        result.addEventListener('change', this.permissionStatusChangeHandler);
                        this.permissionStatusResult = result;
                    } else {
                        this.permissionStatusResult = null;
                    }
                }
                
                return result.state;
            }
        } catch (error) {
            const permLogger = logger.child('PermissionManager');
            permLogger.debug('Permissions API not available or error:', error);
        }
        
        // Fallback: we don't know the status
        return null;
    }

    /**
     * Updates the cached permission state after a Permissions API change event.
     *
     * @method handlePermissionStatusChange
     * @param {Event} event - Permissions API change event
     * @returns {void}
     */
    handlePermissionStatusChange(event) {
        const status = event?.target || this.permissionStatusResult;
        if (!status) return;

        this.permissionStatus = status.state;
        this.handlePermissionChange(status.state);
    }
    
    /**
     * Request microphone access and handle all possible outcomes
     * @returns {Promise<MediaStream|null>} The audio stream or null if failed
     */
    /**
     * Requests microphone access, emits events for success or errors.
     * @async
     * @method requestMicrophoneAccess
     * @returns {Promise<MediaStream|null>} The media stream if granted, otherwise null
     */
    async requestMicrophoneAccess() {
        try {
            // First check browser support
            if (!PermissionManager.checkBrowserSupport()) {
                eventBus.emit(APP_EVENTS.UI_STATUS_UPDATE, {
                    message: MESSAGES.BROWSER_NOT_SUPPORTED,
                    type: 'error'
                });
                eventBus.emit(APP_EVENTS.PERMISSION_ERROR, {
                    error: 'Browser not supported'
                });
                return null;
            }
            
            // Check current permission status
            const currentStatus = await this.getPermissionStatus();
            noteMicrophoneEvent('permission-checked');
            // Right after a microphone is plugged in or unplugged, the browser can
            // still list and hand over the old one, so the request waits for it to settle.
            if (await waitForInputDevicesToSettle()) noteMicrophoneEvent('devices-settled');
            const permLogger = logger.child('PermissionManager');
            permLogger.debug('Current permission status:', currentStatus);
            
            // Select audio constraints based on recording environment profile
            const environment = localStorage.getItem(STORAGE_KEYS.RECORDING_ENVIRONMENT)
                || RECORDING_ENVIRONMENTS.QUIET;
            const isNoisy = environment === RECORDING_ENVIRONMENTS.NOISY;
            // The preferred microphone when it is connected; otherwise no deviceId,
            // so the browser records from the system default input.
            const preferred = readPreferredInputDevice();
            let devices = preferred ? await PermissionManager.getAvailableDevices() : [];
            // A change while the list was read makes the list stale, so read it again once settled.
            while (preferred && await waitForInputDevicesToSettle()) {
                noteMicrophoneEvent('devices-settled');
                devices = await PermissionManager.getAvailableDevices();
            }
            const { device, preferredConnected } = preferred
                ? resolveInputDevice(devices, preferred)
                : { device: null, preferredConnected: false };
            if (preferred) noteMicrophoneEvent('devices-listed');
            const audioConstraints = {
                autoGainControl: isNoisy,
                noiseSuppression: isNoisy,
                echoCancellation: false,
                sampleRate: 44100
            };
            if (preferredConnected) {
                audioConstraints.deviceId = { exact: device.deviceId };
            }
            permLogger.debug('Requesting audio constraints:', audioConstraints);

            let stream;
            let usedBrowserDefaults = false;
            const getUserMediaStartedAt = performance.now();
            noteMicrophoneEvent('microphone-requested');
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: audioConstraints
                });
            } catch (constraintError) {
                // Some device/browser combos reject strict constraints —
                // fall back to defaults so recording still works
                if (constraintError.name === 'OverconstrainedError' ||
                    constraintError.name === 'ConstraintNotSatisfiedError' ||
                    constraintError.name === 'NotSupportedError') {
                    permLogger.warn('Optimal audio constraints rejected, falling back to defaults');
                    noteMicrophoneEvent('microphone-requested-with-defaults');
                    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    usedBrowserDefaults = true;
                } else {
                    throw constraintError;
                }
            }

            this.microphoneStream = stream;
            noteMicrophoneEvent('microphone-granted');
            beginMicrophoneRecord({
                stream,
                requested: preferredConnected ? 'preferred' : 'system-default',
                requestedLabel: device?.label || '',
                usedBrowserDefaults,
                browserGrantMs: performance.now() - getUserMediaStartedAt
            });

            // Log actual applied settings — browsers treat constraints as hints
            const track = stream.getAudioTracks?.()?.[0];
            if (track?.getSettings) {
                const applied = track.getSettings();
                permLogger.info('Applied audio settings:', {
                    autoGainControl: applied.autoGainControl,
                    noiseSuppression: applied.noiseSuppression,
                    echoCancellation: applied.echoCancellation,
                    sampleRate: applied.sampleRate,
                    channelCount: applied.channelCount
                });
            }

            eventBus.emit(APP_EVENTS.PERMISSION_GRANTED);
            eventBus.emit(APP_EVENTS.UI_STATUS_UPDATE, {
                message: MESSAGES.MICROPHONE_ACCESS_GRANTED,
                type: 'success',
                temporary: true
            });
            
            return stream;
            
        } catch (error) {
            // Standardized error handling
            errorHandler.handleError(error, { module: 'PermissionManager' });
            return this.handlePermissionError(error);
        }
    }
    
    /**
     * Handle various permission errors with specific messages
     * @param {Error} error The error from getUserMedia
     * @returns {null} Always returns null to indicate failure
     */
    /**
     * Handles errors from getUserMedia and emits appropriate UI events.
     * @method handlePermissionError
     * @param {Error} error - Error thrown by getUserMedia
     * @returns {null}
     */
    handlePermissionError(error) {
        const permLogger = logger.child('PermissionManager');
        permLogger.error('Permission error:', error);
        
        let message = '';
        let eventData = { error: error.name, message: error.message };
        
        switch (error.name) {
            case 'NotAllowedError':
            case 'PermissionDeniedError':
                // Provide browser-specific instructions for Chrome
                if (navigator.userAgent.includes('Chrome')) {
                    message = MESSAGES.PERMISSION_CHROME;
                } else {
                    message = MESSAGES.PERMISSION_DENIED;
                }
                eventBus.emit(APP_EVENTS.PERMISSION_DENIED, eventData);
                break;
                
            case 'NotFoundError':
            case 'DevicesNotFoundError':
                message = MESSAGES.NO_MICROPHONE;
                break;
                
            case 'NotReadableError':
            case 'TrackStartError':
                message = MESSAGES.MICROPHONE_IN_USE;
                break;
                
            case 'OverconstrainedError':
            case 'ConstraintNotSatisfiedError':
                message = MESSAGES.MICROPHONE_NOT_SUITABLE;
                break;
                
            case 'TypeError':
                message = MESSAGES.INVALID_REQUEST;
                break;
                
            default:
                message = `${MESSAGES.MICROPHONE_ERROR_PREFIX}${error.message}`;
        }
        
        eventBus.emit(APP_EVENTS.UI_STATUS_UPDATE, {
            message,
            type: 'error'
        });
        
        eventBus.emit(APP_EVENTS.PERMISSION_ERROR, {
            ...eventData,
            userMessage: message
        });
        
        return null;
    }
    
    /**
     * Handle permission state changes
     * @param {PermissionState} state The new permission state
     */
    /**
     * Reacts to permission status changes and emits events accordingly.
     * @method handlePermissionChange
     * @param {string} state - New permission state ('granted', 'denied', 'prompt')
     */
    handlePermissionChange(state) {
        const permLogger = logger.child('PermissionManager');
        permLogger.info('Permission state changed to:', state);
        
        eventBus.emit(APP_EVENTS.PERMISSION_STATUS_CHANGED, { state });
        
        switch (state) {
            case 'granted':
                eventBus.emit(APP_EVENTS.PERMISSION_GRANTED);
                break;
                
            case 'denied':
                eventBus.emit(APP_EVENTS.PERMISSION_DENIED);
                eventBus.emit(APP_EVENTS.UI_STATUS_UPDATE, {
                    message: MESSAGES.PERMISSION_DENIED,
                    type: 'error'
                });
                break;
                
            case 'prompt':
                // User closed the permission dialog without choosing
                eventBus.emit(APP_EVENTS.UI_STATUS_UPDATE, {
                    message: DEFAULT_RESET_STATUS,
                    type: 'info'
                });
                break;
        }
    }
    
    /**
     * Stop and clean up the microphone stream
     */
    /**
     * Stops all tracks on the active microphone MediaStream.
     * @method stopMicrophoneStream
     * @returns {void}
     */
    stopMicrophoneStream() {
        if (this.microphoneStream) {
            this.microphoneStream.getTracks().forEach(track => {
                track.stop();
            });
            this.microphoneStream = null;
        }
    }

    /**
     * Removes the permission listener and stops the stream owned by this manager.
     *
     * @method destroy
     * @returns {void}
     */
    destroy() {
        if (this.permissionStatusResult) {
            try {
                this.permissionStatusResult.removeEventListener?.(
                    'change', this.permissionStatusChangeHandler
                );
            } catch {
                // Older Permissions API implementations may not support removal.
            }
            this.permissionStatusResult = null;
        }

        this.stopMicrophoneStream();
    }
    
    /**
     * Check if we currently have an active microphone stream
     * @returns {boolean}
     */
    hasActiveStream() {
        return this.microphoneStream !== null && 
               this.microphoneStream.active &&
               this.microphoneStream.getTracks().some(track => track.readyState === 'live');
    }
    
    /**
     * Re-request permissions after they were denied
     * This provides instructions to the user
     */
    async retryPermissionRequest() {
        const status = await this.getPermissionStatus();
        
        if (status === 'denied') {
            // Show instructions for different browsers
            const userAgent = navigator.userAgent.toLowerCase();
            let instructions = '';
            
            if (userAgent.includes('chrome') || userAgent.includes('edge')) {
                instructions = MESSAGES.PERMISSION_CHROME;
            } else if (userAgent.includes('firefox')) {
                instructions = MESSAGES.PERMISSION_FIREFOX;
            } else if (userAgent.includes('safari')) {
                instructions = MESSAGES.PERMISSION_SAFARI;
            } else {
                instructions = MESSAGES.PERMISSION_DEFAULT;
            }
            
            eventBus.emit(APP_EVENTS.UI_STATUS_UPDATE, {
                message: instructions,
                type: 'error'
            });
            
            return null;
        }
        
        // Try requesting again
        return this.requestMicrophoneAccess();
    }
}
