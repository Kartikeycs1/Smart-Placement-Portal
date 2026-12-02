const { isNum, isInt, isId } = require('../utils/validate');

test('isNum rejects null, empty, arrays, NaN', () => {
  for (const v of [null, undefined, '', '  ', [], {}, 'abc', NaN, Infinity]) expect(isNum(v, 0, 10)).toBe(false);
});
test('isNum accepts bounds and numeric strings', () => {
  expect(isNum(0, 0, 10)).toBe(true);
  expect(isNum('10', 0, 10)).toBe(true);
  expect(isNum(10.01, 0, 10)).toBe(false);
});
test('isInt rejects fractions and negatives', () => {
  expect(isInt(1.5, 0)).toBe(false);
  expect(isInt(-1, 0)).toBe(false);
  expect(isInt('3', 0)).toBe(true);
});
test('isId only accepts positive integers', () => {
  expect(isId('12')).toBe(true);
  for (const v of ['abc', '0', '-1', '1.5', '']) expect(isId(v)).toBe(false);
});
