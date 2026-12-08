/**
 * @fileoverview Tests for PermissionManager to handle browser permissions.
 * Tests permission request flow, denial scenarios, and status changes.
 */

import { vi } from 'vitest';
import { eventBus, APP_EVENTS } from '../js/event-bus.js';
import { MESSAGES, STORAGE_KEYS, RECORDING_ENVIRONMENTS } from '../js/constants.js';
import { applyDomSpies } from './helpers/test-dom-vitest.js';

// Mock dependencies using standard vi.mock()
vi.mock('../js/status-helper.js', () => ({
    showTemporaryStatus: vi.fn()
}));

vi.mock('../js/logger.js', () => ({
    logger: {
        info: vi.fn(),
        debug: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        child: vi.fn(() => ({
            info: vi.fn(),
            debug: vi.fn(),
            warn: vi.fn(),
            error: vi.fn()
        }))
    }
}));

// Mock browser APIs using Object.defineProperty for ES6 modules
const mockGetUserMedia = vi.fn();
const mockMediaDevices = {
    getUserMedia: mockGetUserMedia,
    enumerateDevices: vi.fn()
};

const mockPermissionResult = {
    state: 'prompt',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
};

const mockPermissions = {
    query: vi.fn().mockResolvedValue(mockPermissionResult)
};

const mockMediaRecorder = vi.fn();

const createTrackedPermissionStatus = (state = 'prompt', supportsRemoval = true) => {
    const listeners = new Set();
    const status = {
        state,
        addEventListener: vi.fn((event, listener) => {
            if (event === 'change') {
                listeners.add(listener);
            }
        }),
        emitChange: () => {
            listeners.forEach(listener => listener({ target: status }));
        }
    };

    if (supportsRemoval) {
        status.removeEventListener = vi.fn((event, listener) => {
            if (event === 'change') {
                listeners.delete(listener);
            }
        });
    }

    return status;
};

// Create mock stream and tracks
const createMockStream = (active = true) => {
    const mockTrack = {
        readyState: active ? 'live' : 'ended',
        stop: vi.fn(),
        enabled: true,
        kind: 'audio',
        getSettings: vi.fn(() => ({
            autoGainControl: false,
            noiseSuppression: false,
            echoCancellation: false,
            sampleRate: 44100,
            channelCount: 1
        }))
    };

    return {
        active,
        getTracks: vi.fn(() => [mockTrack]),
        getAudioTracks: vi.fn(() => [mockTrack]),
        addTrack: vi.fn(),
        removeTrack: vi.fn()
    };
};

// Setup browser API mocks using Object.defineProperty for ES6 modules
Object.defineProperty(global.navigator, 'mediaDevices', {
    value: mockMediaDevices,
    writable: true
});

Object.defineProperty(global.navigator, 'permissions', {
    value: mockPermissions,
    writable: true
});

Object.defineProperty(global.navigator, 'userAgent', {
    value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
    writable: true
});

Object.defineProperty(global.window, 'MediaRecorder', {
    value: mockMediaRecorder,
    writable: true
});

// Import the module after setting up mocks
import { PermissionManager } from '../js/permission-manager.js';

