"use client";

import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, SquarePen, Trash2, X } from "lucide-react";

import { deleteRecord, listRecords, saveRecord } from "@/services/api";
import type {
  ProductRecord,
  PurchaseOrderRecord,
  ShipmentRecord,
  SupplierRecord,
  WarehouseRecord,
} from "@/types/enterprise";

type DataRow = Record<string, unknown> & { id: string };
type FieldType = "text" | "number" | "email" | "date" | "select";
type SelectOption = { value: string; label: string };
type FieldDefinition = {
  key: string;
  label: string;
  type?: FieldType;
  optionsKey?: string;
  createOnly?: boolean;
};
type ResourceDefinition = {
  key: string;
  label: string;
  endpoint: string;
  fields: FieldDefinition[];
  columns: Array<{ key: string; label: string }>;
};

const oracleResources: ResourceDefinition[] = [
  {
    key: "suppliers",
    label: "Suppliers",
    endpoint: "/oracle/suppliers",
    fields: [
      { key: "id", label: "Supplier ID", createOnly: true },
      { key: "name", label: "Supplier name" },
      { key: "country", label: "Country" },
      { key: "contact_email", label: "Contact email", type: "email" },
      { key: "performance_rating", label: "Performance rating", type: "number" },
    ],
    columns: [
      { key: "id", label: "Supplier ID" },
      { key: "name", label: "Supplier" },
      { key: "country", label: "Country" },
      { key: "contact_email", label: "Contact" },
      { key: "performance_rating", label: "Rating" },
    ],
  },
  {
    key: "products",
    label: "Products",
    endpoint: "/oracle/products",
    fields: [
      { key: "product_code", label: "Product code" },
      { key: "name", label: "Product name" },
      { key: "category", label: "Category" },
      { key: "unit", label: "Unit" },
    ],
    columns: [
      { key: "product_code", label: "Product code" },
      { key: "name", label: "Product" },
      { key: "category", label: "Category" },
      { key: "unit", label: "Unit" },
    ],
  },
  {
    key: "purchase-orders",
    label: "Purchase orders",
    endpoint: "/oracle/purchase-orders",
    fields: [
      { key: "po_number", label: "PO number" },
      { key: "supplier_id", label: "Supplier", type: "select", optionsKey: "suppliers" },
      { key: "product_id", label: "Product", type: "select", optionsKey: "products" },
      { key: "quantity", label: "Ordered quantity", type: "number" },
      { key: "received_quantity", label: "Received quantity", type: "number" },
      { key: "order_date", label: "Order date", type: "date" },
      { key: "expected_delivery", label: "Expected delivery", type: "date" },
      { key: "status", label: "Status" },
    ],
    columns: [
      { key: "po_number", label: "PO number" },
      { key: "supplier_name", label: "Supplier" },
      { key: "product_code", label: "Product" },
      { key: "quantity", label: "Ordered" },
      { key: "received_quantity", label: "Received" },
      { key: "expected_delivery", label: "Expected" },
      { key: "status", label: "Status" },
    ],
  },
];

const asapResources: ResourceDefinition[] = [
  {
    key: "warehouses",
    label: "Warehouses",
    endpoint: "/asap/warehouses",
    fields: [
      { key: "id", label: "Warehouse ID", createOnly: true },
      { key: "name", label: "Warehouse name" },
      { key: "city", label: "City" },
      { key: "country", label: "Country" },
    ],
    columns: [
      { key: "id", label: "Warehouse ID" },
      { key: "name", label: "Warehouse" },
      { key: "city", label: "City" },
      { key: "country", label: "Country" },
    ],
  },
  {
    key: "inventory",
    label: "Inventory",
    endpoint: "/asap/inventory",
    fields: [
      { key: "product_id", label: "Product", type: "select", optionsKey: "products" },
      { key: "warehouse_id", label: "Warehouse", type: "select", optionsKey: "warehouses" },
      { key: "quantity_on_hand", label: "On hand", type: "number" },
      { key: "reserved_quantity", label: "Reserved", type: "number" },
      { key: "minimum_stock", label: "Minimum stock", type: "number" },
    ],
    columns: [
      { key: "product_code", label: "Product code" },
      { key: "product_name", label: "Product" },
      { key: "warehouse_name", label: "Warehouse" },
      { key: "quantity_on_hand", label: "On hand" },
      { key: "reserved_quantity", label: "Reserved" },
      { key: "available_quantity", label: "Available" },
      { key: "minimum_stock", label: "Minimum" },
    ],
  },
  {
    key: "shipments",
    label: "Shipments",
    endpoint: "/asap/shipments",
    fields: [
      { key: "shipment_number", label: "Shipment number" },
      { key: "purchase_order_id", label: "Purchase order", type: "select", optionsKey: "purchaseOrders" },
      { key: "carrier", label: "Carrier" },
      { key: "status", label: "Status" },
      { key: "estimated_arrival", label: "Estimated arrival", type: "date" },
    ],
    columns: [
      { key: "shipment_number", label: "Shipment" },
      { key: "po_number", label: "Purchase order" },
      { key: "supplier_name", label: "Supplier" },
      { key: "carrier", label: "Carrier" },
      { key: "status", label: "Status" },
      { key: "estimated_arrival", label: "Estimated arrival" },
    ],
  },
];

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function formatInputValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).slice(0, 10);
}

