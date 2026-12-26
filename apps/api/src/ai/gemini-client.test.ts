import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AuditReport } from '../audit/types.js';
import { parseGeminiSuggestions, readGeminiText } from './gemini-client.js';
import { buildSuggestionPrompt } from './prompt.js';

const report: AuditReport = {
  url: 'https://example.com/',
  crawledPages: ['https://example.com/'],
  overallScore: 70,
  categories: {
    https: 100,
    availability: 100,
    performance: 80,
    seo: 70,
    accessibility: 60,
    crawlability: 50,
    structuredData: 0,
  },
  issues: [
    {
      code: 'missing_meta_description',
      severity: 'warning',
      page: 'https://example.com/',
      message: 'Meta description is missing',
    },
  ],
  pagespeed: { source: 'mock', lcpMs: null, cls: null, inpMs: null },
  checks: {
    https: true,
    homepageStatus: 200,
    responseTimeMs: 1200,
    pageSizeBytes: 500,
    robotsTxt: false,
    sitemapXml: false,
    structuredData: false,
    sampledLinks: 0,
    brokenLinks: 0,
  },
};

describe('Gemini suggestions', () => {
  it('builds a prompt from the saved report and not from HTML', () => {
    const prompt = buildSuggestionPrompt(report);
    assert.match(prompt, /Analyse only the JSON audit report/);
    assert.match(prompt, /Do not request, invent, or assume raw HTML/);
    assert.match(prompt, /missing_meta_description/);
    assert.doesNotMatch(prompt, /<html/i);
  });

  it('parses valid Gemini JSON into suggestions', () => {
    const suggestions = parseGeminiSuggestions(
      JSON.stringify({
        suggestions: [
          {
            category: 'seo',
            title: 'Add a meta description',
            detail: 'Write a short summary for https://example.com/.',
          },
        ],
      }),
    );

    assert.equal(suggestions.length, 1);
    assert.equal(suggestions[0]?.category, 'seo');
  });

  it('rejects suggestions with an unknown category', () => {
    assert.throws(() =>
      parseGeminiSuggestions(
        JSON.stringify({
          suggestions: [
            {
              category: 'security',
              title: 'Nope',
              detail: 'Not an allowed category',
            },
          ],
        }),
      ),
    );
  });

  it('reads text from a Gemini generateContent payload', () => {
    const text = readGeminiText({
      candidates: [{ content: { parts: [{ text: '{"suggestions":[]}' }] } }],
    });
    assert.equal(text, '{"suggestions":[]}');
  });
});
