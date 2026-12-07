/**
 * Conversation: the "brain" between Closer's interaction layer and its output
 * layer.
 *
 *   interaction layer (pinch, UI, ASR text, letter observations)
 *        │  command() / asr() / observeLetter()
 *        ▼
 *   Conversation  ── enforces consent, capture, no-guess and turn rules
 *        │  emits Effects (start/stop mic & camera, earcons)
 *        │  emits ResultEvents (spec §06 shared result event)
 *        ▼  emits Snapshots (everything the UI needs to draw, nothing else)
 *   output layer (sign card, Ghost Hands, letter tiles, thread)
 *
 * The UI never decides what is final; it renders snapshots.
 */

import { Gate, gateCommand } from './controls';
import { spell, SpellSequence } from './fingerspell';
import { CommittedLetter, FrameQuality, LetterBuffer, LetterBufferConfig, LetterObservation, SpellState } from './letterBuffer';
import { PhraseBank, PhraseCard, PhraseResolver, ResolveOptions } from './phrases';
import { SignDictionary } from './dictionary';
import { Command, Earcon, Effect, InputSource, Mode, ResultEvent, ResultStatus, Source } from './types';

export type Phase = 'idle' | 'consent' | 'active' | 'paused' | 'stopped';
export type Turn = 'wearer' | 'partner';

export type CardView =
  | {
      kind: 'phrase';
      card: PhraseCard;
      confidence: number;
      unreviewed: boolean;
      name?: string;
      nameSpelling?: SpellSequence;
    }
  | { kind: 'fingerspell'; word: string; reason: 'name' | 'selected'; spelling: SpellSequence }
  | { kind: 'ambiguous'; options: { id: string; english: string; confidence: number }[] }
  | { kind: 'unmatched'; text: string; candidates: string[] };

export interface ThreadItem {
  id: number;
  who: Turn;
  text: string;
  cardId?: string;
  t: number;
  pinned: boolean;
  source: Source;
}

export interface Snapshot {
  phase: Phase;
  mode: Mode;
  turn: Turn;
  status: ResultStatus | 'idle' | 'consent';
  online: boolean;
  source: Source;
  capture: { mic: boolean; camera: boolean };
  transcript: { text: string; isFinal: boolean } | null;
  card: CardView | null;
  /** True when shown output is older than a connection loss. Never present stale output as live. */
  stale: boolean;
  spell: { state: SpellState; letters: CommittedLetter[]; text: string; meanConfidence: number | null };
  lastConfirmed: string | null;
  echo: SpellSequence | null;
  thread: ThreadItem[];
  /** One short line for the wearer, e.g. "Unclear — please repeat". */
  notice: string | null;
}

export type ConversationMessage =
  | { type: 'effect'; effect: Effect }
  | { type: 'result'; event: ResultEvent }
  | { type: 'snapshot'; snapshot: Snapshot };

export interface ConversationOptions {
  bank: PhraseBank;
  /** Demo mode: results are badged DEMO and unreviewed cards may show (flagged). */
  demo?: boolean;
  /** After the wearer confirms the partner's word, hand the turn back to the wearer. */
  autoTurn?: boolean;
  letterConfig?: Partial<LetterBufferConfig>;
  resolveOptions?: ResolveOptions;
  /** Layer 3: whole-word signs from the ASL-LEX dictionary (optional). */
  dictionary?: SignDictionary;
  maxThread?: number;
  now?: () => number;
}

const GUIDANCE_TEXT: { [K in FrameQuality]: string } = {
  ok: '',
  too_small: 'Hand looks small — ask them to sign a little closer',
  occluded: 'Hand is partly hidden',
  out_of_view: 'Hand is out of view',
  unstable: 'Hold steady for a moment',
};

export const UNCLEAR_TEXT = 'Unclear — please repeat';

export class Conversation {
  private readonly resolver: PhraseResolver;
  private readonly letters: LetterBuffer;
  private readonly demo: boolean;
  private readonly autoTurn: boolean;
  private readonly maxThread: number;
  private readonly now: () => number;
  private readonly listeners: ((m: ConversationMessage) => void)[] = [];

