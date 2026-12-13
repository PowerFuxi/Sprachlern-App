import { describe, expect, it } from 'vitest';
import { micErrorFor } from './speech';

describe('micErrorFor', () => {
  it('gibt bei verweigertem Mikrofon eine Anleitung mit', () => {
    const e = micErrorFor('not-allowed');
    expect(e.message).toMatch(/Mikrofon/);
    expect(e.help).toBeTruthy();
  });
  it('behandelt getUserMedia-Fehler wie Spracherkennungs-Fehler', () => {
    expect(micErrorFor('NotAllowedError').message).toBe(micErrorFor('not-allowed').message);
  });
  it('fällt bei unbekannten Fehlern auf „Nichts verstanden“ zurück', () => {
    expect(micErrorFor('no-speech').message).toMatch(/Nichts verstanden/);
  });
});
