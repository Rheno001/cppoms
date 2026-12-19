import type { Driver, Trip, Vehicle } from '../types';

export const mockVehicles: Vehicle[] = [
  {
    id: 'veh-1',
    plateNumber: 'ABJ-412-CPP',
    makeModel: 'Toyota Land Cruiser Prado',
    type: 'SUV',
    insuranceExpiry: '2027-03-15',
    status: 'Available',
  },
  {
    id: 'veh-2',
    plateNumber: 'ABJ-108-CPP',
    makeModel: 'Toyota Camry 2024',
    type: 'Sedan',
    insuranceExpiry: '2027-01-05',
    status: 'Booked',
  },
  {
    id: 'veh-3',
    plateNumber: 'ABJ-775-AUR',
    makeModel: 'Toyota Hiace Bus',
    type: 'Bus',
    insuranceExpiry: '2026-12-28',
    status: 'In Maintenance',
  },
  {
    id: 'veh-4',
    plateNumber: 'ABJ-229-CPP',
    makeModel: 'Toyota Hilux',
    type: 'Pickup',
    insuranceExpiry: '2027-06-20',
    status: 'Available',
  },
];

export const mockDrivers: Driver[] = [
  {
    id: 'drv-1',
    userId: 'usr-4',
    name: 'Musa Ibrahim',
    phone: '+234 805 619 2044',
    licenceNumber: 'ABJ-992817',
    licenceExpiry: '2027-08-10',
    defaultVehicleId: 'veh-1',
    status: 'Available',
  },
  {
    id: 'drv-2',
    name: 'Yakubu Danjuma',
    phone: '+234 803 554 1902',
    licenceNumber: 'ABJ-441209',
    licenceExpiry: '2027-01-02',
    defaultVehicleId: 'veh-2',
    status: 'On Trip',
  },
  {
    id: 'drv-3',
    name: 'Emeka Obi',
    phone: '+234 809 112 6780',
    licenceNumber: 'ABJ-663015',
    licenceExpiry: '2027-05-19',
    defaultVehicleId: 'veh-4',
    status: 'On Leave',
  },
];

export const mockTrips: Trip[] = [
  {
    id: 'trp-1',
    reference: 'TRP-2026-041',
    travellerName: 'Alhaji Bello Usman',
    travellerTitle: 'Group CEO',
    flightNumber: 'BA 083',
    purpose: 'Lagos-Abuja Executive Summit & Ministry Briefing',
    status: 'In Progress',
    legs: [
      {
        id: 'leg-1',
        tripId: 'trp-1',
        pickup: 'Maitama Residence, Abuja',
        dropoff: 'Nnamdi Azikiwe International Airport',
        dateTime: '2026-12-19T08:30',
        driverId: 'drv-1',
        vehicleId: 'veh-1',
        status: 'Completed',
      },
      {
        id: 'leg-2',
        tripId: 'trp-1',
        pickup: 'Nnamdi Azikiwe International Airport',
        dropoff: 'Transcorp Hilton, Maitama',
        dateTime: '2026-12-19T18:00',
        driverId: 'drv-1',
        vehicleId: 'veh-1',
        status: 'Acknowledged',
      },
    ],
    activityLog: [
      { id: 'act-1', timestamp: '2026-12-18T14:20', actor: 'Amina Bello', action: 'Created trip TRP-2026-041' },
      { id: 'act-2', timestamp: '2026-12-19T08:35', actor: 'Musa Ibrahim', action: 'Completed Leg 1 (Maitama → Airport)' },
      { id: 'act-3', timestamp: '2026-12-19T12:10', actor: 'Musa Ibrahim', action: 'Acknowledged Leg 2 (Airport → Transcorp Hilton)' },
    ],
  },
  {
    id: 'trp-2',
    reference: 'TRP-2026-042',
    travellerName: 'Ngozi Okafor',
    travellerTitle: 'Unit Manager, Aurum Tennis Foundation',
    purpose: 'National Stadium Tennis Court Inspection',
    status: 'Scheduled',
    legs: [
      {
        id: 'leg-3',
        tripId: 'trp-2',
        pickup: 'CPP Office, Wuse II',
        dropoff: 'Moshood Abiola National Stadium',
        dateTime: '2026-12-20T09:00',
        driverId: 'drv-2',
        vehicleId: 'veh-2',
        status: 'Pending',
      },
      {
        id: 'leg-4',
        tripId: 'trp-2',
        pickup: 'Moshood Abiola National Stadium',
        dropoff: 'CPP Office, Wuse II',
        dateTime: '2026-12-20T13:30',
        driverId: 'drv-2',
        vehicleId: 'veh-2',
        status: 'Pending',
      },
    ],
    activityLog: [
      { id: 'act-4', timestamp: '2026-12-19T09:15', actor: 'Tunde Adeyemi', action: 'Created trip TRP-2026-042' },
    ],
  },
];