  private phase: Phase = 'idle';
  private mode: Mode = 'speech_to_sign';
  private turn: Turn = 'wearer';
  private status: ResultStatus | 'idle' | 'consent' = 'idle';
  private online = true;
  private mic = false;
  private camera = false;
  private transcript: { text: string; isFinal: boolean } | null = null;
  private card: CardView | null = null;
  private lastCard: CardView | null = null;
  private stale = false;
  private lastConfirmed: string | null = null;
  private echo: SpellSequence | null = null;
  private thread: ThreadItem[] = [];
  private threadSeq = 0;
  private notice: string | null = null;

  constructor(opts: ConversationOptions) {
    this.demo = !!opts.demo;
    this.autoTurn = opts.autoTurn !== undefined ? opts.autoTurn : true;
    this.maxThread = opts.maxThread || 12;
    this.now = opts.now || (() => Date.now());
    const resolveOptions: ResolveOptions = { ...(opts.resolveOptions || {}) };
    if (resolveOptions.allowUnreviewed === undefined) resolveOptions.allowUnreviewed = this.demo;
    this.resolver = new PhraseResolver(opts.bank, resolveOptions, opts.dictionary || null);
    this.letters = new LetterBuffer(opts.letterConfig || {});
  }

  on(listener: (m: ConversationMessage) => void): () => void {
    this.listeners.push(listener);
    return () => {
      const i = this.listeners.indexOf(listener);
      if (i !== -1) this.listeners.splice(i, 1);
    };
  }

  /** Phrase cards the wearer can pick by pinch (the voice-free path). */
  quickPhrases(): PhraseCard[] {
    return this.resolver.usableCards();
  }

  // ───────────────────────────── commands ─────────────────────────────

  command(cmd: Command, source: InputSource = 'pinch'): Gate {
    const gate = gateCommand(cmd, source);
    if (!gate.ok) {
      this.notice = gate.reason || null;
      this.publish();
      return gate;
    }
    const result = this.apply(cmd);
    if (!result.ok && result.reason) this.notice = result.reason;
    this.publish();
    return result;
  }

  private apply(cmd: Command): Gate {
    switch (cmd) {
      case 'start':
        if (this.phase === 'active' || this.phase === 'paused' || this.phase === 'consent') {
          return { ok: false, reason: 'Already started' };
        }
        this.phase = 'consent';
        this.status = 'consent';
        this.notice = null;
        return { ok: true };

      case 'accept_consent':
        if (this.phase !== 'consent') return { ok: false, reason: 'Nothing to agree to' };
        this.phase = 'active';
        this.mode = 'speech_to_sign';
        this.turn = 'wearer';
        this.notice = null;
        this.startCaptureFor(this.mode);
        this.earcon('session_start');
        return { ok: true };

      case 'decline_consent':
        if (this.phase !== 'consent') return { ok: false, reason: 'Nothing to decline' };
        this.phase = 'idle';
        this.status = 'idle';
        return { ok: true };

      case 'switch_direction':
        if (this.phase !== 'active') return this.notActive();
        this.setMode(this.mode === 'speech_to_sign' ? 'fingerspelling_to_text' : 'speech_to_sign');
        return { ok: true };

      case 'pause':
        if (this.phase !== 'active') return this.notActive();
        this.stopCapture();
        this.phase = 'paused';
        this.status = 'paused';
        this.earcon('paused');
        return { ok: true };

      case 'resume':
        if (this.phase !== 'paused') return { ok: false, reason: 'Not paused' };
        this.phase = 'active';
        this.startCaptureFor(this.mode);
        return { ok: true };

      case 'stop':
        if (this.phase === 'idle') return { ok: false, reason: 'Nothing to stop' };
        this.stopCapture();
        this.emit({ type: 'effect', effect: { type: 'clear_buffers' } });
        this.resetSessionData();
        this.phase = 'stopped';
        this.status = 'stopped';
        this.earcon('stopped');
        this.result({ mode: this.mode, inputText: '', isFinal: true, status: 'stopped' });
        return { ok: true };

      case 'repeat':
        if (this.phase !== 'active') return this.notActive();
        if (!this.lastCard) return { ok: false, reason: 'Nothing to show again yet' };
        this.card = this.lastCard;
        this.stale = false;
        this.earcon('card_ready');
        return { ok: true };

      case 'pin': {
        if (this.thread.length === 0) return { ok: false, reason: 'Nothing to pin yet' };
        const last = this.thread[this.thread.length - 1];
        last.pinned = !last.pinned;
        return { ok: true };
      }

      case 'backspace':
        if (!this.inSpelling()) return this.notSpelling();
        this.letters.backspace();
        return { ok: true };

      case 'word_break':
        if (!this.inSpelling()) return this.notSpelling();
        this.letters.wordBreak();
        return { ok: true };

      case 'clear':
        if (!this.inSpelling()) return this.notSpelling();
        this.letters.clear();
        this.notice = null;
        return { ok: true };

      case 'confirm': {
        if (!this.inSpelling()) return this.notSpelling();
        const mean = this.letters.meanConfidence();
        const word = this.letters.confirm();
        if (!word) return { ok: false, reason: 'No letters to confirm yet' };
        this.lastConfirmed = word;
        this.notice = null;
        this.addThread('partner', word);
        this.earcon('word_confirmed');
        this.result({
          mode: 'fingerspelling_to_text',
          inputText: word,
          outputText: word,
          confidence: mean !== null ? mean : undefined,
          isFinal: true,
          status: 'ready',
        });
        if (this.autoTurn) this.setMode('speech_to_sign');
        return { ok: true };
      }

      case 'echo':
        if (this.phase !== 'active') return this.notActive();
        if (!this.lastConfirmed) return { ok: false, reason: 'Confirm a word first' };
        this.echo = spell(this.lastConfirmed);
        return { ok: true };
    }
    return { ok: false, reason: 'Unhandled command' };
  }

