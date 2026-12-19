import type { LeaveBalance, LeaveRequest } from '../types';

export const mockLeaveBalances: LeaveBalance[] = [
  { userId: 'usr-8', leaveType: 'Annual Leave', entitlement: 20, used: 6, remaining: 14 },
  { userId: 'usr-8', leaveType: 'Sick Leave', entitlement: 10, used: 1, remaining: 9 },
  { userId: 'usr-8', leaveType: 'Compassionate Leave', entitlement: 5, used: 0, remaining: 5 },
  { userId: 'usr-8', leaveType: 'Study Leave', entitlement: 5, used: 0, remaining: 5 },
];

export const mockLeaveRequests: LeaveRequest[] = [
  {
    id: 'lv-1',
    userId: 'usr-8',
    userName: 'Kelechi Eze',
    type: 'Annual Leave',
    startDate: '2026-12-22',
    endDate: '2026-12-24',
    workingDays: 3,
    reason: 'End-of-year family travel to Enugu',
    status: 'Pending Line Manager',
    approvals: [
      { role: 'Line Manager', approverName: 'Sadiq Abdullahi', status: 'Pending' },
      { role: 'HR', approverName: 'Funke Akindele', status: 'Pending' },
    ],
  },
  {
    id: 'lv-2',
    userId: 'usr-5',
    userName: 'Ngozi Okafor',
    type: 'Annual Leave',
    startDate: '2026-12-29',
    endDate: '2026-12-31',
    workingDays: 3,
    reason: 'Year-end break',
    status: 'Pending HR',
    approvals: [
      {
        role: 'Line Manager',
        approverName: 'Amina Bello',
        status: 'Approved',
        comment: 'Approved, handover covered.',
        actedAt: '2026-12-18T11:00',
      },
      { role: 'HR', approverName: 'Funke Akindele', status: 'Pending' },
    ],
  },
  {
    id: 'lv-3',
    userId: 'usr-3',
    userName: 'Tunde Adeyemi',
    type: 'Sick Leave',
    startDate: '2026-12-08',
    endDate: '2026-12-09',
    workingDays: 2,
    reason: 'Medical check-up at Nizamiye Hospital',
    status: 'Approved',
    approvals: [
      { role: 'Line Manager', approverName: 'Chidi Nwosu', status: 'Approved', actedAt: '2026-12-07T16:30' },
      { role: 'HR', approverName: 'Funke Akindele', status: 'Approved', actedAt: '2026-12-07T17:15' },
    ],
  },
];
