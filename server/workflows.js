// Config-driven workflows. The engine (engine.js) knows nothing about specific forms:
// it just walks `stages` in order. assignee = username of the reviewer, or '*rows'
// meaning "each subject teacher on the form's rows approves only their own rows".
export const WORKFLOWS = {
  letter: {
    kind: 'letter', prefix: 'PL', table: 'permission_letters', label: 'Permission Letter',
    firstReject: 'close',          // Stephen rejects -> record closed, student writes a fresh letter
    finalStatus: 'approved',
    stages: [
      { key: 'faculty', label: 'Faculty In-charge review', role: 'Faculty In-charge', assignee: 'stephen.r' },
      { key: 'hod', label: 'HOD approval', role: 'HOD', assignee: 'vinay.k' },
    ],
  },
  blue: {
    kind: 'blue', prefix: 'BLU', table: 'blue_forms', label: 'Blue Form (Medical Leave)',
    firstReject: 'return',         // first-stage rejection returns the form to the student to correct
    finalStatus: 'completed',
    deadline: { setting: 'blue_deadline_days', field: 'resumption_date', fallbackDays: 10 },
    stages: [
      { key: 'subject', label: 'Subject Teacher approval', role: 'Subject Teacher', assignee: '*rows' },
      { key: 'class_teacher', label: 'Class Teacher approval', role: 'Class Teacher', assignee: 'stephen.r' },
      { key: 'hod', label: 'HOD approval', role: 'HOD', assignee: 'vinay.k' },
      { key: 'coordinator', label: 'Coordinator (final)', role: 'Coordinator', assignee: 'dayana.david' },
    ],
  },
  yellow: {
    kind: 'yellow', prefix: 'YEL', table: 'yellow_forms', label: 'Yellow Form (Co-curricular / Extra-curricular)',
    firstReject: 'return',
    finalStatus: 'completed',
    deadline: { setting: 'yellow_deadline_days', field: 'end_date', fallbackDays: 7 },
    stages: [
      { key: 'faculty_incharge', label: 'Faculty In-charge approval', role: 'Faculty In-charge', assignee: 'stephen.r' },
      { key: 'class_teacher', label: 'Class Teacher approval', role: 'Class Teacher', assignee: 'stephen.r' },
      { key: 'hod', label: 'HOD approval', role: 'HOD', assignee: 'vinay.k' },
      { key: 'coordinator', label: 'Coordinator (final)', role: 'Coordinator', assignee: 'dayana.david' },
    ],
  },
};

export const KIND_BY_PREFIX = { PL: 'letter', BLU: 'blue', YEL: 'yellow' };
export const PERIODS = ['M1', 'M2', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