  // ───────────────────────────── speech path ─────────────────────────────

  /** Feed ASR updates (Lens: AsrModule onTranscriptionUpdateEvent). */
  asr(text: string, isFinal: boolean): void {
    if (this.phase !== 'active' || this.mode !== 'speech_to_sign' || !this.mic) return;
    if (!this.online) return;

    this.transcript = { text, isFinal };
    if (!isFinal) {
      this.status = 'listening';
      this.result({ mode: 'speech_to_sign', inputText: text, isFinal: false, status: 'listening' });
      this.publish();
      return;
    }
    this.showResolution(text);
    this.publish();
  }

  /** The voice-free path: the wearer pinches a quick-phrase chip. */
  choosePhrase(id: string): Gate {
    if (this.phase !== 'active') {
      const g = this.notActive();
      this.notice = g.reason || null;
      this.publish();
      return g;
    }
    const card = this.resolver.byId(id);
    if (!card) {
      this.notice = 'That phrase is not available';
      this.publish();
      return { ok: false, reason: this.notice };
    }
    if (this.mode !== 'speech_to_sign') this.setMode('speech_to_sign');
    this.transcript = { text: card.english, isFinal: true };
    this.presentPhrase(card, 1, card.review.status !== 'reviewed', undefined);
    this.publish();
    return { ok: true };
  }

  /** Whether a word has a whole sign (bank or dictionary, through word forms / synonyms). */
  canSign(word: string): boolean {
    return !!this.resolver.signFor(word);
  }

  /** The wearer picks a word from an unmatched sentence to sign as a whole word. */
  signWord(word: string): Gate {
    if (this.phase !== 'active') return this.notActive();
    const card = this.resolver.signFor(word);
    if (!card) return { ok: false, reason: 'No sign for that word yet: fingerspell it' };
    if (this.mode !== 'speech_to_sign') this.setMode('speech_to_sign');
    this.transcript = { text: word, isFinal: true };
    this.presentPhrase(card, 1, card.review.status !== 'reviewed', undefined);
    this.publish();
    return { ok: true };
  }

  /** The wearer picks a word from an unmatched sentence to fingerspell. */
  fingerspellWord(word: string): Gate {
    if (this.phase !== 'active') return this.notActive();
    const sequence = spell(word);
    if (sequence.steps.length === 0) return { ok: false, reason: 'Nothing to fingerspell' };
    this.setCard({ kind: 'fingerspell', word, reason: 'selected', spelling: sequence });
    this.addThread('wearer', word);
    this.earcon('card_ready');
    this.result({
      mode: 'speech_to_sign',
      inputText: word,
      outputId: 'fingerspell',
      outputText: word,
      isFinal: true,
      status: 'ready',
    });
    this.publish();
    return { ok: true };
  }

