/**
 * @fileoverview Application constants including states, colors, and configuration keys
 */

/**
 * Color constants for the canvas visualizer. Status-text colours live in CSS as
 * the WCAG-AA --status-* tokens (status-helper.js toggles classes, not hex), so
 * no error/success hex belongs here.
 *
 * @constant {Object} COLORS
 * @property {string} DARK_BG - Dark theme background color (#0E1B21)
 * @property {string} LIGHT_BG - Light theme background color (#FFFFFF)
 * @property {string} CANVAS_DARK_BG - Canvas background for dark theme
 * @property {string} CANVAS_LIGHT_BG - Canvas background for light theme
 */
const DARK_BG  = '#0E1B21';
const LIGHT_BG = '#FFFFFF';

export const COLORS = {
  DARK_BG,
  LIGHT_BG,
  CANVAS_DARK_BG:  DARK_BG,
  CANVAS_LIGHT_BG: LIGHT_BG
};

/**
 * Status-text type modifier classes (AA-safe colour comes from CSS tokens keyed
 * off these). Single source of truth so setStatus and clearStatusType agree.
 * @constant {string[]} STATUS_TYPE_CLASSES
 */
export const STATUS_TYPE_CLASSES = ['status--error', 'status--success'];

/**
 * Local storage keys for persisting application settings.
 * 
 * @constant {Object} STORAGE_KEYS
 * @property {string} MODEL - Key for storing selected transcription model
 * @property {string} WHISPER_URI - Key for storing the Whisper Target URI
 * @property {string} GPT_TRANSCRIBE_URI - Key for storing the GPT Transcribe Target URI
 * @property {string} THEME_MODE - Key for storing user's preferred theme mode
 * @property {string} THEME_PALETTE - Key for storing user's preferred colour palette
 * @property {string} INPUT_DEVICE - Key for the preferred microphone's device id
 * @property {string} INPUT_DEVICE_LABEL - Key for the preferred microphone's label, matched when its id changes
 * @property {string} MICROPHONE_DIAGNOSTICS - Key for the records of the last recordings' microphone use
 * @property {string} ACKNOWLEDGED_NEW_MODELS - Key for the JSON array of new-model ids whose one-time notice the User has seen
 */
export const STORAGE_KEYS = {
  MODEL:                'transcription_model',
  WHISPER_URI:          'whisper_uri',
  MAI_TRANSCRIBE_URI:     'mai_transcribe_uri',
  GPT_TRANSCRIBE_URI:     'gpt_transcribe_uri',
  MAI_TRANSCRIBE_STYLE:   'mai_transcribe_style',
  THEME_MODE:           'themeMode',
  THEME_PALETTE:        'themePalette',
  RECORDING_ENVIRONMENT: 'recording_environment',
  INPUT_DEVICE:          'input_device',
  INPUT_DEVICE_LABEL:    'input_device_label',
  MICROPHONE_DIAGNOSTICS: 'microphone_diagnostics',
  TRANSCRIPT_RECORD:     'transcript_record',
  ACKNOWLEDGED_NEW_MODELS: 'acknowledged_new_models'
};

/**
 * Selectable colour palettes. Each has a light and a dark form; the light/dark
 * choice stays with THEME_MODE. 'coastal' is the shipped scheme and owns the
 * :root/.dark-theme token blocks, so it has no [data-palette] block in CSS.
 * The literals are mirrored by the anti-FOUC script in index.html.
 * @constant {string[]} THEME_PALETTES
 */
export const THEME_PALETTES = Object.freeze(['coastal', 'organic', 'industry', 'broadsheet']);

/**
 * Palette used when nothing valid is stored, so existing users see no change.
 * @constant {string} DEFAULT_THEME_PALETTE
 * @default 'coastal'
 */
export const DEFAULT_THEME_PALETTE = THEME_PALETTES[0];

/**
 * Attribute carrying the active palette on document.documentElement — the same
 * element the .dark-theme class is toggled on.
 * @constant {string} THEME_PALETTE_ATTRIBUTE
 */
export const THEME_PALETTE_ATTRIBUTE = 'data-palette';

/**
 * Attribute each palette card carries with the palette it selects.
 * @constant {string} THEME_PALETTE_VALUE_ATTRIBUTE
 */
export const THEME_PALETTE_VALUE_ATTRIBUTE = 'data-palette-value';

/**
 * Device ids that Chromium reports from enumerateDevices() as aliases for a
 * real device rather than as devices of their own. 'default' exists on every
 * platform; 'communications' exists on Windows only, where it points at the
 * Windows default communications device. The input device list leaves both
 * out, because each one repeats a microphone that is already listed under its
 * own id, and the list's "System default" option already covers 'default'.
 * @constant {ReadonlyArray<string>} INPUT_DEVICE_ALIAS_IDS
 */
export const INPUT_DEVICE_ALIAS_IDS = Object.freeze(['default', 'communications']);

/**
 * How long a recording waits after a microphone is plugged in or unplugged
 * before it asks for one. Chrome on Windows keeps listing, and even hands over,
 * an unplugged microphone for a moment: recordings started 57, 348 and 531 ms
 * after a change opened the wrong or a silent microphone, and one started
 * 1,208 ms after a change worked.
 *
 * @constant {number} INPUT_DEVICE_SETTLE_MS
 */
export const INPUT_DEVICE_SETTLE_MS = 1_500;

/**
 * Recording environment profiles that control browser audio processing.
 * @constant {Object} RECORDING_ENVIRONMENTS
 */
