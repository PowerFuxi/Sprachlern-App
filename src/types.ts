export type Lang = 'en' | 'it';

export interface VocabItem {
  id: string;
  topic: string;
  level: string;
  de: string;
  target: string;
  example?: string;
  exampleDe?: string;
}

export interface Example {
  target: string;
  de: string;
}

export type Exercise =
  | { id: string; type: 'choice'; prompt: string; options: string[]; answer: string; explain?: string }
  | { id: string; type: 'input'; prompt: string; answer: string[]; explain?: string };

export interface GrammarLesson {
  id: string;
  title: string;
  level: string;
  summary: string;
  explanation: string[];
  examples: Example[];
  exercises: Exercise[];
}

export interface DialogLine {
  speaker: string;
  you: boolean;
  text: string;
  de: string;
}

export interface SituationQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  explain?: string;
}

export interface Situation {
  id: string;
  title: string;
  level: string;
  setting: string;
  goal: string;
  lines: DialogLine[];
  phrases: Example[];
  practice: SituationQuestion[];
}

export interface LangContent {
  lang: Lang;
  name: string;
  flag: string;
  speechLang: string;
  vocab: VocabItem[];
  grammar: GrammarLesson[];
  situations: Situation[];
}