export function RecordsPage({ system }: { system: "oracle" | "asap" }) {
  const resources = system === "oracle" ? oracleResources : asapResources;
  const [activeKey, setActiveKey] = useState(resources[0].key);
  const [rows, setRows] = useState<DataRow[]>([]);
  const [options, setOptions] = useState<Record<string, SelectOption[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<DataRow | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  const resource = resources.find((item) => item.key === activeKey) ?? resources[0];
  const loadRows = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const loaded = await listRecords<DataRow>(resource.endpoint);
      setRows(loaded);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load records.");
    } finally {
      setLoading(false);
    }
  }, [resource.endpoint]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  useEffect(() => {
    let active = true;
    const loadOptions = async () => {
      try {
        const [suppliers, products, warehouses, purchaseOrders] = await Promise.all([
          listRecords<SupplierRecord>("/oracle/suppliers"),
          listRecords<ProductRecord>("/oracle/products"),
          listRecords<WarehouseRecord>("/asap/warehouses"),
          listRecords<PurchaseOrderRecord>("/oracle/purchase-orders"),
        ]);
        if (!active) return;
        setOptions({
          suppliers: suppliers.map((item) => ({ value: item.id, label: `${item.name} (${item.id})` })),
          products: products.map((item) => ({ value: item.id, label: `${item.product_code} — ${item.name}` })),
          warehouses: warehouses.map((item) => ({ value: item.id, label: `${item.name} — ${item.city}` })),
          purchaseOrders: purchaseOrders.map((item) => ({ value: item.id, label: `${item.po_number} — ${item.supplier_name}` })),
        });
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load record references.");
        }
      }
    };
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  const startCreate = () => {
    setEditing(null);
    setFormValues(Object.fromEntries(resource.fields.map((field) => [field.key, ""])));
    setIsCreating(true);
    setError("");
  };

  const startEdit = (row: DataRow) => {
    setEditing(row);
    setFormValues(Object.fromEntries(
      resource.fields.map((field) => [field.key, formatInputValue(row[field.key])]),
    ));
    setIsCreating(false);
    setError("");
  };

  const closeForm = () => {
    setEditing(null);
    setIsCreating(false);
    setFormValues({});
  };

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const body: Record<string, string | number> = {};
    for (const field of resource.fields) {
      if (field.createOnly && !isCreating) continue;
      const value = formValues[field.key]?.trim() ?? "";
      body[field.key] = field.type === "number" ? Number(value) : value;
    }
    try {
      await saveRecord<DataRow>(resource.endpoint, editing?.id ?? null, body);
      closeForm();
      await loadRows();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this record.");
    } finally {
      setSaving(false);
    }
  };

  const removeRow = async (row: DataRow) => {
    if (!window.confirm("Delete this record? Related records may prevent deletion.")) return;
    setError("");
    try {
      await deleteRecord(resource.endpoint, row.id);
      await loadRows();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete this record.");
    }
  };

  const formFields = useMemo(
    () => resource.fields.filter((field) => isCreating || !field.createOnly),
    [isCreating, resource.fields],
  );

  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-7 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#65717d]">
            {system === "oracle" ? "Oracle ERP dataset" : "ASAP operations dataset"}
          </p>
          <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#202124]">
            {system === "oracle" ? "Oracle ERP" : "ASAP Inventory"}
          </h2>
          <p className="mt-1 text-[13px] text-[#68737e]">
            Manage the connected PostgreSQL demo records. Changes are visible to Jonah&apos;s agents.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadRows()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[#d9dfe5] bg-white px-3 text-[12px] font-medium text-[#53606c] hover:bg-[#f8fafb] disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[#345b7e] px-3 text-[12px] font-medium text-white hover:bg-[#294b69]"
          >
            <Plus size={15} />
            Add record
          </button>
        </div>
      </div>

      <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-[#e5e7eb]" aria-label="Record types">
        {resources.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              closeForm();
              setActiveKey(item.key);
            }}
            aria-current={activeKey === item.key ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-2.5 text-[12px] font-medium transition ${
              activeKey === item.key
                ? "border-[#345b7e] text-[#2e5273]"
                : "border-transparent text-[#737d87] hover:text-[#344555]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {error && (
        <div role="alert" className="mt-4 rounded-md border border-[#f0d7d7] bg-[#fff7f7] px-3 py-2.5 text-[12px] text-[#8f3d3d]">
          {error}
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-md border border-[#e1e5e9] bg-white">
        <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
          <thead className="bg-[#f5f7f8] text-[10px] uppercase tracking-[0.06em] text-[#66717d]">
            <tr>
              {resource.columns.map((column) => <th key={column.key} className="px-3 py-3 font-semibold">{column.label}</th>)}
              <th className="w-[92px] px-3 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={resource.columns.length + 1} className="px-4 py-10 text-center text-[#7b8490]">Loading records…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={resource.columns.length + 1} className="px-4 py-10 text-center text-[#7b8490]">No records found.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="border-t border-[#edf0f2] hover:bg-[#fafbfc]">
                {resource.columns.map((column) => (
                  <td key={column.key} className="max-w-[260px] truncate px-3 py-3 text-[#46515c]" title={displayValue(row[column.key])}>
                    {displayValue(row[column.key])}
                  </td>
                ))}
                <td className="px-3 py-2">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(row)}
                      aria-label={`Edit ${displayValue(row[resource.columns[0].key])}`}
                      className="grid size-8 place-items-center rounded text-[#66717d] hover:bg-[#edf1f4] hover:text-[#345b7e]"
                    >
                      <SquarePen size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeRow(row)}
                      aria-label={`Delete ${displayValue(row[resource.columns[0].key])}`}
                      className="grid size-8 place-items-center rounded text-[#66717d] hover:bg-[#fbebeb] hover:text-[#a34444]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-[#8a939d]">{rows.length} records · Demo data only</p>

      {(editing || isCreating) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202124]/30 p-4" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="record-form-title"
            className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-lg border border-[#e1e5e9] bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="record-form-title" className="text-[16px] font-semibold text-[#202124]">
                  {isCreating ? `Add ${resource.label.toLowerCase()} record` : `Edit ${resource.label.toLowerCase()} record`}
                </h3>
                <p className="mt-1 text-[12px] text-[#727d88]">Changes are saved to the local PostgreSQL database.</p>
              </div>
              <button type="button" onClick={closeForm} aria-label="Close form" className="grid size-8 place-items-center rounded text-[#737d87] hover:bg-[#f1f3f5]">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={(event) => void submitForm(event)} className="mt-5 space-y-3">
              {formFields.map((field) => (
                <label key={field.key} className="block">
                  <span className="mb-1 block text-[11px] font-medium text-[#4c5864]">{field.label}</span>
                  {field.type === "select" ? (
                    <select
                      required
                      value={formValues[field.key] ?? ""}
                      onChange={(event) => setFormValues((current) => ({ ...current, [field.key]: event.target.value }))}
                      className="h-9 w-full rounded-md border border-[#d9dfe5] bg-white px-2.5 text-[12px] text-[#29343a] outline-none focus:border-[#8aa2ba] focus:ring-2 focus:ring-[#dce6ef]"
                    >
                      <option value="">Select {field.label.toLowerCase()}</option>
                      {(options[field.optionsKey ?? ""] ?? []).map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.type ?? "text"}
                      required
                      step={field.type === "number" && field.key === "performance_rating" ? "0.01" : undefined}
                      min={field.type === "number" ? "0" : undefined}
                      value={formValues[field.key] ?? ""}
                      onChange={(event) => setFormValues((current) => ({ ...current, [field.key]: event.target.value }))}
                      className="h-9 w-full rounded-md border border-[#d9dfe5] bg-white px-2.5 text-[12px] text-[#29343a] outline-none focus:border-[#8aa2ba] focus:ring-2 focus:ring-[#dce6ef]"
                    />
                  )}
                </label>
              ))}
              <div className="flex justify-end gap-2 border-t border-[#edf0f2] pt-4">
                <button type="button" onClick={closeForm} className="h-9 rounded-md border border-[#d9dfe5] px-3 text-[12px] text-[#59636e] hover:bg-[#f8fafb]">Cancel</button>
                <button type="submit" disabled={saving} className="h-9 rounded-md bg-[#345b7e] px-3 text-[12px] font-medium text-white hover:bg-[#294b69] disabled:opacity-50">
                  {saving ? "Saving…" : "Save record"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