export const RECORDING_ENVIRONMENTS = {
  QUIET: 'quiet',
  NOISY: 'noisy'
};

/**
 * Stored transcription style preference, shared by both MAI-Transcribe models.
 * READABILITY is the default and is shown to the User as "Clean". MAI-Transcribe
 * 1.5 omits transcribeStyle for READABILITY (its default is already the readable
 * style) and sends only VERBATIM; MAI-Transcribe 2 always sends a value, mapped
 * through MAI_TRANSCRIBE_2_STYLE_VALUES.
 * @constant {Object} MAI_TRANSCRIBE_STYLES
 */
export const MAI_TRANSCRIBE_STYLES = {
  READABILITY: 'readability',
  VERBATIM: 'verbatim'
};

/**
 * The literal MAI-Transcribe 2 expects inside enhancedMode.modelOptions for
 * each stored style. 2 defaults to verbatim, so the value is always sent.
 * @constant {Object<string, string>} MAI_TRANSCRIBE_2_STYLE_VALUES
 */
export const MAI_TRANSCRIBE_2_STYLE_VALUES = Object.freeze({
  [MAI_TRANSCRIBE_STYLES.READABILITY]: 'clean',
  [MAI_TRANSCRIBE_STYLES.VERBATIM]: 'verbatim'
});

/** @constant {string} DEFAULT_MAI_TRANSCRIBE_STYLE @default 'readability' */
export const DEFAULT_MAI_TRANSCRIBE_STYLE = MAI_TRANSCRIBE_STYLES.READABILITY;

/**
 * Form parameter names for Azure Speech Services requests.
 * 
 * @constant {Object} API_PARAMS
 * @property {string} FILE - Form data field name for audio file upload
 * @property {string} LANGUAGE - Parameter name for transcription language
 */
export const API_PARAMS = {
  FILE:            'file',
  LANGUAGE:        'language',
  MAI_AUDIO_FIELD:    'audio',
  MAI_DEFINITION_FIELD: 'definition',
  MAI_TRANSCRIBE_STYLE_FIELD: 'transcribeStyle',
  MAI_MODEL_OPTIONS_FIELD: 'modelOptions',
  MAI_TIMESTAMPS_FIELD: 'timestamps'
};

/**
 * The `modelOptions.timestamps` value that makes MAI-Transcribe 2 return
 * `phrases[].words[]` with `offsetMilliseconds` and `durationMilliseconds`.
 * Only a Recording Piece request sends it.
 *
 * @constant {string} MAI_WORD_TIMESTAMPS
 */
export const MAI_WORD_TIMESTAMPS = 'word';

/**
 * Optional capability flags a model adapter may declare. An adapter declaring
 * RECORDING_PIECES also provides `buildPieceRequest(wavBlob, config)` and
 * `parsePieceResponse(data)`, so microphone recordings may be transcribed in
 * Recording Pieces.
 *
 * @constant {Object<string, string>} MODEL_CAPABILITIES
 */
export const MODEL_CAPABILITIES = Object.freeze({
  RECORDING_PIECES: 'supportsRecordingPieces'
});

/**
 * Supported transcription model types for Azure Speech Services.
 * Defines model identifiers used throughout the application for API routing and configuration.
 * 
 * @constant {Object} MODEL_TYPES
 * @property {string} WHISPER - Standard Azure Whisper model for transcription
 */
export const MODEL_TYPES = {
  WHISPER:           'whisper',
  MAI_TRANSCRIBE_1_5: 'mai-transcribe-1.5',
  MAI_TRANSCRIBE_1_5_API_MODEL: 'mai-transcribe-1.5',
  MAI_TRANSCRIBE_2: 'mai-transcribe-2',
  MAI_TRANSCRIBE_2_API_MODEL: 'mai-transcribe-2',
  GPT_TRANSCRIBE:    'gpt-transcribe'
};

/**
 * Maximum inline audio upload sizes enforced by the model endpoints.
 *
 * Azure OpenAI Whisper: https://learn.microsoft.com/azure/foundry/openai/whisper-quickstart
 * Azure MAI-Transcribe: https://learn.microsoft.com/azure/ai-services/speech-service/mai-transcribe
 *   and the Speech REST reference
 *   https://learn.microsoft.com/rest/api/speechtotext/transcriptions/transcribe
 *   (audio shorter than 2 hours and smaller than 250 MB; shared by MAI-Transcribe 2 and 1.5)
 * Azure OpenAI GPT Transcribe: https://learn.microsoft.com/azure/ai-foundry/openai/whisper-quickstart
 *   (the same Azure OpenAI audio quickstart documents the 25 MB inline upload
 *   ceiling for every model on the `/audio/transcriptions` route)
 */
export const WHISPER_MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAI_TRANSCRIBE_MAX_UPLOAD_BYTES = (250 * 1024 * 1024) - 1;
export const GPT_TRANSCRIBE_MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/** Stable input-validation code for model upload-size failures. */
export const AUDIO_UPLOAD_LIMIT_ERROR_CODE = 'audio-upload-limit-exceeded';

/** Stable input-validation code for unsupported or undecodable local audio. */
export const AUDIO_FORMAT_UNSUPPORTED_ERROR_CODE = 'audio-format-unsupported';

/**
 * The model selected out of the box when the user has no saved preference.
 * Single source of truth for the default — referenced by the Settings
 * empty-state fallbacks and the validate-and-reset migration. Change here to
 * change the default model.
 *
 * @constant {string} DEFAULT_MODEL_TYPE
 */
export const DEFAULT_MODEL_TYPE = MODEL_TYPES.MAI_TRANSCRIBE_2;

