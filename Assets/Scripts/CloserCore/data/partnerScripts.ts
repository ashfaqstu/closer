/**
 * Scripted partner clips for the Preview demo (badged DEMO in the Lens).
 * Each one exercises a real behaviour of the letter buffer.
 */

import { PartnerScript, scriptForWord } from '../scriptedPartner';

/** Clean spelling of a name with a double letter (release between N and N). */
export const ANNA_CLEAN: PartnerScript = { ...scriptForWord('ANNA'), id: 'anna-clean', title: 'Partner spells ANNA' };

/** The demo's honesty moment: one letter comes back unclear, then is repeated. */
export const MAYA_WITH_UNCLEAR: PartnerScript = {
  id: 'maya-unclear',
  title: 'Partner spells MAYA, one letter unclear',
  intended: 'MAYA',
  fps: 12,
  segments: [
    { noHand: 2 },
    { letter: 'M', frames: 7 },
    { release: 3 },
    { letter: 'A', frames: 7 },
    { release: 3 },
    // Model can't tell: low-confidence frames for ~1.7 s → "Unclear — please repeat".
    { unclear: 20 },
    // Partner repeats the letter clearly.
    { letter: 'Y', frames: 8 },
    { release: 3 },
    { letter: 'A', frames: 7 },
    { noHand: 2 },
  ],
};

/** Framing guidance: hand too small, then fixed. */
export const SAM_TOO_SMALL: PartnerScript = {
  id: 'sam-too-small',
  title: 'Partner too far away, then spells SAM',
  intended: 'SAM',
  fps: 12,
  segments: [
    { guidance: 'too_small', frames: 10 },
    { letter: 'S', frames: 7 },
    { release: 3 },
    { letter: 'A', frames: 7 },
    { release: 3 },
    { letter: 'M', frames: 7 },
    { noHand: 2 },
  ],
};

export const PARTNER_SCRIPTS: PartnerScript[] = [MAYA_WITH_UNCLEAR, ANNA_CLEAN, SAM_TOO_SMALL];
