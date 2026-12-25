// Сюжетная машина уровня: шаги, диалоги, выборы, ошибки. Без DOM — её можно тестировать в Node.
import type { Action, Choice, DialogNode, LevelData } from './types.ts';

export interface DialogView {
  /** Разрешённый id говорящего (hero, mentor, id NPC …). */
  speaker: string;
  text: string;
  choices?: string[];
  /** Это реплика-обратная связь после выбора. */
  isFeedback: boolean;
  consequence?: boolean;
  portrait?: string;
  mobilePortrait?: boolean;
}

interface Feedback { speaker: string; text: string; next?: string; backTo?: string; mobilePortrait?: boolean }

/** Звёзды по числу ошибок: 0 → 3, 1–2 → 2, 3 и больше → 1. */
export function starsForMistakes(mistakes: number): 1 | 2 | 3 {
  if (mistakes <= 0) return 3;
  if (mistakes <= 2) return 2;
  return 1;
}

export class Quest {
  step: string;
  mistakes = 0;
  helperId: string | null = null;
  private nodeId: string | null = null;
  private feedback: Feedback | null = null;
  private consequence: DialogView | null = null;
  private currentNpc: string | null = null;
  private events: string[] = [];

  readonly data: LevelData;

  constructor(data: LevelData) {
    this.data = data;
    this.step = data.startStep;
  }

  get active(): boolean {
    return this.nodeId !== null || this.feedback !== null;
  }

  get stars(): 1 | 2 | 3 {
    return starsForMistakes(this.mistakes);
  }

  objective(): string {
    return this.data.steps.find((s) => s.id === this.step)?.objective ?? '';
  }

  /** Начать диалог с NPC; возвращает false, если сейчас говорить нечего. */
  talk(npcId: string): boolean {
    if (this.active) return false;
    const npc = this.data.npcs.find((n) => n.id === npcId) ?? this.data.props?.find((p) => p.id === npcId);
    if (!npc) return false;
    const id = npc.talk[this.step] ?? npc.talk.default;
    if (!id) return false;
    this.currentNpc = npcId;
    this.enter(id);
    return true;
  }

  /** Начать диалог по id (для сценарных вставок). */
  start(id: string, npcId?: string): void {
    if (npcId) this.currentNpc = npcId;
    this.enter(id);
  }

  view(): DialogView | null {
    if (this.consequence) return this.consequence;
    if (this.feedback) {
      return { speaker: this.resolve(this.feedback.speaker), text: this.feedback.text, isFeedback: true, mobilePortrait: this.feedback.mobilePortrait };
    }
    const n = this.node();
    if (!n) return null;
    return {
      speaker: this.resolve(n.speaker),
      text: n.text,
      choices: n.choices?.map((c) => c.text),
      isFeedback: false,
      mobilePortrait: n.mobilePortrait,
    };
  }

  /** Подтверждение на реплике без выбора (или на обратной связи). */
  advance(): void {
    if (this.consequence) { this.consequence = null; return; }
    if (this.feedback) {
      const f = this.feedback;
      this.feedback = null;
      if (f.next) this.enter(f.next);
      else if (f.backTo) this.enter(f.backTo);
      else this.close();
      return;
    }
    const n = this.node();
    if (!n || n.choices) return;
    this.run(n.actions);
    if (n.next) this.enter(n.next);
    else this.close();
  }

  choose(index: number): void {
    const n = this.node();
    if (!n?.choices) return;
    const c: Choice | undefined = n.choices[index];
    if (!c) return;
    const backTo = this.nodeId;
    if (c.wrong) this.mistakes += 1;
    this.run(c.actions);
    if (c.feedback) {
      this.nodeId = null;
      this.feedback = {
        speaker: c.feedbackSpeaker ?? 'mentor',
        text: c.feedback,
        next: c.next,
        backTo: c.wrong ? (backTo ?? undefined) : undefined,
        mobilePortrait: Boolean(c.wrong && c.consequence),
      };
      if (c.wrong && c.consequence) {
        this.consequence = { speaker: this.resolve(n.speaker), text: c.consequence.text, portrait: c.consequence.portrait, isFeedback: false, consequence: true };
      }
    } else if (c.next) {
      this.enter(c.next);
    } else {
      this.close();
    }
  }

  takeEvents(): string[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private node(): DialogNode | null {
    return this.nodeId ? (this.data.dialogs[this.nodeId] ?? null) : null;
  }

  private enter(id: string): void {
    if (!this.data.dialogs[id]) throw new Error('Нет диалога: ' + id);
    this.nodeId = id;
    this.feedback = null;
    this.consequence = null;
  }

  private close(): void {
    this.nodeId = null;
    this.feedback = null;
    this.consequence = null;
  }

  private resolve(speaker: string): string {
    if (speaker === '$npc') return this.currentNpc ?? 'mentor';
    if (speaker === '$helper') return this.helperId ?? this.currentNpc ?? 'mentor';
    return speaker;
  }

  private run(actions?: Action[]): void {
    for (const a of actions ?? []) {
      if (a.type === 'setStep') this.step = a.step;
      else if (a.type === 'setHelper') this.helperId = this.currentNpc;
      else this.events.push(a.name);
    }
  }
}