/** Safe authentication states exposed across module boundaries. */
export const AUTHENTICATION_STATES = Object.freeze({
  UNINITIALIZED: 'uninitialized',
  INITIALIZING: 'initializing',
  READY: 'ready',
  SIGNED_OUT: 'signed-out',
  INTERACTION_REQUIRED: 'interaction-required',
  CONFIGURATION_ERROR: 'configuration-error',
  NETWORK_ERROR: 'network-error',
  AUTHENTICATION_ERROR: 'authentication-error'
});

/** Token-free authentication states consumed by the UI presentation layer. */
export const AUTH_PRESENTATION_STATES = Object.freeze({
  CHECKING: 'checking',
  SIGNED_OUT: 'signedOut',
  READY: 'ready',
  INTERACTION_REQUIRED: 'interactionRequired',
  AUTHENTICATION_FAILED: 'authenticationFailed',
  AUTHORIZATION_DENIED: 'authorizationDenied',
  CONFIGURATION_REQUIRED: 'configurationRequired'
});

/** Token-free audio safety states used before authentication navigation. */
export const AUDIO_SAFETY_STATES = Object.freeze({
  SAFE: 'safe',
  ACTIVE: 'active-recording',
  UNSENT: 'unsent-recording',
  SELECTED: 'selected-audio'
});

/** Memory-only Selected Audio lifecycle, independent of RecordingStateMachine. */
export const SELECTED_AUDIO_STATES = Object.freeze({
  IDLE: 'idle',
  CHECKING: 'checking',
  READY: 'ready',
  UNSUPPORTED: 'unsupported',
  TOO_LARGE: 'tooLarge',
  TRANSCRIBING: 'transcribing',
  FAILED: 'failed'
});

/** Token-free outcomes from the authentication interaction controller. */
export const AUTH_RECOVERY_STATES = Object.freeze({
  BLOCKED: 'blocked',
  CANCELLED: 'cancelled',
  DOWNLOADED: 'downloaded',
  NAVIGATING: 'navigating'
});

/** Stable, presentation-safe categories for Azure request authorization failures. */
export const API_ERROR_CODES = Object.freeze({
  AUTHENTICATION_REQUIRED: 'authentication-required',
  AZURE_AUTHORIZATION_DENIED: 'azure-authorization-denied'
});

/**
 * HTTP method constants for API requests.
 * 
 * @constant {Object} HTTP_METHODS
 * @property {string} POST - HTTP POST method for form data uploads
 */
export const HTTP_METHODS = {
  POST: 'POST'
};

/**
 * Content type and response format constants for API communication.
 * 
 * @constant {Object} CONTENT_TYPES
 * @property {string} APPLICATION_JSON - MIME type for JSON content
 * @property {string} CONTENT_TYPE_HEADER - HTTP header name for content type
 */
export const CONTENT_TYPES = {
  APPLICATION_JSON:      'application/json',
  CONTENT_TYPE_HEADER:   'content-type'
};

/**
 * DOM element IDs for consistent element selection throughout the application.
 * Frozen object to prevent accidental modification.
 *
 * Grouped by surface: transcription card, island control cluster, the header
 * quick-settings popover, the settings modal, and the logout safety dialog.
 *
 * @constant {Object} ID
 * @readonly
 * @property {string} GRAB_TEXT_BUTTON - Copy transcription text button
 * @property {string} STATUS - Status message display element
 * @property {string} TRANSCRIPT - Transcription text display area
 * @property {string} TIMER - Recording timer display element
 * @property {string} RECORD_DOT - Pulsing dot shown in the recording pill
 * @property {string} VISUALIZER - Audio visualization canvas element
 * @property {string} VISUALIZER_CONTAINER - Visualizer strip shown while recording
 * @property {string} SPINNER_CONTAINER - Loading spinner container
 * @property {string} QUICK_SETTINGS_BUTTON - Header gear button opening the quick-settings popover
 * @property {string} QUICK_SETTINGS - Quick-settings popover container
 * @property {string} QUICK_SETTINGS_NEW_PILL - One-time New pill on the header gear button
 * @property {string} QUICK_MODEL_NEW_PILL - One-time New pill beside the popover Model label
 * @property {string} SETTINGS_MODEL_NEW_PILL - One-time New pill beside the settings modal Model row title
 * @property {string} USER_BADGE - Header initials badge for the signed-in account
 * @property {string} QUICK_NOISE_TOGGLE - Noise cancellation switch inside the popover
 * @property {string} QUICK_TRANSCRIBE_STYLE_FIELD - Popover field wrapping the transcription style select
 * @property {string} QUICK_TRANSCRIBE_STYLE_SELECT - Transcription style select inside the popover
 * @property {string} TRANSCRIBE_STYLE_SETTING - Settings modal row holding the transcription style select
 * @property {string} TRANSCRIBE_STYLE_SELECT - Transcription style select in the settings modal
 * @property {string} OPEN_ALL_SETTINGS - Popover link that opens the settings modal
 * @property {string} SETTINGS_MODAL - Settings dialog element
 * @property {string} SETTINGS_SEARCH - Settings search field
 * @property {string} SETTINGS_HEADING - Settings content heading (category or search results)
 * @property {string} SETTINGS_CLOSE - Settings close button
 * @property {string} SETTINGS_AVATAR - Initials badge in the settings account footer
 * @property {string} SETTINGS_ACCOUNT_NAME - Display name in the settings account footer
 * @property {string} SETTINGS_SIGN_OUT - Sign out link in the settings account footer
 * @property {string} SETTINGS_NO_RESULTS - Empty-state shown when no settings match the search
 * @property {string} WHISPER_URI_BADGE - Live validation badge for the Whisper Target URI
 * @property {string} MAI_URI_BADGE - Live validation badge for the MAI-Transcribe Target URI
 * @property {string} GPT_TRANSCRIBE_URI_BADGE - Live validation badge for the GPT Transcribe Target URI
 * @property {string} LOGOUT_DIALOG - Audio-safety dialog shown before signing out
 * @property {string} LOGOUT_DIALOG_STATUS - Logout dialog message paragraph
 * @property {string} LOGOUT_DOWNLOAD - Download the Unsent Recording before signing out
 * @property {string} LOGOUT_CONTINUE - Continue signing out after a download was initiated
 * @property {string} LOGOUT_DISCARD - Discard the Unsent Recording and sign out
 * @property {string} LOGOUT_CANCEL - Close the logout dialog and stay signed in
 * @property {string} PALETTE_LABEL - Title of the Appearance Palette row (labels its radiogroup)
 * @property {string} PALETTE_GRID - Radiogroup of palette swatch cards
 */
