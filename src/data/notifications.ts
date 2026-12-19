import type { NotificationItem } from '../types';

export const mockNotifications: NotificationItem[] = [
  {
    id: 'not-1',
    title: 'Out of Stock Alert: HP 89A LaserJet Toner',
    message: 'CPP IT Consumables stock has reached 0 Cartridges. Reorder level is 3.',
    channel: 'Email',
    createdAt: '2026-12-19T09:30',
    read: false,
    link: '/inventory/items/inv-2',
  },
  {
    id: 'not-2',
    title: 'Electricity Meter Low: Aurum Tennis Courts',
    message: '95.0 kWh remaining (~3 days left). Please schedule a top-up.',
    channel: 'WhatsApp',
    createdAt: '2026-12-19T08:15',
    read: false,
    link: '/inventory/meters',
  },
  {
    id: 'not-3',
    title: 'Overdue Request: REQ-2026-112',
    message: 'Purchase request for HP 89A Toners is past its due date (17 Dec 2026).',
    channel: 'Email',
    createdAt: '2026-12-18T17:00',
    read: false,
    link: '/requests/req-1',
  },
  {
    id: 'not-4',
    title: 'Trip TRP-2026-041 Leg 2 Acknowledged',
    message: 'Driver Musa Ibrahim acknowledged the 18:00 Airport → Transcorp Hilton leg.',
    channel: 'WhatsApp',
    createdAt: '2026-12-19T12:10',
    read: true,
    link: '/transport/trips/trp-1',
  },
];
