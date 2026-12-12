import { Ban, ChevronRight, Eye } from "lucide-react";
import { useState } from "react";
import { orderApi } from "../../../api/endpoints";
import { InvoiceButton } from "../../../components/sales/InvoiceView";
import { StatusBadge } from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import DataTable from "../../../components/ui/DataTable";
import Field, { Input, Textarea } from "../../../components/ui/Field";
import Modal from "../../../components/ui/Modal";
import PageHeader from "../../../components/ui/PageHeader";
import RowActions from "../../../components/ui/RowActions";
import { runAction, useApi } from "../../../hooks/useApi";
import { useConfirm } from "../../../hooks/useConfirm";
import { toText, useForm } from "../../../hooks/useForm";
import { dateTime, label, money } from "../../../utils/format";
import OrderSummary from "./OrderDetails";

const NEXT = { PLACED: "PROCESSING", PROCESSING: "SHIPPED", SHIPPED: "DELIVERED" };

export default function Orders() {
  const { data, loading, error, reload } = useApi(orderApi.list);
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);
  const confirm = useConfirm();

  const advance = (row) =>
    confirm.ask({
      title: `Mark order #${row.id} as ${label(NEXT[row.status])}`,
      message: NEXT[row.status] === "DELIVERED" && row.paymentMethod === "CASH_ON_DELIVERY"
        ? "The cash-on-delivery payment will be recorded as PAID."
        : `Move the order from ${label(row.status)} to ${label(NEXT[row.status])}?`,
      confirmLabel: label(NEXT[row.status]),
      variant: "primary",
      action: async () => (await runAction(() => orderApi.changeStatus(row.id, NEXT[row.status]), "Order updated")) && reload(),
    });

  const cancel = (row) =>
    confirm.ask({
      title: `Cancel order #${row.id}`,
      message: "Items go back into stock. A paid order is marked REFUNDED.",
      confirmLabel: "Cancel order",
      action: async () => (await runAction(() => orderApi.changeStatus(row.id, "CANCELLED"), "Order cancelled")) && reload(),
    });

  const askDelete = (row) =>
    confirm.ask({
      title: `Delete order #${row.id}`,
      message: "This permanently deletes the order with its items, payments, invoice, reviews and return/warranty claims. Only CANCELLED or DELIVERED orders can be deleted.",
      action: async () => (await runAction(() => orderApi.remove(row.id), "Order deleted")) && reload(),
    });

  const columns = [
    { key: "id", header: "Order", render: (r) => <div><p className="font-mono text-xs font-bold">#{r.id}</p><p className="text-xs text-muted">{dateTime(r.createdAt)}</p></div> },
    { key: "customerName", header: "Customer", search: (r) => `${r.customerName} ${r.customerEmail}`, render: (r) => <div><p className="font-semibold">{r.customerName}</p><p className="text-xs text-muted">{r.contactPhone}{r.placedBy ? " · by sales" : ""}</p></div> },
    { key: "items", header: "Items", render: (r) => r.items.reduce((s, i) => s + i.quantity, 0) },
    { key: "totalAmount", header: "Total", render: (r) => <span className="font-semibold">{money(r.totalAmount)}</span> },
    { key: "paymentStatus", header: "Payment", render: (r) => <div><StatusBadge status={r.paymentStatus} /><p className="mt-0.5 text-[11px] text-muted">{label(r.paymentMethod)}</p></div> },
    { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (r) => (
        <RowActions
          onEdit={["PLACED", "PROCESSING"].includes(r.status) ? () => setEditing(r) : undefined}
          onDelete={["CANCELLED", "DELIVERED"].includes(r.status) ? () => askDelete(r) : undefined}
        >
          <button type="button" title="View" onClick={() => setViewing(r)} className="rounded-lg p-2 text-muted hover:bg-surface hover:text-ink"><Eye className="h-4 w-4" /></button>
          {NEXT[r.status] && <Button size="sm" onClick={() => advance(r)}>{label(NEXT[r.status])}<ChevronRight className="h-3.5 w-3.5" /></Button>}
          {["PLACED", "PROCESSING"].includes(r.status) && (
            <button type="button" title="Cancel order" onClick={() => cancel(r)} className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger"><Ban className="h-4 w-4" /></button>
          )}
        </RowActions>
      ),
    },
  ];

  return (
    <>
      <PageHeader eyebrow="Sales" title="Customer Orders"
        subtitle="Orders placed by customers in the shop. Process them: Placed → Processing → Shipped → Delivered."
      />
      <DataTable columns={columns} rows={data} loading={loading} error={error} searchPlaceholder="Search customer or order" />
      {viewing && (
        <Modal open size="lg" title={`Order #${viewing.id}`} onClose={() => setViewing(null)} footer={<InvoiceButton order={viewing} />}>
          <OrderSummary order={viewing} />
        </Modal>
      )}
      {editing && <DeliveryForm order={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      <ConfirmDialog {...confirm.props} />
    </>
  );
}

export function DeliveryForm({ order, onClose, onSaved }) {
  const form = useForm({ deliveryAddress: order.deliveryAddress, contactPhone: order.contactPhone, note: order.note || "" });
  const e = form.errors;
  const onSubmit = form.submit(async (v) => {
    await orderApi.update(order.id, { ...v, note: toText(v.note) });
    onSaved();
    onClose();
  }, "Delivery details updated");

  return (
    <Modal open title={`Delivery details · order #${order.id}`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="delivery-form" loading={form.saving}>Save</Button></>}>
      <form id="delivery-form" onSubmit={onSubmit} className="space-y-4">
        <Field label="Delivery address" error={e.deliveryAddress} required><Textarea rows={2} {...form.bind("deliveryAddress")} error={e.deliveryAddress} /></Field>
        <Field label="Contact phone" error={e.contactPhone} required><Input {...form.bind("contactPhone")} error={e.contactPhone} /></Field>
        <Field label="Note" error={e.note}><Input {...form.bind("note")} error={e.note} /></Field>
      </form>
    </Modal>
  );
}