export const ID = Object.freeze({
  GRAB_TEXT_BUTTON: 'grab-text-button',
  RESTORE_BUTTON: 'restore-button',
  CONTROL_CLUSTER: 'control-cluster',
  RECORD_DOT: 'record-dot',
  PRIMARY_ACTION: 'primary-action',
  SECONDARY_ACTION: 'secondary-action',
  DISCARD_ACTION: 'discard-action',
  RETRY_ACTION: 'retry-action',
  UPLOAD_ACTION: 'upload-action',
  AUDIO_FILE_INPUT: 'audio-file-input',
  DISCARD_DIALOG: 'discard-dialog',
  DISCARD_DIALOG_TITLE: 'discard-dialog-title',
  DISCARD_DIALOG_BODY: 'discard-dialog-body',
  DISCARD_KEEP: 'discard-keep',
  DISCARD_CONFIRM: 'discard-confirm',
  LOGOUT_DIALOG: 'logout-dialog',
  LOGOUT_DIALOG_STATUS: 'logout-dialog-status',
  LOGOUT_DOWNLOAD: 'logout-download',
  LOGOUT_CONTINUE: 'logout-continue',
  LOGOUT_DISCARD: 'logout-discard',
  LOGOUT_CANCEL: 'logout-cancel',
  AUTH_CONTEXT: 'auth-context',
  AUTH_CONTEXT_TITLE: 'auth-context-title',
  AUTH_CONTEXT_BODY: 'auth-context-body',
  AUTH_CONTEXT_NOTE: 'auth-context-note',
  AUTH_PRIMARY_ACTION: 'auth-primary-action',
  AUTH_SECONDARY_ACTION: 'auth-secondary-action',
  SELECTED_AUDIO_WORKSPACE: 'selected-audio-workspace',
  SELECTED_AUDIO_FILE: 'selected-audio-file',
  SELECTED_AUDIO_NAME: 'selected-audio-name',
  SELECTED_AUDIO_METADATA: 'selected-audio-metadata',
  STATUS: 'status',
  TRANSCRIPT: 'transcript',
  TIMER: 'timer',
  QUICK_SETTINGS_BUTTON: 'quick-settings-button',
  QUICK_SETTINGS: 'quick-settings',
  QUICK_SETTINGS_NEW_PILL: 'quick-settings-new-pill',
  QUICK_MODEL_NEW_PILL: 'quick-model-new-pill',
  SETTINGS_MODEL_NEW_PILL: 'settings-model-new-pill',
  USER_BADGE: 'user-badge',
  QUICK_NOISE_TOGGLE: 'quick-noise-toggle',
  OPEN_ALL_SETTINGS: 'open-all-settings',
  SETTINGS_MODAL: 'settings-modal',
  SETTINGS_SEARCH: 'settings-search',
  SETTINGS_HEADING: 'settings-heading',
  SETTINGS_CLOSE: 'settings-close',
  SETTINGS_AVATAR: 'settings-avatar',
  SETTINGS_ACCOUNT_NAME: 'settings-account-name',
  SETTINGS_SIGN_OUT: 'settings-sign-out',
  SETTINGS_NO_RESULTS: 'settings-no-results',
  MODEL_SELECT: 'model-select',
  SETTINGS_MODEL_SELECT: 'settings-model-select',
  RECORDING_ENVIRONMENT: 'recording-environment',
  WHISPER_URI: 'whisper-uri',
  WHISPER_URI_BADGE: 'whisper-uri-badge',
  MAI_TRANSCRIBE_URI: 'mai-transcribe-uri',
  MAI_URI_BADGE: 'mai-uri-badge',
  GPT_TRANSCRIBE_URI: 'gpt-transcribe-uri',
  GPT_TRANSCRIBE_URI_BADGE: 'gpt-transcribe-uri-badge',
  NOISE_TOGGLE: 'noise-toggle',
  PALETTE_LABEL: 'palette-label',
  PALETTE_GRID: 'palette-grid',
  TRANSCRIBE_STYLE_SETTING: 'transcribe-style-setting',
  TRANSCRIBE_STYLE_SELECT: 'transcribe-style-select',
  QUICK_TRANSCRIBE_STYLE_FIELD: 'quick-transcribe-style-field',
  QUICK_TRANSCRIBE_STYLE_SELECT: 'quick-transcribe-style-select',
  INPUT_DEVICE: 'input-device',
  INPUT_DEVICE_PREFERRED_MARK: 'input-device-preferred',
  COPY_MICROPHONE_DIAGNOSTICS: 'copy-microphone-diagnostics',
  VISUALIZER: 'visualizer',
  VISUALIZER_CONTAINER: 'visualizer-container',
  SPINNER_CONTAINER: 'spinner-container'
});

