import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppState } from '../../lib/context/AppStateContext';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { BusinessUnit, InventoryItem } from '../../types';

export function ItemsListPage() {
  const { inventoryItems } = useAppState();
  const [unitFilter, setUnitFilter] = useState<'All' | BusinessUnit>('All');
  const navigate = useNavigate();

  const filtered =
    unitFilter === 'All'
      ? inventoryItems
      : inventoryItems.filter((i) => i.businessUnit === unitFilter);

  const getStockStatus = (item: InventoryItem) => {
    if (item.quantity <= 0) return 'Out of stock';
    if (item.quantity <= item.reorderLevel) return 'Low stock';
    return 'In Stock';
  };

  const columns: Column<InventoryItem>[] = [
    {
      key: 'name',
      header: 'Item',
      render: (item) => (
        <div>
          <p className="font-medium text-ink">{item.name}</p>
          <p className="text-xs text-muted">
            {item.sku} • {item.category}
          </p>
        </div>
      ),
    },
    {
      key: 'unit',
      header: 'Business Unit',
      render: (item) => <span className="text-xs font-medium text-ink">{item.businessUnit}</span>,
    },
    {
      key: 'level',
      header: 'Stock Level',
      render: (item) => (
        <div className="w-40 space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-ink">
              {item.quantity} {item.unit}
            </span>
            <span className="text-muted">Reorder: {item.reorderLevel}</span>
          </div>
          <ProgressBar value={item.quantity} max={item.maxLevel} reorderLevel={item.reorderLevel} />
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <StatusBadge status={getStockStatus(item)} />,
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">Consumables & Equipment Inventory</h2>
        <p className="text-xs text-muted">
          Track stock levels across CPP and Aurum Tennis Foundation
        </p>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(i) => i.id}
        searchPlaceholder="Search item name or SKU..."
        searchFilter={(i, q) =>
          i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q)
        }
        filterSlot={
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value as 'All' | BusinessUnit)}
            className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
          >
            <option value="All">All Business Units</option>
            <option value="CPP">CPP</option>
            <option value="Aurum Tennis Foundation">Aurum Tennis Foundation</option>
          </select>
        }
        onRowClick={(i) => navigate(`/inventory/items/${i.id}`)}
      />
    </div>
  );
}
