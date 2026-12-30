export type SupplierRecord = {
  id: string;
  name: string;
  country: string;
  contact_email: string;
  performance_rating: number | string;
};

export type ProductRecord = {
  id: string;
  product_code: string;
  name: string;
  category: string;
  unit: string;
};

export type PurchaseOrderRecord = {
  id: string;
  po_number: string;
  supplier_id: string;
  supplier_name: string;
  product_id: string;
  product_code: string;
  product_name: string;
  quantity: number;
  received_quantity: number;
  order_date: string;
  expected_delivery: string;
  status: string;
};

export type WarehouseRecord = {
  id: string;
  name: string;
  city: string;
  country: string;
};

export type InventoryRecord = {
  id: string;
  product_id: string;
  product_code: string;
  product_name: string;
  warehouse_id: string;
  warehouse_name: string;
  city: string;
  quantity_on_hand: number;
  reserved_quantity: number;
  minimum_stock: number;
  available_quantity: number;
};

export type ShipmentRecord = {
  id: string;
  shipment_number: string;
  purchase_order_id: string;
  po_number: string;
  supplier_name: string;
  carrier: string;
  status: string;
  estimated_arrival: string;
};

export type ConversationSummary = {
  session_id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

export type AgentDefinition = {
  name: string;
  title: string;
  responsibility: string;
};

export type AgentEvent = {
  agent_name: string;
  status: "completed" | "failed" | "running";
  data_source: string;
  tool_calls: Array<{
    tool: string;
    data_source?: string;
    records?: number;
  }>;
  duration_ms: number;
  error_message: string | null;
};

export type AgentRun = {
  id: string;
  session_id: string;
  user_query: string;
  detected_intent: string;
  selected_agents: string[];
  status: "completed" | "failed" | "running";
  current_agent: string | null;
  started_at: string;
  finished_at: string | null;
  duration_ms: number;
  events: AgentEvent[];
};