  private showResolution(text: string): void {
    this.status = 'processing';
    const r = this.resolver.resolve(text);
    switch (r.kind) {
      case 'empty':
        this.status = 'listening';
        return;
      case 'phrase':
        this.presentPhrase(r.card, r.confidence, r.unreviewed, r.name);
        return;
      case 'fingerspell': {
        const spelling = spell(r.word);
        this.setCard({ kind: 'fingerspell', word: r.word, reason: r.reason, spelling });
        this.status = 'ready';
        this.addThread('wearer', text);
        this.earcon('card_ready');
        this.result({ mode: 'speech_to_sign', inputText: text, outputId: 'fingerspell', outputText: r.word, isFinal: true, status: 'ready' });
        return;
      }
      case 'ambiguous':
        this.setCard({
          kind: 'ambiguous',
          options: r.options.map((o) => ({ id: o.card.id, english: o.card.english, confidence: o.confidence })),
        });
        this.status = 'unclear';
        this.notice = 'Which did you mean?';
        this.earcon('unclear');
        this.result({ mode: 'speech_to_sign', inputText: text, isFinal: true, status: 'unclear' });
        return;
      case 'unmatched':
        this.setCard({ kind: 'unmatched', text: r.text, candidates: r.candidates });
        this.status = 'unclear';
        this.notice = 'No reviewed sign for that yet — pick a quick phrase or fingerspell a word';
        this.earcon('unclear');
        this.result({ mode: 'speech_to_sign', inputText: text, isFinal: true, status: 'unclear' });
        return;
    }
  }

  private presentPhrase(card: PhraseCard, confidence: number, unreviewed: boolean, name: string | undefined): void {
    const view: CardView = { kind: 'phrase', card, confidence, unreviewed };
    if (name) {
      view.name = name;
      view.nameSpelling = spell(name);
    }
    this.setCard(view);
    this.status = 'ready';
    this.notice = null;
    this.addThread('wearer', name ? `${card.english} ${name}` : card.english, card.id);
    this.earcon('card_ready');
    this.result({
      mode: 'speech_to_sign',
      inputText: this.transcript ? this.transcript.text : card.english,
      outputId: card.id,
      outputText: card.english,
      confidence,
      isFinal: true,
      status: 'ready',
    });
  }

  // ───────────────────────────── fingerspelling path ─────────────────────────────

  /** Feed one classified frame (live model, recorded clip, or scripted partner). */
  observeLetter(obs: LetterObservation): void {
    if (this.phase !== 'active' || this.mode !== 'fingerspelling_to_text' || !this.camera) return;
    const events = this.letters.push(obs);
    for (const e of events) {
      switch (e.type) {
        case 'letter':
          this.status = 'processing';
          this.notice = null;
          this.earcon('letter');
          this.result({
            mode: 'fingerspelling_to_text',
            inputText: this.letters.text(),
            confidence: e.letter.confidence,
            isFinal: false,
            status: 'processing',
          });
          break;
        case 'unclear':
          this.status = 'unclear';
          this.notice = UNCLEAR_TEXT;
          this.earcon('unclear');
          this.result({ mode: 'fingerspelling_to_text', inputText: this.letters.text(), isFinal: false, status: 'unclear' });
          break;
        case 'guidance':
          this.notice = GUIDANCE_TEXT[e.quality] || null;
          break;
        case 'hand_lost':
          this.status = 'listening';
          break;
        case 'tracking':
          this.status = 'listening';
          if (this.notice && this.notice !== UNCLEAR_TEXT) this.notice = null;
          break;
      }
    }
    if (events.length > 0) this.publish();
  }

  // ───────────────────────────── connectivity ─────────────────────────────

  setOnline(online: boolean): void {
    if (this.online === online) return;
    this.online = online;
    if (!online) {
      if (this.card) this.stale = true;
      if (this.phase === 'active') {
        this.status = 'offline';
        this.notice = 'Offline — captions and cards may be out of date';
        this.earcon('offline');
        this.result({ mode: this.mode, inputText: '', isFinal: false, status: 'offline' });
      }
    } else if (this.phase === 'active') {
      this.status = 'listening';
      this.notice = null;
    }
    this.publish();
  }