/**
 * Default language code for transcription requests.
 * 
 * @constant {string} DEFAULT_LANGUAGE
 * @default 'en'
 */
export const DEFAULT_LANGUAGE  = 'en';

/**
 * Default filename for audio file uploads to the API.
 * 
 * @constant {string} DEFAULT_FILENAME
 * @default 'recording.webm'
 */
export const DEFAULT_FILENAME      = 'recording.webm';
export const DEFAULT_WAV_FILENAME  = 'recording.wav';

const AUDIO_FORMATS_BY_MIME_TYPE = {
  'audio/mp3': ['MP3', 'mp3'],
  'audio/mpeg': ['MPEG', 'mpeg'],
  'audio/mpga': ['MPGA', 'mpga'],
  'audio/mp4': ['MP4', 'mp4'],
  'audio/m4a': ['M4A', 'm4a'],
  'audio/x-m4a': ['M4A', 'm4a'],
  'audio/wav': ['WAV', 'wav'],
  'audio/wave': ['WAV', 'wav'],
  'audio/x-wav': ['WAV', 'wav'],
  'audio/webm': ['WebM', 'webm']
};

/** Copy-safe list matching the retained adapters' local-file allowlist. */
export const SUPPORTED_AUDIO_FORMATS_LABEL = 'MP3, MP4, MPEG/MPGA, M4A, WAV, and WebM';

/**
 * Resolves a supported local audio format. A present MIME type is authoritative;
 * extension fallback is used only when the browser supplied no MIME type.
 *
 * @param {string} mimeType Browser-supplied MIME type, optionally with parameters.
 * @param {string} sourceName Local display name used only for empty-MIME fallback.
 * @returns {{format: string, extension: string}|null}
 */
export function resolveSupportedAudioFormat(mimeType, sourceName = '') {
  const normalizedMimeType = typeof mimeType === 'string'
    ? mimeType.split(';', 1)[0].trim().toLowerCase()
    : '';
  const extensionMatch = typeof sourceName === 'string'
    ? sourceName.trim().match(/\.([a-z0-9]+)$/iu)
    : null;
  const extension = extensionMatch?.[1].toLowerCase() || '';
  const key = normalizedMimeType || (/^(?:mp3|mp4|mpeg|mpga|m4a|wav|webm)$/u.test(extension)
    ? `audio/${extension}`
    : '');
  const format = AUDIO_FORMATS_BY_MIME_TYPE[key];
  return format ? { format: format[0], extension: format[1] } : null;
}

/**
 * Returns an Azure Whisper-compatible filename for an audio MIME type.
 * MIME parameters are ignored for extension selection so the Blob preserves
 * the exact container metadata selected by the browser.
 * Empty types retain the WebM fallback used when capture metadata is absent.
 *
 * @param {string} mimeType - The audio Blob MIME type
 * @returns {string} ASCII upload filename with a matching container extension
 * @throws {Error} When the MIME type is unsupported by Azure Whisper
 */
export function getWhisperFilename(mimeType, sourceName = '') {
  const normalizedMimeType = typeof mimeType === 'string'
    ? mimeType.split(';', 1)[0].trim().toLowerCase()
    : '';

  if (!normalizedMimeType && !sourceName) {
    return DEFAULT_FILENAME;
  }

  const format = resolveSupportedAudioFormat(normalizedMimeType, sourceName);
  const filename = format && `recording.${format.extension}`;

  if (!filename) {
    const error = new Error(
      `Unsupported audio MIME type for Whisper upload: ${mimeType || '(empty)'}. `
      + `Supported types: ${SUPPORTED_AUDIO_FORMATS_LABEL}.`
    );
    error.code = AUDIO_FORMAT_UNSUPPORTED_ERROR_CODE;
    error.retryable = false;
    throw error;
  }

  return filename;
}

/**
 * Subtle visual divider inserted between appended transcript segments so
 * multi-take recordings stay legible and easy to trim.
 *
 * @constant {string} TRANSCRIPT_SEGMENT_DIVIDER
 */
export const TRANSCRIPT_SEGMENT_DIVIDER = '\n\n──────────\n\n';

/**
 * Status message shown when the application is ready for recording.
 * Intentionally empty: the idle pill's "Start recording" label already says
 * it, so the status line stays quiet until something needs attention.
 *
 * @constant {string} DEFAULT_RESET_STATUS
 */
export const DEFAULT_RESET_STATUS = '';

/**
 * Centralized user-facing messages for the application.
 * Organized by category for easy maintenance and potential internationalization.
 * 
 * @constant {Object} MESSAGES
 * @property {string} BROWSER_NOT_SUPPORTED - Error when browser lacks recording support
 * @property {string} PERMISSION_DENIED - Error when microphone permission is denied
 * @property {string} NO_MICROPHONE - Error when no microphone is detected
 * @property {string} TARGET_URI_NOT_CONFIGURED - Warning when a Target URI is missing
 * @property {string} RECORDING_IN_PROGRESS - Status during active recording
 * @property {string} PROCESSING_AUDIO - Status during transcription processing
 * @property {string} TRANSCRIPTION_COMPLETE - Success message after transcription
 * @property {string} TRANSCRIPT_AUTOSAVE_FAILED - Warning when transcript persistence fails
 * @property {string} SETTINGS_SAVED - Confirmation when settings are saved
 * @property {string} ERROR_PREFIX - Prefix for error messages
 */
