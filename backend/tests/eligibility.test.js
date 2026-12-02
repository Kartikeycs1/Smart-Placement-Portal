const { isEligible } = require('../utils/eligibility');

const crit = { branches: ['CSE', 'IT'], min_cgpa: 7, max_backlogs: 0 };
const st = (o) => ({ branch: 'CSE', cgpa: 7.5, backlogs: 0, ...o });

test('eligible student passes', () => expect(isEligible(st({}), crit)).toBe(true));
test('CGPA exactly on boundary passes', () => expect(isEligible(st({ cgpa: 7 }), crit)).toBe(true));
test('CGPA just below fails', () => expect(isEligible(st({ cgpa: 6.99 }), crit)).toBe(false));
test('backlog above limit fails', () => expect(isEligible(st({ backlogs: 1 }), crit)).toBe(false));
test('wrong branch fails', () => expect(isEligible(st({ branch: 'ME' }), crit)).toBe(false));
test('empty branch list means all branches', () =>
  expect(isEligible(st({ branch: 'ME' }), { ...crit, branches: [] })).toBe(true));
test('missing data fails safely', () => expect(isEligible(null, crit)).toBe(false));