describe('PermissionManager', () => {
    let permissionManager;
    let eventBusEmitSpy;
    
    beforeEach(() => {
        vi.clearAllMocks();
        applyDomSpies();
        
        // Reset mock state and clear previous calls
        mockGetUserMedia.mockReset();
        mockPermissions.query.mockReset();
        mockPermissionResult.addEventListener.mockReset();
        mockPermissionResult.removeEventListener.mockReset();
        
        // Reset permission state to default
        mockPermissionResult.state = 'prompt';
        mockPermissions.query.mockResolvedValue(mockPermissionResult);
        
        // Spy on eventBus emissions
        eventBusEmitSpy = vi.spyOn(eventBus, 'emit');

        // Create PermissionManager instance
        permissionManager = new PermissionManager();
    });
    
    afterEach(() => {
        vi.clearAllMocks();
        applyDomSpies();
    });
    
    describe('Browser Support Detection', () => {
        it('should detect supported browsers', () => {
            // All required APIs are available in the mocks
            expect(PermissionManager.checkBrowserSupport()).toBe(true);
        });
        
        it('should detect unsupported browsers', () => {
            // Temporarily remove MediaRecorder using Object.defineProperty
            Object.defineProperty(global.window, 'MediaRecorder', {
                value: undefined,
                writable: true
            });
            
            expect(PermissionManager.checkBrowserSupport()).toBe(false);
            
            // Restore MediaRecorder
            Object.defineProperty(global.window, 'MediaRecorder', {
                value: mockMediaRecorder,
                writable: true
            });
        });
    });
    
    describe('Permission Request Flow', () => {
        it('should request microphone permission successfully', async () => {
            // Mock successful permission grant
            const mockStream = createMockStream();
            mockGetUserMedia.mockResolvedValueOnce(mockStream);
            
            // Mock permission status
            mockPermissionResult.state = 'granted';
            mockPermissions.query.mockResolvedValueOnce(mockPermissionResult);
            
            const stream = await permissionManager.requestMicrophoneAccess();
            
            expect(stream).toBe(mockStream);
            expect(permissionManager.microphoneStream).toBe(mockStream);
            expect(eventBusEmitSpy).toHaveBeenCalledWith(APP_EVENTS.PERMISSION_GRANTED);
            expect(eventBusEmitSpy).toHaveBeenCalledWith(
                APP_EVENTS.UI_STATUS_UPDATE,
                expect.objectContaining({
                    message: MESSAGES.MICROPHONE_ACCESS_GRANTED,
                    type: 'success'
                })
            );
        });
        
        it('should handle permission denial gracefully', async () => {
            // Mock permission denial error with proper DOMException
            const deniedError = new DOMException('Permission denied', 'NotAllowedError');
            mockGetUserMedia.mockRejectedValueOnce(deniedError);
            
            // Mock permission status
            mockPermissionResult.state = 'denied';
            mockPermissions.query.mockResolvedValueOnce(mockPermissionResult);
            
            const stream = await permissionManager.requestMicrophoneAccess();
            
            expect(stream).toBeNull();
            expect(eventBusEmitSpy).toHaveBeenCalledWith(
                APP_EVENTS.PERMISSION_DENIED,
                expect.objectContaining({ error: 'NotAllowedError' })
            );
        });
        
        it('should handle missing microphone gracefully', async () => {
            // Mock no microphone error with proper DOMException
            const noMicError = new DOMException('No microphone found', 'NotFoundError');
            mockGetUserMedia.mockRejectedValueOnce(noMicError);
            
            const stream = await permissionManager.requestMicrophoneAccess();
            
            expect(stream).toBeNull();
            expect(eventBusEmitSpy).toHaveBeenCalledWith(
                APP_EVENTS.UI_STATUS_UPDATE,
                expect.objectContaining({
                    message: MESSAGES.NO_MICROPHONE,
                    type: 'error'
                })
            );
        });
        
        it('should handle microphone in use error', async () => {
            // Mock microphone in use error with proper DOMException
            const inUseError = new DOMException('Microphone in use', 'NotReadableError');
            mockGetUserMedia.mockRejectedValueOnce(inUseError);
            
            const stream = await permissionManager.requestMicrophoneAccess();
            
            expect(stream).toBeNull();
            expect(eventBusEmitSpy).toHaveBeenCalledWith(
                APP_EVENTS.UI_STATUS_UPDATE,
                expect.objectContaining({
                    message: MESSAGES.MICROPHONE_IN_USE,
                    type: 'error'
                })
            );
        });

        it('should handle invalid request (TypeError) error', async () => {
            // getUserMedia throws TypeError on invalid constraints / insecure context
            const invalidRequestError = new TypeError('Invalid constraints');
            mockGetUserMedia.mockRejectedValueOnce(invalidRequestError);

            const stream = await permissionManager.requestMicrophoneAccess();

            expect(stream).toBeNull();
            // The message must be the defined constant, never the literal string "undefined"
            expect(MESSAGES.INVALID_REQUEST).toBeDefined();
            expect(eventBusEmitSpy).toHaveBeenCalledWith(
                APP_EVENTS.UI_STATUS_UPDATE,
                expect.objectContaining({
                    message: MESSAGES.INVALID_REQUEST,
                    type: 'error'
                })
            );
        });
    });
    
    describe('Permission Status Changes', () => {
        it('should handle permission status changes', async () => {
            // Create mock permission result with proper state management
            let stateChangeCallback;
            const testPermissionResult = {
                state: 'prompt',
                addEventListener: vi.fn((event, callback) => {
                    if (event === 'change') {
                        stateChangeCallback = callback;
                    }
                }),
                removeEventListener: vi.fn()
            };
            
            mockPermissions.query.mockResolvedValueOnce(testPermissionResult);
            
            // Get initial permission status
            const initialStatus = await permissionManager.getPermissionStatus();
            expect(initialStatus).toBe('prompt');
            
            // Simulate permission status change to granted
            testPermissionResult.state = 'granted';
            if (stateChangeCallback) {
                stateChangeCallback({ target: testPermissionResult });
            }
            
            expect(eventBusEmitSpy).toHaveBeenCalledWith(
                APP_EVENTS.PERMISSION_STATUS_CHANGED,
                { state: 'granted' }
            );
            expect(eventBusEmitSpy).toHaveBeenCalledWith(APP_EVENTS.PERMISSION_GRANTED);
            
            // Reset spy for next test
            eventBusEmitSpy.mockClear();
            
            // Simulate permission status change to denied
            testPermissionResult.state = 'denied';
            if (stateChangeCallback) {
                stateChangeCallback({ target: testPermissionResult });
            }
            
            expect(eventBusEmitSpy).toHaveBeenCalledWith(
                APP_EVENTS.PERMISSION_STATUS_CHANGED,
                { state: 'denied' }
            );
            expect(eventBusEmitSpy).toHaveBeenCalledWith(APP_EVENTS.PERMISSION_DENIED);
        });

        it('subscribes once when repeated queries return the same status object', async () => {
            const status = createTrackedPermissionStatus();
            const handlePermissionChangeSpy = vi.spyOn(permissionManager, 'handlePermissionChange');
            mockPermissions.query.mockResolvedValue(status);

            await permissionManager.getPermissionStatus();
            await permissionManager.getPermissionStatus();
            await permissionManager.getPermissionStatus();

            expect(status.addEventListener).toHaveBeenCalledTimes(1);

            eventBusEmitSpy.mockClear();
            status.state = 'granted';
            status.emitChange();

            expect(handlePermissionChangeSpy).toHaveBeenCalledTimes(1);
            expect(handlePermissionChangeSpy).toHaveBeenCalledWith('granted');
            expect(eventBusEmitSpy.mock.calls).toEqual([
                [APP_EVENTS.PERMISSION_STATUS_CHANGED, { state: 'granted' }],
                [APP_EVENTS.PERMISSION_GRANTED]
            ]);
        });

        it('replaces the subscription when a permission query returns a new status object', async () => {
            const previousStatus = createTrackedPermissionStatus();
            const currentStatus = createTrackedPermissionStatus();
            mockPermissions.query
                .mockResolvedValueOnce(previousStatus)
                .mockResolvedValueOnce(currentStatus);

            await permissionManager.getPermissionStatus();
            await permissionManager.getPermissionStatus();

            expect(previousStatus.removeEventListener).toHaveBeenCalledWith(
                'change',
                previousStatus.addEventListener.mock.calls[0][1]
            );
            expect(currentStatus.addEventListener).toHaveBeenCalledTimes(1);

            eventBusEmitSpy.mockClear();
            previousStatus.state = 'denied';
            previousStatus.emitChange();
            currentStatus.state = 'granted';
            currentStatus.emitChange();

            expect(eventBusEmitSpy.mock.calls).toEqual([
                [APP_EVENTS.PERMISSION_STATUS_CHANGED, { state: 'granted' }],
                [APP_EVENTS.PERMISSION_GRANTED]
            ]);
        });

        it('does not add a replacement listener when the prior status cannot remove one', async () => {
            const previousStatus = createTrackedPermissionStatus('prompt', false);
            const currentStatus = createTrackedPermissionStatus('granted');
            mockPermissions.query
                .mockResolvedValueOnce(previousStatus)
                .mockResolvedValueOnce(currentStatus);

            await permissionManager.getPermissionStatus();
            await permissionManager.getPermissionStatus();

            expect(permissionManager.permissionStatus).toBe('granted');
            expect(previousStatus.addEventListener).toHaveBeenCalledTimes(1);
            expect(currentStatus.addEventListener).not.toHaveBeenCalled();
        });
    });
    
    describe('Stream Management', () => {
        it('should stop microphone stream correctly', () => {
            // Setup active stream
            const mockStream = createMockStream();
            permissionManager.microphoneStream = mockStream;
            
            // Stop the stream
            permissionManager.stopMicrophoneStream();
            
            // Verify tracks were stopped
            expect(mockStream.getTracks).toHaveBeenCalled();
            expect(mockStream.getTracks()[0].stop).toHaveBeenCalled();
            expect(permissionManager.microphoneStream).toBeNull();
        });
        
        it('should detect active stream correctly', () => {
            // No stream initially
            expect(permissionManager.hasActiveStream()).toBe(false);
            
            // Set active stream
            const mockStream = createMockStream(true);
            permissionManager.microphoneStream = mockStream;
            
            // Should detect active stream
            expect(permissionManager.hasActiveStream()).toBe(true);
            
            // Set inactive stream
            const inactiveStream = createMockStream(false);
            permissionManager.microphoneStream = inactiveStream;
            
            // Should detect inactive stream
            expect(permissionManager.hasActiveStream()).toBe(false);
        });

        it('destroys its permission listener and microphone stream idempotently', async () => {
            const status = createTrackedPermissionStatus();
            const stream = createMockStream();
            mockPermissions.query.mockResolvedValue(status);
            permissionManager.microphoneStream = stream;

            await permissionManager.getPermissionStatus();
            permissionManager.destroy();

            expect(status.removeEventListener).toHaveBeenCalledWith(
                'change',
                status.addEventListener.mock.calls[0][1]
            );
            expect(stream.getTracks()[0].stop).toHaveBeenCalledTimes(1);
            expect(permissionManager.microphoneStream).toBeNull();
            expect(() => permissionManager.destroy()).not.toThrow();
            expect(status.removeEventListener).toHaveBeenCalledTimes(1);
        });
    });
    
    describe('Permission Recovery', () => {
        it('should provide browser-specific instructions for Chrome', async () => {
            // Set Chrome user agent using Object.defineProperty
            Object.defineProperty(global.navigator, 'userAgent', {
                value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                writable: true
            });
            
            // Mock denied permission status
            mockPermissionResult.state = 'denied';
            mockPermissions.query.mockResolvedValueOnce(mockPermissionResult);
            
            await permissionManager.retryPermissionRequest();
            
            // Should provide Chrome-specific instructions
            expect(eventBusEmitSpy).toHaveBeenCalledWith(
                APP_EVENTS.UI_STATUS_UPDATE,
                expect.objectContaining({
                    message: expect.stringContaining(MESSAGES.PERMISSION_CHROME),
                    type: 'error'
                })
            );
        });
        
        it('should provide browser-specific instructions for Firefox', async () => {
            // Set Firefox user agent using Object.defineProperty
            Object.defineProperty(global.navigator, 'userAgent', {
                value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0',
                writable: true
            });
            
            // Mock denied permission status
            mockPermissionResult.state = 'denied';
            mockPermissions.query.mockResolvedValueOnce(mockPermissionResult);
            
            await permissionManager.retryPermissionRequest();
            
            // Should provide Firefox-specific instructions
            expect(eventBusEmitSpy).toHaveBeenCalledWith(
                APP_EVENTS.UI_STATUS_UPDATE,
                expect.objectContaining({
                    message: expect.stringContaining(MESSAGES.PERMISSION_FIREFOX),
                    type: 'error'
                })
            );
        });
        
        it('should retry permission request if status is not denied', async () => {
            // Mock prompt permission status
            mockPermissionResult.state = 'prompt';
            mockPermissions.query.mockResolvedValueOnce(mockPermissionResult);
            
            // Mock successful permission grant on retry
            const mockStream = createMockStream();
            mockGetUserMedia.mockResolvedValueOnce(mockStream);
            
            const result = await permissionManager.retryPermissionRequest();
            
            // Should attempt to request permissions again
            expect(mockGetUserMedia).toHaveBeenCalled();
            expect(result).toBe(mockStream);
        });
    });

    describe('Audio Constraint Profiles', () => {
        afterEach(() => {
            localStorage.removeItem(STORAGE_KEYS.RECORDING_ENVIRONMENT);
        });

        it('should request quiet room constraints by default (DSP disabled)', async () => {
            const mockStream = createMockStream();
            mockGetUserMedia.mockResolvedValueOnce(mockStream);

            await permissionManager.requestMicrophoneAccess();

            expect(mockGetUserMedia).toHaveBeenCalledWith({
                audio: {
                    autoGainControl: false,
                    noiseSuppression: false,
                    echoCancellation: false,
                    sampleRate: 44100
                }
            });
        });

        describe('preferred microphone', () => {
            const devices = [
                { kind: 'audioinput', deviceId: 'default', label: 'Default - Fixture Built-in Microphone', groupId: 'g-built-in' },
                { kind: 'audioinput', deviceId: 'built-in-id', label: 'Fixture Built-in Microphone', groupId: 'g-built-in' }
            ];

            afterEach(() => {
                localStorage.removeItem(STORAGE_KEYS.INPUT_DEVICE);
                localStorage.removeItem(STORAGE_KEYS.INPUT_DEVICE_LABEL);
            });

            it('records from the preferred microphone while it is connected', async () => {
                localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, 'usb-id');
                mockMediaDevices.enumerateDevices.mockResolvedValueOnce([
                    ...devices,
                    { kind: 'audioinput', deviceId: 'usb-id', label: 'Fixture USB Mic', groupId: 'g-usb' }
                ]);
                mockGetUserMedia.mockResolvedValueOnce(createMockStream());

                await permissionManager.requestMicrophoneAccess();

                expect(mockGetUserMedia).toHaveBeenCalledTimes(1);
                expect(mockGetUserMedia.mock.calls[0][0].audio.deviceId).toEqual({ exact: 'usb-id' });
            });

            it('finds the preferred microphone by its label when it comes back with a new id', async () => {
                localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, 'old-usb-id');
                localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE_LABEL, 'Fixture USB Mic');
                mockMediaDevices.enumerateDevices.mockResolvedValueOnce([
                    ...devices,
                    { kind: 'audioinput', deviceId: 'new-usb-id', label: 'Fixture USB Mic', groupId: 'g-usb' }
                ]);
                mockGetUserMedia.mockResolvedValueOnce(createMockStream());

                await permissionManager.requestMicrophoneAccess();

                expect(mockGetUserMedia.mock.calls[0][0].audio.deviceId).toEqual({ exact: 'new-usb-id' });
            });

            it('records from the system default, with the room constraints, while the preferred microphone is unplugged', async () => {
                localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, 'usb-id');
                mockMediaDevices.enumerateDevices.mockResolvedValueOnce(devices);
                mockGetUserMedia.mockResolvedValueOnce(createMockStream());

                await permissionManager.requestMicrophoneAccess();

                expect(mockGetUserMedia).toHaveBeenCalledTimes(1);
                expect(mockGetUserMedia).toHaveBeenCalledWith({
                    audio: {
                        autoGainControl: false,
                        noiseSuppression: false,
                        echoCancellation: false,
                        sampleRate: 44100
                    }
                });
            });

            it('reads the microphone list again when a microphone is unplugged while the list is read', async () => {
                // A fixed past clock, so the change recorded here has long settled for later tests.
                vi.useFakeTimers();
                vi.setSystemTime(new Date('2020-01-01T00:00:00Z'));
                const changeListeners = [];
                mockMediaDevices.addEventListener = vi.fn((type, listener) => {
                    if (type === 'devicechange') changeListeners.push(listener);
                });
                try {
                    const watchingManager = new PermissionManager();
                    localStorage.setItem(STORAGE_KEYS.INPUT_DEVICE, 'usb-id');
                    const withUsb = [...devices, { kind: 'audioinput', deviceId: 'usb-id', label: 'Fixture USB Mic', groupId: 'g-usb' }];
                    mockMediaDevices.enumerateDevices
                        .mockImplementationOnce(async () => {
                            // The USB microphone is unplugged while the stale list is returned.
                            changeListeners.forEach((listener) => listener());
                            return withUsb;
                        })
                        .mockResolvedValueOnce(devices);
                    mockGetUserMedia.mockResolvedValueOnce(createMockStream());

                    const request = watchingManager.requestMicrophoneAccess();
                    await vi.advanceTimersByTimeAsync(1_500);
                    await request;

                    expect(mockMediaDevices.enumerateDevices).toHaveBeenCalledTimes(2);
                    expect(mockGetUserMedia.mock.calls[0][0].audio.deviceId).toBeUndefined();
                } finally {
                    delete mockMediaDevices.addEventListener;
                    vi.useRealTimers();
                }
            });
        });

        it('should request noisy environment constraints when set', async () => {
            localStorage.setItem(STORAGE_KEYS.RECORDING_ENVIRONMENT, RECORDING_ENVIRONMENTS.NOISY);
            const mockStream = createMockStream();
            mockGetUserMedia.mockResolvedValueOnce(mockStream);

            await permissionManager.requestMicrophoneAccess();

            expect(mockGetUserMedia).toHaveBeenCalledWith({
                audio: {
                    autoGainControl: true,
                    noiseSuppression: true,
                    echoCancellation: false,
                    sampleRate: 44100
                }
            });
        });

        it('should keep echo cancellation off in both profiles', async () => {
            localStorage.setItem(STORAGE_KEYS.RECORDING_ENVIRONMENT, RECORDING_ENVIRONMENTS.NOISY);
            const mockStream = createMockStream();
            mockGetUserMedia.mockResolvedValueOnce(mockStream);

            await permissionManager.requestMicrophoneAccess();

            expect(mockGetUserMedia).toHaveBeenCalledWith(
                expect.objectContaining({
                    audio: expect.objectContaining({ echoCancellation: false })
                })
            );
        });

        it('should log applied audio settings after capture', async () => {
            const mockStream = createMockStream();
            mockGetUserMedia.mockResolvedValueOnce(mockStream);

            await permissionManager.requestMicrophoneAccess();

            const track = mockStream.getAudioTracks()[0];
            expect(track.getSettings).toHaveBeenCalled();
        });

        it('should fall back to basic constraints on OverconstrainedError', async () => {
            const overconstrainedError = new Error('Constraints not satisfiable');
            overconstrainedError.name = 'OverconstrainedError';

            const mockStream = createMockStream();
            mockGetUserMedia
                .mockRejectedValueOnce(overconstrainedError)
                .mockResolvedValueOnce(mockStream);

            const result = await permissionManager.requestMicrophoneAccess();

            // First call: optimal constraints rejected
            expect(mockGetUserMedia).toHaveBeenNthCalledWith(1, {
                audio: {
                    autoGainControl: false,
                    noiseSuppression: false,
                    echoCancellation: false,
                    sampleRate: 44100
                }
            });
            // Second call: fallback to basic
            expect(mockGetUserMedia).toHaveBeenNthCalledWith(2, { audio: true });
            expect(result).toBe(mockStream);
        });

        it('should fall back on NotSupportedError', async () => {
            const notSupportedError = new Error('Not supported');
            notSupportedError.name = 'NotSupportedError';

            const mockStream = createMockStream();
            mockGetUserMedia
                .mockRejectedValueOnce(notSupportedError)
                .mockResolvedValueOnce(mockStream);

            const result = await permissionManager.requestMicrophoneAccess();

            expect(mockGetUserMedia).toHaveBeenCalledTimes(2);
            expect(result).toBe(mockStream);
        });

        it('should NOT fall back on permission denied errors', async () => {
            const permissionError = new Error('Permission denied');
            permissionError.name = 'NotAllowedError';

            mockGetUserMedia.mockRejectedValueOnce(permissionError);

            const result = await permissionManager.requestMicrophoneAccess();

            // Should only try once — no fallback for permission errors
            expect(mockGetUserMedia).toHaveBeenCalledTimes(1);
            expect(result).toBeNull();
        });
    });
});
