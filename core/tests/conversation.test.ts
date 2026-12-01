import { describe, expect, it } from 'vitest';
import { Conversation, ConversationMessage, UNCLEAR_TEXT } from '../src/conversation';
import { MAYA_WITH_UNCLEAR } from '../src/data/partnerScripts';
import { PHRASE_BANK } from '../src/data/phraseBank';
import { scriptToObservations } from '../src/scriptedPartner';
import { Effect } from '../src/types';

function setup(opts: { demo?: boolean; autoTurn?: boolean } = {}) {
  let t = 1000;
  const convo = new Conversation({ bank: PHRASE_BANK, demo: opts.demo !== undefined ? opts.demo : true, autoTurn: opts.autoTurn, now: () => t });
  const log: ConversationMessage[] = [];
  convo.on((m) => log.push(m));
  const effects = () => log.filter((m) => m.type === 'effect').map((m) => (m as { effect: Effect }).effect);
  const results = () => log.filter((m) => m.type === 'result').map((m) => (m as Extract<ConversationMessage, { type: 'result' }>).event);
  return { convo, log, effects, results, tick: (ms: number) => (t += ms) };
}

function startActive(c: Conversation) {
  c.command('start');
  c.command('accept_consent');
}

describe('consent and capture', () => {
  it('captures nothing before consent is accepted', () => {
    const { convo, effects } = setup();
    convo.command('start');
    expect(convo.snapshot().phase).toBe('consent');
    convo.asr('hello', true);
    expect(convo.snapshot().card).toBeNull();
    expect(effects().some((e) => e.type === 'start_mic' || e.type === 'start_camera')).toBe(false);
  });

  it('starts only the mic for the wearer turn after consent', () => {
    const { convo, effects } = setup();
    startActive(convo);
    const s = convo.snapshot();
    expect(s.phase).toBe('active');
    expect(s.capture).toEqual({ mic: true, camera: false });
    expect(effects().map((e) => e.type)).toContain('start_mic');
  });

  it('declining consent returns to idle with no capture', () => {
    const { convo } = setup();
    convo.command('start');
    convo.command('decline_consent');
    expect(convo.snapshot().phase).toBe('idle');
    expect(convo.snapshot().capture).toEqual({ mic: false, camera: false });
  });

  it('switching turn swaps mic for camera', () => {
    const { convo, effects } = setup();
    startActive(convo);
    convo.command('switch_direction');
    const s = convo.snapshot();
    expect(s.mode).toBe('fingerspelling_to_text');
    expect(s.turn).toBe('partner');
    expect(s.capture).toEqual({ mic: false, camera: true });
    expect(effects().map((e) => e.type)).toEqual(expect.arrayContaining(['stop_mic', 'start_camera']));
  });

  it('pause releases capture and resume restores it', () => {
    const { convo } = setup();
    startActive(convo);
    convo.command('pause');
    expect(convo.snapshot().capture).toEqual({ mic: false, camera: false });
    convo.asr('hello', true);
    expect(convo.snapshot().card).toBeNull();
    convo.command('resume');
    expect(convo.snapshot().capture.mic).toBe(true);
  });

  it('stop releases capture and clears every temporary buffer', () => {
    const { convo, effects } = setup();
    startActive(convo);
    convo.asr('thank you', true);
    convo.command('switch_direction');
    for (const o of scriptToObservations(MAYA_WITH_UNCLEAR)) convo.observeLetter(o);
    convo.command('stop');
    const s = convo.snapshot();
    expect(s.phase).toBe('stopped');
    expect(s.capture).toEqual({ mic: false, camera: false });
    expect(s.thread).toEqual([]);
    expect(s.spell.text).toBe('');
    expect(s.card).toBeNull();
    expect(effects().map((e) => e.type)).toContain('clear_buffers');
  });
});

describe('input policy', () => {
  it('refuses critical commands by voice and says why', () => {
    const { convo } = setup();
    startActive(convo);
    const g = convo.command('stop', 'voice');
    expect(g.ok).toBe(false);
    expect(convo.snapshot().phase).toBe('active');
    expect(convo.snapshot().notice).toMatch(/pinch/);
  });

  it('allows "show again" by voice', () => {
    const { convo } = setup();
    startActive(convo);
    convo.asr('thank you', true);
    expect(convo.command('repeat', 'voice').ok).toBe(true);
  });
});