/** Official, identity-neutral Azure RBAC setup guidance. */
export const AZURE_RBAC_HELP_URL =
  'https://learn.microsoft.com/azure/role-based-access-control/role-assignments-portal';

export const MESSAGES = {
  // Browser & Permissions
  BROWSER_NOT_SUPPORTED: 'Your browser does not support audio recording.',
  PERMISSION_DENIED: 'Microphone permission denied. Please allow microphone access.',
  NO_MICROPHONE: 'No microphone found. Please connect a microphone.',
  MICROPHONE_ERROR_PREFIX: 'Error accessing microphone: ',
  MICROPHONE_ACCESS_GRANTED: 'Microphone access granted',
  
  // Configuration
  TARGET_URI_NOT_CONFIGURED: 'Please configure an Azure Target URI first',
  FILL_REQUIRED_FIELDS: 'Please fill in all required fields',
  SETTINGS_SAVED: 'Settings saved',
  AUTHENTICATION_NOT_CONFIGURED: 'Microsoft Entra authentication is not configured.',
  AUTHENTICATION_TOKEN_UNAVAILABLE: 'Microsoft Entra authentication could not provide a token.',
  AUTHENTICATION_SIGN_IN_REQUIRED: 'Sign in is required before recording.',
  AUTHENTICATION_INTERACTION_REQUIRED: 'Authentication interaction is required before recording.',
  AUTHENTICATION_READINESS_FAILED: 'Authentication readiness could not be established.',
  AUTHENTICATION_REQUIRED: 'Authentication is required to transcribe this recording.',
  AZURE_AUTHORIZATION_DENIED: 'The signed-in identity is not authorized for this Azure resource. Ask an administrator to review Azure RBAC.',
  UNSENT_RECORDING_REQUIRES_RECOVERY: 'Recover or discard the Unsent Recording before starting another recording.',
  SELECTED_AUDIO_REQUIRES_REMOVAL: 'Remove Selected Audio before starting a recording.',
  AUTH_CHECKING: 'Checking sign-in…',
  AUTH_SIGN_IN_TITLE: 'Microsoft sign in required',
  AUTH_SIGN_IN_BODY: 'Sign in before recording.',
  AUTH_SIGN_IN_NOTE: 'Use your Microsoft account to access Azure resources already assigned to you. Whisper Transcribe cannot grant Azure access.',
  AUTH_CONTINUE: 'Continue with Microsoft',
  AUTH_DOWNLOAD_RECORDING: 'Download recording',
  AUTH_DISCARD_AND_SIGN_IN: 'Discard recording and sign in',
  AUTH_UNSENT_BODY: 'Download the Unsent Recording before continuing, or discard it and sign in.',
  AUTH_FAILED_TITLE: 'Microsoft sign in unavailable',
  AUTH_FAILED_BODY: 'Sign-in could not be established. Try again when you are ready.',
  AUTHORIZATION_DENIED_TITLE: 'Azure access is missing',
  AUTHORIZATION_DENIED_BODY: 'Your Microsoft account does not have access to this Azure resource. Whisper Transcribe cannot change Azure access.',
  VIEW_AZURE_SETUP: 'View Azure setup',
  TARGET_URI_REQUIRED_TITLE: 'Target URI required',
  TARGET_URI_REQUIRED_BODY: 'Add a valid HTTPS Target URI before recording.',
  OPEN_SETTINGS: 'Open settings',
  AUTHENTICATION_ACTION_FAILED: 'The authentication action could not be completed. Try again.',
  LOGOUT_FAILED: 'Sign out could not be completed. Try again.',
  RECORDING_DOWNLOAD_FAILED: 'The recording download could not be started. Try again.',
  
  // API Validation
  URI_REQUIRED: 'URI is required',
  INVALID_URI_FORMAT: 'Invalid URI format',
  URI_MUST_BE_HTTPS: 'URI must use HTTPS',
  
  // Recording States
  // Intentionally empty: the active pill's Done button already says how to
  // stop, so recording adds no caption under the strip.
  RECORDING_IN_PROGRESS: '',
  RECORDING_PAUSED: 'Recording paused',
  RECORDING_CANCELLED: 'Recording cancelled',
  FINISHING_RECORDING: 'Finishing...',
  PROCESSING_AUDIO: 'Processing audio...',
  FINISHING_TRANSCRIPT: 'Finishing transcript...',
  INITIALIZING_MICROPHONE: 'Initializing microphone...',

  // Control labels (guided morph — the primary button morphs by state)
  CONTROL_START: 'Start recording',
  CONTROL_DONE: 'Done',
  CONTROL_PAUSE: 'Pause',
  CONTROL_RESUME: 'Resume',
  CONTROL_STARTING: 'Starting…',
  CONTROL_FINISHING: 'Finishing…',
  CONTROL_TRANSCRIBING: 'Transcribing…',

  // API Communication
  SENDING_TO_WHISPER: 'Sending to Azure Whisper API...',
  CONVERTING_AUDIO: 'Converting audio format...',
  SENDING_TO_MAI_TRANSCRIBE: 'Sending to Azure MAI-Transcribe API...',
  SENDING_TO_GPT_TRANSCRIBE: 'Sending to Azure GPT Transcribe API...',
  AUDIO_UPLOAD_LIMIT_EXCEEDED: '{model} accepts recordings {limit}. Make a shorter recording and try again.',
  UNKNOWN_API_RESPONSE: 'Unknown response format from API',
  
  // Transcription
  TRANSCRIPTION_COMPLETE: 'Transcription complete',
  TRANSCRIPT_AUTOSAVE_FAILED: 'Autosave is unavailable. Copy your transcript before leaving.',
  
  // Clipboard Operations
  TEXT_GRAB_SUCCESS: 'Grabbed to clipboard',
  TEXT_GRAB_FAILED: 'Failed to grab text',
  NO_TEXT_TO_GRAB: 'No text to grab',
  NOTHING_TO_GRAB_YET: 'Nothing to grab yet. The transcript is still coming in.',
  DISCARD_RECORDING_AND_TEXT: 'The recording and the text shown so far will be removed and cannot be recovered.',
  TRANSCRIPT_RESTORED: 'Transcript restored',
  
  // Permission Instructions
  PERMISSION_CHROME: 'Click the camera icon in the address bar and allow microphone access.',
  PERMISSION_FIREFOX: 'Click the microphone icon in the address bar and allow access.',
  PERMISSION_SAFARI: 'Go to Safari > Settings > Websites > Microphone and allow access.',
  PERMISSION_DEFAULT: 'Check your browser settings to allow microphone access for this site.',
  
  // Error Messages
  ERROR_PREFIX: 'Error: ',
  MICROPHONE_IN_USE: '⚠️ Microphone is already in use by another application.',
  MICROPHONE_NOT_SUITABLE: '⚠️ No microphone meets the requirements. Try with a different microphone.',
  INVALID_REQUEST: '⚠️ Microphone request was invalid. Please refresh the page and try again.',
  // Generic error message for unexpected errors
  ERROR_OCCURRED: 'An unexpected error occurred',
  TAP_MIC_TO_RETRY: 'Tap mic to retry',
  CHECK_INTERNET_CONNECTION: 'Check your internet connection and try again.',
  RETRY_TRANSCRIPTION: 'Retry transcription',
  REQUEST_TIMED_OUT: 'The request timed out. Check your connection and try again.',

  // New-model notice (one-time marker for an adapter with announceAsNew)
  NEW_MODEL_OPTION_SUFFIX: ' · New',
  QUICK_SETTINGS_LABEL: 'Quick settings',
  QUICK_SETTINGS_NEW_MODEL_LABEL: 'Quick settings, new model available',
};

