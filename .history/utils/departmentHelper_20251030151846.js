// utils/departmentHelper.js
const departmentMap = {
  'DEPT000001': 'Main Kitchen',
  'DEPT000002': 'Cafeteria',
  'DEPT000003': 'Storage Room',
  'DEPT000004': 'Office Supplies'
  // Add more departments as needed
};

exports.getDepartmentName = (departmentId) => {
  return departmentMap[departmentId] || 'General Department';
};

exports.getDepartmentId = (departmentName) => {
  // Reverse lookup to find ID from name
  for (const [id, name] of Object.entries(departmentMap)) {
    if (name === departmentName) return id;
  }
  return null;
};

exports.getAllDepartments = () => {
  return Object.entries(departmentMap).map(([id, name]) => ({
    id,
    name
  }));
};