describe('speech → sign', () => {
  it('shows partial text while listening, then a card on the final transcript', () => {
    const { convo, results } = setup();
    startActive(convo);
    convo.asr('thank', false);
    expect(convo.snapshot().transcript).toEqual({ text: 'thank', isFinal: false });
    expect(convo.snapshot().card).toBeNull();
    convo.asr('thank you', true);
    const card = convo.snapshot().card;
    expect(card && card.kind).toBe('phrase');
    if (card && card.kind === 'phrase') {
      expect(card.card.id).toBe('thank-you');
      expect(card.unreviewed).toBe(true);
    }
    const last = results()[results().length - 1];
    expect(last).toMatchObject({ mode: 'speech_to_sign', outputId: 'thank-you', isFinal: true, status: 'ready', source: 'demo' });
  });

  it('adds a fingerspelled name to the name card', () => {
    const { convo } = setup();
    startActive(convo);
    convo.asr('My name is Rafi', true);
    const card = convo.snapshot().card;
    expect(card && card.kind).toBe('phrase');
    if (card && card.kind === 'phrase') expect(card.nameSpelling && card.nameSpelling.steps.map((s) => s.char).join('')).toBe('RAFI');
  });

  it('is honest when nothing matches and lets the wearer fingerspell a word', () => {
    const { convo } = setup();
    startActive(convo);
    convo.asr('The meeting moved to Banani', true);
    const s = convo.snapshot();
    expect(s.card && s.card.kind).toBe('unmatched');
    expect(s.status).toBe('unclear');
    convo.fingerspellWord('Banani');
    const c2 = convo.snapshot().card;
    expect(c2 && c2.kind).toBe('fingerspell');
  });

  it('quick-phrase chips work without voice', () => {
    const { convo } = setup();
    startActive(convo);
    expect(convo.choosePhrase('please-repeat').ok).toBe(true);
    const card = convo.snapshot().card;
    expect(card && card.kind === 'phrase' && card.card.id).toBe('please-repeat');
  });

  it('marks cards stale when the connection drops', () => {
    const { convo } = setup();
    startActive(convo);
    convo.asr('hello', true);
    convo.setOnline(false);
    expect(convo.snapshot().stale).toBe(true);
    expect(convo.snapshot().status).toBe('offline');
    convo.asr('thank you', true);
    const card = convo.snapshot().card;
    expect(card && card.kind === 'phrase' && card.card.id).toBe('hello');
  });

  it('live mode refuses unreviewed cards', () => {
    const { convo } = setup({ demo: false });
    startActive(convo);
    convo.asr('thank you', true);
    expect(convo.snapshot().card && convo.snapshot().card!.kind).toBe('unmatched');
    expect(convo.snapshot().source).toBe('live');
  });
});

describe('fingerspelling → text, confirm and echo', () => {
  it('builds MAYA with an unclear moment, confirms, hands the turn back, and echoes', () => {
    const { convo, results } = setup();
    startActive(convo);
    convo.command('switch_direction');

    let sawUnclear = false;
    for (const o of scriptToObservations(MAYA_WITH_UNCLEAR)) {
      convo.observeLetter(o);
      if (convo.snapshot().notice === UNCLEAR_TEXT) sawUnclear = true;
    }
    expect(sawUnclear).toBe(true);
    expect(convo.snapshot().spell.text).toBe('MAYA');

    // Nothing is final until the wearer confirms.
    expect(results().some((r) => r.mode === 'fingerspelling_to_text' && r.isFinal)).toBe(false);

    expect(convo.command('confirm').ok).toBe(true);
    const s = convo.snapshot();
    expect(s.lastConfirmed).toBe('MAYA');
    expect(s.thread[s.thread.length - 1]).toMatchObject({ who: 'partner', text: 'MAYA' });
    expect(s.mode).toBe('speech_to_sign');
    expect(s.turn).toBe('wearer');

    convo.command('echo');
    expect(convo.snapshot().echo && convo.snapshot().echo!.steps.map((x) => x.char).join('')).toBe('MAYA');
  });

  it('ignores letter frames on the wearer turn', () => {
    const { convo } = setup();
    startActive(convo);
    for (const o of scriptToObservations(MAYA_WITH_UNCLEAR)) convo.observeLetter(o);
    expect(convo.snapshot().spell.text).toBe('');
  });

  it('confirm with an empty buffer is refused', () => {
    const { convo } = setup();
    startActive(convo);
    convo.command('switch_direction');
    expect(convo.command('confirm').ok).toBe(false);
  });

  it('autoTurn can be turned off', () => {
    const { convo } = setup({ autoTurn: false });
    startActive(convo);
    convo.command('switch_direction');
    for (const o of scriptToObservations(MAYA_WITH_UNCLEAR)) convo.observeLetter(o);
    convo.command('confirm');
    expect(convo.snapshot().mode).toBe('fingerspelling_to_text');
  });
});

describe('thread', () => {
  it('keeps pinned items when trimming old ones', () => {
    let t = 0;
    const convo = new Conversation({ bank: PHRASE_BANK, demo: true, maxThread: 3, now: () => t++ });
    startActive(convo);
    convo.asr('hello', true);
    convo.command('pin');
    for (const p of ['thank you', 'please', 'sorry', 'goodbye']) convo.asr(p, true);
    const thread = convo.snapshot().thread;
    expect(thread).toHaveLength(3);
    expect(thread[0]).toMatchObject({ text: 'hello', pinned: true });
  });
});
