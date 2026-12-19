import React, { createContext, useContext, useState } from 'react';
import type {
  Driver,
  ElectricityMeter,
  InventoryItem,
  LeaveBalance,
  LeaveRequest,
  NotificationItem,
  OfficeRequest,
  Role,
  StockMovement,
  SystemSettings,
  Trip,
  User,
  Vehicle,
} from '../../types';
import { mockSettings, mockUsers } from '../../data/users';
import { mockDrivers, mockTrips, mockVehicles } from '../../data/transport';
import { mockInventoryItems, mockMeters, mockStockMovements } from '../../data/inventory';
import { mockLeaveBalances, mockLeaveRequests } from '../../data/leave';
import { mockRequests } from '../../data/requests';
import { mockNotifications } from '../../data/notifications';

interface AppStateContextValue {
  currentRole: Role;
  setCurrentRole: (role: Role) => void;
  currentUser: User;
  isAuthenticated: boolean;
  loginAsRole: (role: Role) => void;
  logout: () => void;

  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  settings: SystemSettings;
  setSettings: React.Dispatch<React.SetStateAction<SystemSettings>>;

  trips: Trip[];
  setTrips: React.Dispatch<React.SetStateAction<Trip[]>>;
  drivers: Driver[];
  setDrivers: React.Dispatch<React.SetStateAction<Driver[]>>;
  vehicles: Vehicle[];
  setVehicles: React.Dispatch<React.SetStateAction<Vehicle[]>>;

  inventoryItems: InventoryItem[];
  setInventoryItems: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  stockMovements: StockMovement[];
  setStockMovements: React.Dispatch<React.SetStateAction<StockMovement[]>>;
  meters: ElectricityMeter[];
  setMeters: React.Dispatch<React.SetStateAction<ElectricityMeter[]>>;

  leaveBalances: LeaveBalance[];
  setLeaveBalances: React.Dispatch<React.SetStateAction<LeaveBalance[]>>;
  leaveRequests: LeaveRequest[];
  setLeaveRequests: React.Dispatch<React.SetStateAction<LeaveRequest[]>>;
  requests: OfficeRequest[];
  setRequests: React.Dispatch<React.SetStateAction<OfficeRequest[]>>;

  notifications: NotificationItem[];
  setNotifications: React.Dispatch<React.SetStateAction<NotificationItem[]>>;
}

const AppStateContext = createContext<AppStateContextValue | undefined>(undefined);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [currentRole, setCurrentRole] = useState<Role>('Admin/Facilities');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);

  const [users, setUsers] = useState<User[]>(mockUsers);
  const [settings, setSettings] = useState<SystemSettings>(mockSettings);

  const [trips, setTrips] = useState<Trip[]>(mockTrips);
  const [drivers, setDrivers] = useState<Driver[]>(mockDrivers);
  const [vehicles, setVehicles] = useState<Vehicle[]>(mockVehicles);

  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>(mockInventoryItems);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(mockStockMovements);
  const [meters, setMeters] = useState<ElectricityMeter[]>(mockMeters);

  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>(mockLeaveBalances);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(mockLeaveRequests);
  const [requests, setRequests] = useState<OfficeRequest[]>(mockRequests);
  const [notifications, setNotifications] = useState<NotificationItem[]>(mockNotifications);

  const currentUser = users.find((u) => u.role === currentRole) ?? users[0];

  const loginAsRole = (role: Role) => {
    setCurrentRole(role);
    setIsAuthenticated(true);
  };

  const logout = () => {
    setIsAuthenticated(false);
  };

  return (
    <AppStateContext.Provider
      value={{
        currentRole,
        setCurrentRole,
        currentUser,
        isAuthenticated,
        loginAsRole,
        logout,
        users,
        setUsers,
        settings,
        setSettings,
        trips,
        setTrips,
        drivers,
        setDrivers,
        vehicles,
        setVehicles,
        inventoryItems,
        setInventoryItems,
        stockMovements,
        setStockMovements,
        meters,
        setMeters,
        leaveBalances,
        setLeaveBalances,
        leaveRequests,
        setLeaveRequests,
        requests,
        setRequests,
        notifications,
        setNotifications,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
