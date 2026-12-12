import type { GrammarLesson, Lang, LangContent, Situation, VocabItem } from '../types';
import enVocab from './en/vocab.json';
import enGrammar from './en/grammar.json';
import enSituations from './en/situations.json';
import itVocab from './it/vocab.json';
import itGrammar from './it/grammar.json';
import itSituations from './it/situations.json';

export const CONTENT: Record<Lang, LangContent> = {
  en: {
    lang: 'en',
    name: 'Englisch',
    flag: '🇬🇧',
    speechLang: 'en-GB',
    vocab: enVocab as VocabItem[],
    grammar: enGrammar as GrammarLesson[],
    situations: enSituations as Situation[],
  },
  it: {
    lang: 'it',
    name: 'Italienisch',
    flag: '🇮🇹',
    speechLang: 'it-IT',
    vocab: itVocab as VocabItem[],
    grammar: itGrammar as GrammarLesson[],
    situations: itSituations as Situation[],
  },
};

export const LANGS: Lang[] = ['en', 'it'];
