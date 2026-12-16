// Sample data matching Figma "Dashboard v2". Replace with live queries when the data layer lands.
import face1 from '@ui-assets/face-1.png';
import face2 from '@ui-assets/face-2.png';
import face3 from '@ui-assets/face-3.png';

export const revenue = {
  total: 12400,
  delta: '+18.4% vs Nov',
  unpaid: '2 unpaid · $6,400',
  months: [
    {label: 'Jan', value: 4100},
    {label: 'Feb', value: 5200},
    {label: 'Mar', value: 3900},
    {label: 'Apr', value: 6400},
    {label: 'May', value: 7100},
    {label: 'Jun', value: 5600},
    {label: 'Jul', value: 8200},
    {label: 'Aug', value: 6900},
    {label: 'Sep', value: 9300},
    {label: 'Oct', value: 9000},
    {label: 'Nov', value: 10500},
    {label: 'Dec', value: 12400},
  ],
};

export const leads = {
  open: 46,
  segments: [
    {label: 'Agencies', value: 18, color: 'var(--co-brand)'},
    {label: 'Funded startups', value: 14, color: 'rgb(241 107 50 / 0.5)'},
    {label: 'Small business', value: 9, color: 'rgb(255 255 255 / 0.35)'},
    {label: 'Other', value: 5, color: 'rgb(255 255 255 / 0.15)'},
  ],
};

export const clients = {
  count: 4,
  delta: '+2 vs Nov',
  list: [
    {name: 'Halcyon Foods', initials: 'HF', value: '$12,000'},
    {name: 'Brightwave', initials: 'BW', value: '$4,800'},
    {name: 'Vela Bikes', initials: 'VB', value: '$6,500'},
  ],
};

export const tasks = {
  pending: 14,
  rows: [
    {label: 'Drafts to approve', value: 6},
    {label: 'Follow-ups due', value: 5},
    {label: 'Deliverables to review', value: 3},
  ],
};

export const newLeads = {
  today: 9,
  perDay: [3, 5, 4, 6, 2, 7, 5, 4, 8, 6, 3, 9, 7, 5, 10, 6, 4, 8, 11, 7, 5, 9, 6, 8, 12, 7, 9, 13, 10, 9],
};

export const coldEmails = {
  today: 34,
  columns: [6, 7, 7, 7, 8, 4, 7, 5, 6, 8, 9, 7, 6, 8, 7, 9, 7, 6, 7, 6, 5, 6, 3, 12],
};

export const projects = [
  {client: 'Halcyon Foods', name: 'Brand refresh', status: {tone: 'success', label: 'On track'}, progress: 10, note: 'Kickoff today 14:00', due: 'Milestone 1 · 19 Dec'},
  {client: 'Brightwave', name: 'Website redesign', status: {tone: 'error', label: 'At risk'}, progress: 68, note: 'Invoice #1042 overdue', due: 'Launch · 22 Dec', danger: true},
  {client: 'Northwind Cafe', name: 'Menu & signage', status: {tone: 'info', label: 'Waiting on client'}, progress: 45, note: 'Feedback on v2 requested 2 days ago', due: 'Print files · 28 Dec'},
  {client: 'Vela Bikes', name: 'Launch campaign', status: {tone: 'success', label: 'On track'}, progress: 85, note: 'Final assets in review', due: 'Delivery · 18 Dec'},
];

const team = [
  {name: 'Maya', src: face1},
  {name: 'Leo', src: face2},
  {name: 'Ivy', src: face3},
];

export const attention = [
  {company: 'Nordlicht Studio', priority: 'high', title: 'Discovery call today at 10:30. Your brief is ready.', body: 'After the call, AI writes the MOM and starts the proposal from it.', due: 'Due: Today 10:30', people: team},
  {company: 'Kestrel Labs', priority: 'medium', title: 'Proposal viewed 3 times, no reply in 4 days.', body: 'A short nudge is drafted and waiting in Approvals.', due: 'Due: Today', people: team.slice(0, 2)},
  {company: 'Brightwave', priority: 'high', title: 'Invoice #1042 is 5 days overdue.', body: 'Reminder 1 is drafted. $2,400 via your payment link.', due: 'Due: 7 Dec 2026', people: team.slice(1)},
];
