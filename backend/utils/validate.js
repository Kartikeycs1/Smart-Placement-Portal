const BRANCHES = ['CSE', 'IT', 'ECE', 'EE', 'ME', 'CE'];

// Strict numeric checks: reject null, '', arrays, NaN (plain `x >= 0` accepts those)
const isNum = (v, min, max) =>
  (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) &&
  Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max;
const isInt = (v, min, max = 1000) => isNum(v, min, max) && Number.isInteger(Number(v));
const isId = (v) => /^[1-9]\d{0,9}$/.test(String(v));

module.exports = { BRANCHES, isNum, isInt, isId };
