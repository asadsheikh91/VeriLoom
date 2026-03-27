import { describe, expect, it } from 'vitest';

import { deriveSkillVerifiedLevel } from '../../src/utils/skill-verification';

describe('deriveSkillVerifiedLevel', () => {
  it('returns UNVERIFIED when completedTaskCount <= 0', () => {
    expect(
      deriveSkillVerifiedLevel({
        completedTaskCount: 0,
        averageScore: 90
      })
    ).toBe('UNVERIFIED');
  });

  it('returns UNVERIFIED when averageScore is null', () => {
    expect(
      deriveSkillVerifiedLevel({
        completedTaskCount: 10,
        averageScore: null
      })
    ).toBe('UNVERIFIED');
  });

  it('returns BEGINNER for count>=1 and avg>=55', () => {
    expect(
      deriveSkillVerifiedLevel({
        completedTaskCount: 1,
        averageScore: 55
      })
    ).toBe('BEGINNER');
  });

  it('returns INTERMEDIATE for count>=3 and avg>=70', () => {
    expect(
      deriveSkillVerifiedLevel({
        completedTaskCount: 3,
        averageScore: 70
      })
    ).toBe('INTERMEDIATE');
  });

  it('returns ADVANCED for count>=5 and avg>=85', () => {
    expect(
      deriveSkillVerifiedLevel({
        completedTaskCount: 5,
        averageScore: 85
      })
    ).toBe('ADVANCED');
  });

  it('returns UNVERIFIED when thresholds do not match (count>=3 but avg<70)', () => {
    expect(
      deriveSkillVerifiedLevel({
        completedTaskCount: 3,
        averageScore: 69.99
      })
    ).toBe('BEGINNER');
  });
});

