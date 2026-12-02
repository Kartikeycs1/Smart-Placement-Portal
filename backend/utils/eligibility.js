// Single source of truth for the apply-time eligibility check.
function isEligible(student, criteria) {
  if (!student || !criteria) return false;
  const branchOk = !criteria.branches || criteria.branches.length === 0 || criteria.branches.includes(student.branch);
  return branchOk && Number(student.cgpa) >= Number(criteria.min_cgpa) && Number(student.backlogs) <= Number(criteria.max_backlogs);
}
module.exports = { isEligible };
