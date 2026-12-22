import { describe, expect, test } from 'bun:test';
import { buildAntigravityQuotaGroups, mergeAntigravityQuotaPayloads } from '@/utils/quota';
import type { AntigravityQuotaSummaryPayload } from '@/types';

// daily-cloudcode-pa returns only the Claude/3P group; cloudcode-pa also returns Gemini Models.
const dailyClaudeOnly: AntigravityQuotaSummaryPayload = {
  groups: [
    {
      displayName: 'Claude and GPT models',
      buckets: [{ bucketId: '3p-weekly', remainingFraction: 0.99, resetTime: '2026-10-25T01:58:50Z' }],
    },
  ],
};

const cloudcodeWithGemini: AntigravityQuotaSummaryPayload = {
  groups: [
    {
      displayName: 'Gemini Models',
      buckets: [
        { bucketId: 'gemini-5h', remainingFraction: 1, resetTime: '2026-10-19T08:02:50Z' },
        { bucketId: 'gemini-weekly', remainingFraction: 0.97, resetTime: '2026-10-22T20:34:20Z' },
      ],
    },
    {
      displayName: 'Claude and GPT models',
      buckets: [{ bucketId: '3p-weekly', remainingFraction: 0.99, resetTime: '2026-10-25T01:58:50Z' }],
    },
  ],
};

describe('Antigravity multi-host quota merge', () => {
  test('keeps the Gemini weekly bucket when the first host omits it', () => {
    const groups = buildAntigravityQuotaGroups(
      mergeAntigravityQuotaPayloads([dailyClaudeOnly, cloudcodeWithGemini])
    );
    const gemini = groups.find((g) => g.label === 'Gemini Models');
    expect(gemini).toBeDefined();
    expect(gemini?.buckets.map((b) => b.id)).toEqual(['gemini-5h', 'gemini-weekly']);
    expect(gemini?.buckets.find((b) => b.id === 'gemini-weekly')?.remainingFraction).toBeCloseTo(0.97);
  });

  test('does not duplicate a bucket reported by two hosts', () => {
    const groups = buildAntigravityQuotaGroups(
      mergeAntigravityQuotaPayloads([dailyClaudeOnly, cloudcodeWithGemini])
    );
    const ids = groups.flatMap((g) => g.buckets.map((b) => b.id));
    expect(ids.filter((id) => id === '3p-weekly')).toHaveLength(1);
  });

  test('a single payload passes through unchanged', () => {
    const groups = buildAntigravityQuotaGroups(mergeAntigravityQuotaPayloads([cloudcodeWithGemini]));
    expect(groups.map((g) => g.label)).toEqual(['Gemini Models', 'Claude and GPT models']);
  });
});
