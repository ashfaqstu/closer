/**
 * Closer core types.
 *
 * Everything in core/src is platform-agnostic TypeScript: no DOM, no Node APIs,
 * no Lens Studio globals. The same files are copied into the Lens Studio project
 * (Assets/Scripts/CloserCore) and unit-tested with Vitest on a laptop.
 */

/** The two directions Closer supports (spec §06). */
export type Mode = 'speech_to_sign' | 'fingerspelling_to_text';

/** Result status values from the spec's shared result event (spec §06). */
export type ResultStatus =
  | 'listening'
  | 'processing'
  | 'unclear'
  | 'ready'
  | 'paused'
  | 'offline'
  | 'stopped';

/**
 * Where a result came from. Shown on every card as a badge so a scripted
 * Preview demo is never mistaken for live recognition (spec §09 DEMO MODE).
 */
export type Source = 'live' | 'demo';

/** Shared result event (spec §06 "Shared result event"). */
export interface ResultEvent {
  mode: Mode;
  /** Partial / final ASR text, or the recognized letter sequence. */
  inputText: string;
  /** Approved phrase ID, sign reference ID, or undefined. */
  outputId?: string;
  /** Confirmed English word, phrase English text, or undefined. */
  outputText?: string;
  /** Model confidence where available, 0..1. Never a guarantee. */
  confidence?: number;
  isFinal: boolean;
  timestamp: number;
  status: ResultStatus;
  source: Source;
}

/** Things the wearer can ask Closer to do (spec §03 "Conversation controls"). */
export type Command =
  | 'start'
  | 'accept_consent'
  | 'decline_consent'
  | 'switch_direction'
  | 'repeat'
  | 'pin'
  | 'backspace'
  | 'clear'
  | 'word_break'
  | 'confirm'
  | 'echo'
  | 'pause'
  | 'resume'
  | 'stop';

/** How a command arrived. Voice is never trusted for critical actions. */
export type InputSource = 'pinch' | 'ui' | 'voice' | 'keyboard' | 'test';

/** Side effects the platform layer (Lens or simulator) must carry out. */
export type Effect =
  | { type: 'start_mic' }
  | { type: 'stop_mic' }
  | { type: 'start_camera' }
  | { type: 'stop_camera' }
  | { type: 'clear_buffers' }
  | { type: 'play_earcon'; earcon: Earcon };

/** Short spatial sounds. Each state change that matters has one, so the wearer can keep eyes up. */
export type Earcon =
  | 'session_start'
  | 'letter'
  | 'unclear'
  | 'word_confirmed'
  | 'card_ready'
  | 'paused'
  | 'stopped'
  | 'offline';
