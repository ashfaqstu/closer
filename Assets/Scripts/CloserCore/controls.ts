/**
 * Input policy for the interaction layer.
 *
 * Spec §03: "Use pinch / UI controls for commands; do not rely on spoken
 * keywords for critical actions." This table is the single place that rule
 * lives, so the Lens, the simulator and the tests all agree.
 */

import { Command, InputSource } from './types';

export interface CommandPolicy {
  /** Critical commands change capture, privacy or what counts as final. */
  critical: boolean;
  /** Whether a spoken keyword may trigger it. */
  allowVoice: boolean;
  /** Short label for buttons and LEAF test names. */
  label: string;
}

export const COMMAND_POLICY: { [K in Command]: CommandPolicy } = {
  start: { critical: true, allowVoice: false, label: 'Start conversation' },
  accept_consent: { critical: true, allowVoice: false, label: 'I agree — start' },
  decline_consent: { critical: true, allowVoice: false, label: 'Not now' },
  switch_direction: { critical: true, allowVoice: false, label: 'Switch turn' },
  repeat: { critical: false, allowVoice: true, label: 'Show again' },
  pin: { critical: false, allowVoice: false, label: 'Pin' },
  backspace: { critical: false, allowVoice: false, label: 'Delete letter' },
  clear: { critical: true, allowVoice: false, label: 'Clear word' },
  word_break: { critical: false, allowVoice: false, label: 'Space' },
  confirm: { critical: true, allowVoice: false, label: 'Confirm word' },
  echo: { critical: false, allowVoice: true, label: 'Sign it back' },
  pause: { critical: true, allowVoice: false, label: 'Pause' },
  resume: { critical: true, allowVoice: false, label: 'Resume' },
  stop: { critical: true, allowVoice: false, label: 'Stop & clear' },
};

export interface Gate {
  ok: boolean;
  reason?: string;
}

export function gateCommand(cmd: Command, source: InputSource): Gate {
  const policy = COMMAND_POLICY[cmd];
  if (!policy) return { ok: false, reason: 'Unknown command' };
  if (source === 'voice' && !policy.allowVoice) {
    return { ok: false, reason: `"${policy.label}" needs a pinch, not a voice command` };
  }
  return { ok: true };
}