/**
 * Formats the shared model upload-limit message with the selected model's
 * human-readable limit.
 *
 * @param {string} model - Selected model label
 * @param {string} limit - Human-readable maximum upload size
 * @returns {string} User-facing input validation message
 */
export function formatAudioUploadLimitMessage(model, limit) {
  return MESSAGES.AUDIO_UPLOAD_LIMIT_EXCEEDED
    .replace('{model}', model)
    .replace('{limit}', limit);
}

/**
 * Maximum time to wait for a single transcription request attempt before
 * aborting it via AbortController. Prevents a hung request from stranding the
 * app in the PROCESSING state (reload-only recovery).
 *
 * @constant {number} TRANSCRIPTION_TIMEOUT_MS
 * @default 120000
 */
export const TRANSCRIPTION_TIMEOUT_MS = 120000;

/**
 * Overall deadline for one transcription call across ALL retry attempts and
 * backoff sleeps. A single in-flight attempt still gets its full
 * TRANSCRIPTION_TIMEOUT_MS window; this stops further attempts/sleeps from
 * being scheduled past the deadline, so PROCESSING can never strand the user
 * for the multi-minute worst case (~17 min) the per-attempt timeout alone allows.
 *
 * @constant {number} TRANSCRIPTION_MAX_TOTAL_MS
 * @default 180000
 */
export const TRANSCRIPTION_MAX_TOTAL_MS = 180000;

/**
 * Recording state machine states for managing the audio recording lifecycle.
 * Defines all possible states in the recording workflow.
 * 
 * @constant {Object} RECORDING_STATES
 * @property {string} IDLE - Ready to start recording
 * @property {string} INITIALIZING - Setting up recording (microphone access, etc.)
 * @property {string} RECORDING - Actively recording audio
 * @property {string} PAUSED - Recording temporarily paused
 * @property {string} STOPPING - Ending recording session
 * @property {string} PROCESSING - Transcribing recorded audio
 * @property {string} CANCELLING - Cancelling current recording
 * @property {string} ERROR - Error state requiring user intervention
 * 
 * @example
 * import { RECORDING_STATES } from './constants.js';
 * 
 * if (stateMachine.getState() === RECORDING_STATES.RECORDING) {
 *   logger.info('Recording is active');
 * }
 */
export const RECORDING_STATES = {
  IDLE: 'idle',
  INITIALIZING: 'initializing',
  RECORDING: 'recording',
  PAUSED: 'paused',
  STOPPING: 'stopping',
  PROCESSING: 'processing',
  CANCELLING: 'cancelling',
  CONFIRMING_DISCARD: 'confirmingDiscard',
  ERROR: 'error'
};

