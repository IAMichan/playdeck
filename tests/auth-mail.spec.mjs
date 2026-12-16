import { test, expect } from '@playwright/test';
import { codeMailTemplates } from '../server/auth/code-mail.js';

/* The sign-in code mail that Infaris Auth sends with our template (server/auth/code-mail.js). */

test.describe('sign-in code mail', () => {
  test('has a template for every language the app asks for, in the Playdeck look', () => {
    const t = codeMailTemplates();
    expect(Object.keys(t).sort()).toEqual(['en', 'nl']);
    for (const { subject, body } of Object.values(t)) {
      expect(subject).toContain('{{ .Code }}');
      expect(body).toContain('{{ .Code }}');
      expect(body).toContain('{{ .Minutes }}');
      expect(body).toContain('#F4ECDD'); // paper background
      expect(body).toContain('border-bottom-width:5px'); // the card's hard shadow
      expect(body).not.toMatch(/\sclass=/); // Infaris Auth would add its own look to a class
      expect(body.length).toBeLessThan(20_000); // the most Infaris Auth accepts
      // only variables Infaris Auth fills in for a code mail
      for (const [, name] of `${subject}${body}`.matchAll(/\{\{\s*\.(\w+)\s*\}\}/g)) expect(['Project', 'Code', 'Minutes', 'Email']).toContain(name);
    }
    expect(t.nl.subject).toBe('{{ .Code }} is je inlogcode voor Playdeck');
    expect(t.en.body).toContain('Your sign-in code for Playdeck');
  });
});