  // ───────────────────────────── snapshot ─────────────────────────────

  snapshot(): Snapshot {
    return {
      phase: this.phase,
      mode: this.mode,
      turn: this.turn,
      status: this.status,
      online: this.online,
      source: this.demo ? 'demo' : 'live',
      capture: { mic: this.mic, camera: this.camera },
      transcript: this.transcript,
      card: this.card,
      stale: this.stale,
      spell: {
        state: this.letters.getState(),
        letters: this.letters.getLetters(),
        text: this.letters.text(),
        meanConfidence: this.letters.meanConfidence(),
      },
      lastConfirmed: this.lastConfirmed,
      echo: this.echo,
      thread: this.thread.map((t) => ({ ...t })),
      notice: this.notice,
    };
  }

  // ───────────────────────────── internals ─────────────────────────────

  private setMode(mode: Mode): void {
    if (this.mode === mode) return;
    this.stopCapture();
    this.mode = mode;
    this.turn = mode === 'speech_to_sign' ? 'wearer' : 'partner';
    this.transcript = null;
    this.notice = null;
    if (mode === 'fingerspelling_to_text') this.card = null;
    this.echo = null;
    if (this.phase === 'active') this.startCaptureFor(mode);
  }

  private startCaptureFor(mode: Mode): void {
    if (mode === 'speech_to_sign') {
      if (!this.mic) {
        this.mic = true;
        this.emit({ type: 'effect', effect: { type: 'start_mic' } });
      }
    } else if (!this.camera) {
      this.camera = true;
      this.emit({ type: 'effect', effect: { type: 'start_camera' } });
    }
    this.status = this.online ? 'listening' : 'offline';
  }

  private stopCapture(): void {
    if (this.mic) {
      this.mic = false;
      this.emit({ type: 'effect', effect: { type: 'stop_mic' } });
    }
    if (this.camera) {
      this.camera = false;
      this.emit({ type: 'effect', effect: { type: 'stop_camera' } });
    }
  }

  private resetSessionData(): void {
    this.letters.clear();
    this.transcript = null;
    this.card = null;
    this.lastCard = null;
    this.stale = false;
    this.lastConfirmed = null;
    this.echo = null;
    this.thread = [];
    this.notice = null;
    this.mode = 'speech_to_sign';
    this.turn = 'wearer';
  }

  private setCard(card: CardView): void {
    this.card = card;
    this.stale = false;
    if (card.kind === 'phrase' || card.kind === 'fingerspell') this.lastCard = card;
  }

  private addThread(who: Turn, text: string, cardId?: string): void {
    this.thread.push({
      id: ++this.threadSeq,
      who,
      text,
      cardId,
      t: this.now(),
      pinned: false,
      source: this.demo ? 'demo' : 'live',
    });
    // Drop the oldest unpinned items beyond the limit; pinned items stay.
    while (this.thread.length > this.maxThread) {
      let dropAt = -1;
      for (let i = 0; i < this.thread.length; i++) {
        if (!this.thread[i].pinned) {
          dropAt = i;
          break;
        }
      }
      if (dropAt === -1) break;
      this.thread.splice(dropAt, 1);
    }
  }

  private inSpelling(): boolean {
    return this.phase === 'active' && this.mode === 'fingerspelling_to_text';
  }

  private notActive(): Gate {
    return { ok: false, reason: 'Start a conversation first' };
  }

  private notSpelling(): Gate {
    return { ok: false, reason: 'Letter controls work on their turn — switch turn first' };
  }

  private earcon(earcon: Earcon): void {
    this.emit({ type: 'effect', effect: { type: 'play_earcon', earcon } });
  }

  private result(partial: Omit<ResultEvent, 'timestamp' | 'source'>): void {
    this.emit({ type: 'result', event: { ...partial, timestamp: this.now(), source: this.demo ? 'demo' : 'live' } });
  }

  private publish(): void {
    this.emit({ type: 'snapshot', snapshot: this.snapshot() });
  }

  private emit(m: ConversationMessage): void {
    for (const l of this.listeners.slice()) l(m);
  }
}
