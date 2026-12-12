const { parseCpu, parseMemory } = require('../../src/utils/units');

describe('parseCpu', () => {
  it.each([
    ['500m', 0.5],
    ['250m', 0.25],
    ['1', 1],
    ['1.5', 1.5],
    [2, 2],
  ])('%p → %p cores', (input, expected) => {
    expect(parseCpu(input)).toBeCloseTo(expected);
  });

  it.each(['2 cores', 'abc', '', null, undefined, -1, '1Gi'])('returns null for invalid %p', (input) => {
    expect(parseCpu(input)).toBeNull();
  });
});

describe('parseMemory (GiB)', () => {
  it.each([
    ['1Gi', 1],
    ['512Mi', 0.5],
    ['1024Ki', 1 / 1024],
    ['1G', 1e9 / 1024 ** 3],
    [1073741824, 1],
  ])('%p → %p GiB', (input, expected) => {
    expect(parseMemory(input)).toBeCloseTo(expected, 6);
  });

  it.each(['1 GB', 'lots', '', null, '5Zi'])('returns null for invalid %p', (input) => {
    expect(parseMemory(input)).toBeNull();
  });
});