/**
 * Valid state transitions for the recording state machine.
 * Defines which states can transition to which other states.
 * Used by RecordingStateMachine.canTransitionTo() for validation.
 * 
 * @constant {Object} STATE_TRANSITIONS
 * @property {Array<string>} [RECORDING_STATES.IDLE] - States reachable from IDLE
 * @property {Array<string>} [RECORDING_STATES.INITIALIZING] - States reachable from INITIALIZING
 * @property {Array<string>} [RECORDING_STATES.RECORDING] - States reachable from RECORDING
 * @property {Array<string>} [RECORDING_STATES.PAUSED] - States reachable from PAUSED
 * @property {Array<string>} [RECORDING_STATES.STOPPING] - States reachable from STOPPING
 * @property {Array<string>} [RECORDING_STATES.PROCESSING] - States reachable from PROCESSING
 * @property {Array<string>} [RECORDING_STATES.CANCELLING] - States reachable from CANCELLING
 * @property {Array<string>} [RECORDING_STATES.ERROR] - States reachable from ERROR
 * 
 * @example
 * import { STATE_TRANSITIONS, RECORDING_STATES } from './constants.js';
 * 
 * const validNextStates = STATE_TRANSITIONS[RECORDING_STATES.RECORDING];
 * // Returns: ['paused', 'stopping', 'cancelling']
 */
export const STATE_TRANSITIONS = {
  [RECORDING_STATES.IDLE]: [RECORDING_STATES.INITIALIZING, RECORDING_STATES.ERROR],
  [RECORDING_STATES.INITIALIZING]: [RECORDING_STATES.RECORDING, RECORDING_STATES.ERROR, RECORDING_STATES.IDLE],
  [RECORDING_STATES.RECORDING]: [RECORDING_STATES.PAUSED, RECORDING_STATES.STOPPING, RECORDING_STATES.CANCELLING, RECORDING_STATES.CONFIRMING_DISCARD],
  [RECORDING_STATES.PAUSED]: [RECORDING_STATES.RECORDING, RECORDING_STATES.STOPPING, RECORDING_STATES.CANCELLING, RECORDING_STATES.CONFIRMING_DISCARD],
  [RECORDING_STATES.STOPPING]: [RECORDING_STATES.PROCESSING, RECORDING_STATES.ERROR],
  [RECORDING_STATES.PROCESSING]: [RECORDING_STATES.IDLE, RECORDING_STATES.ERROR],
  [RECORDING_STATES.CANCELLING]: [RECORDING_STATES.IDLE],
  [RECORDING_STATES.CONFIRMING_DISCARD]: [RECORDING_STATES.RECORDING, RECORDING_STATES.PAUSED, RECORDING_STATES.CANCELLING],
  [RECORDING_STATES.ERROR]: [RECORDING_STATES.IDLE, RECORDING_STATES.PROCESSING]
};

/**
 * Timer configuration constants.
 * Centralizes magic values for timer intervals, display pattern, and stop delays.
 * @constant {Object} TIMER_CONFIG
 * @property {number} INTERVAL_MS - Interval in milliseconds for timer updates
 * @property {string} DEFAULT_DISPLAY - Initial timer display string
 * @property {number} SECOND_MS - Number of milliseconds in one second
 * @property {number} MINUTE_MS - Number of milliseconds in one minute
 */
export const TIMER_CONFIG = {
  INTERVAL_MS: 1000,
  DEFAULT_DISPLAY: '00:00',
  // Unit conversion constants
  SECOND_MS: 1000,
  MINUTE_MS: 60000
};

/**
 * Recordings shorter than this elapsed duration are discarded instantly with no
 * confirmation (nothing meaningful to lose). Longer recordings get a named-stakes
 * confirm dialog — proportional challenge, never rote "are you sure?" noise.
 *
 * @constant {number} DISCARD_CONFIRM_MIN_MS
 */
export const DISCARD_CONFIRM_MIN_MS = 10000;

/**
 * Sample rate of the uncompressed capture a Recording Piece is built from:
 * 16 kHz mono 16-bit, the format MAI-Transcribe receives from the whole-file converter.
 *
 * @constant {number} RECORDING_PIECE_SAMPLE_RATE
 */
export const RECORDING_PIECE_SAMPLE_RATE = 16000;

/**
 * How much shorter than the recorded time (paused time excluded) the
 * uncompressed capture may be before it counts as incomplete. A shorter capture
 * is not sent; the whole recording is sent instead.
 *
 * @constant {number} RECORDING_PIECE_SHORTFALL_TOLERANCE_MS
 */
export const RECORDING_PIECE_SHORTFALL_TOLERANCE_MS = 500;

/**
 * How long a recording waits for the browser to start its audio engine for the
 * uncompressed capture. Chrome on Windows can leave that start unanswered while
 * an audio device is being plugged in or unplugged; past this wait the
 * recording goes ahead without pieces and the whole recording is sent.
 *
 * @constant {number} RECORDING_PIECE_START_TIMEOUT_MS
 */
export const RECORDING_PIECE_START_TIMEOUT_MS = 2_000;

/**
 * Recording Piece tunables: a cut is made every PIECE_MS of recorded audio, and
 * neighbouring pieces share OVERLAP_MS of audio centred on the cut. Not frozen:
 * the deterministic browser build shortens them through its compile-time
 * authentication double, so a test recording passes a cut within seconds.
 *
 * @constant {{PIECE_MS: number, OVERLAP_MS: number}} RECORDING_PIECE_TUNABLES
 */
export const RECORDING_PIECE_TUNABLES = {
  PIECE_MS: 60_000,
  OVERLAP_MS: 1_500
};

/**
 * States of background sending, which runs beside the recorder for a
 * recording sent in Recording Pieces.
 *
 * @constant {Object<string, string>} BACKGROUND_SENDING_STATES
 */
export const BACKGROUND_SENDING_STATES = Object.freeze({
  NOTHING_TO_SEND: 'nothing-to-send',
  SENDING_PIECE: 'sending-piece',
  CAUGHT_UP: 'caught-up',
  PIECES_STOPPED: 'pieces-stopped',
  SENDING_WHOLE_RECORDING: 'sending-whole-recording'
});
