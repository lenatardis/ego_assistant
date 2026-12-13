import { describe, expect, it } from 'vitest';
import { questionLanguage } from '../lib/chat.js';
import { systemPrompt } from '../lib/prompt.js';

const user = (text: string) => ({ role: 'user', parts: [{ text }] });
const toolResults = { role: 'user', parts: [{ functionResponse: { name: 'get_order', response: { result: {} } } }] };
const model = { role: 'model', parts: [{ text: 'Замовлення №4101…' }] };

describe('reply language', () => {
  it('follows the latest question, not the UI', () => {
    expect(questionLanguage([user('What is going on with order 4101?')], 'uk')).toBe('en');
    expect(questionLanguage([user('Що з замовленням 4101?')], 'en')).toBe('uk');
  });

  it('skips tool-result turns and earlier questions', () => {
    expect(questionLanguage([user('Що з 4101?'), model, user('And 4240?'), toolResults], 'uk')).toBe('en');
  });

  it('falls back to the UI language when the question has no letters', () => {
    expect(questionLanguage([user('4101')], 'en')).toBe('en');
    expect(questionLanguage([], 'uk')).toBe('uk');
  });

  it('tells the model to translate only when the languages differ', () => {
    expect(systemPrompt('crm', 'uk', 'manager', 'en')).toContain('Reply in English – the language of the user\'s latest question – even though tool results and help passages come in Ukrainian: translate them');
    expect(systemPrompt('crm', 'uk', 'manager')).not.toContain('translate them');
  });
});

describe('tidy', () => {
  it('turns «» into straight quotes', async () => {
    const { tidy } = await import('../lib/prompt.js');
    expect(tidy('На сторінці «Статус» — готово')).toBe('На сторінці "Статус" – готово');
  });
});
