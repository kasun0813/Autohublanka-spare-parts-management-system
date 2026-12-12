import { Building2, Check, FileImage, X } from "lucide-react";
import { useState } from "react";
import { paymentApi } from "../../../api/endpoints";
import { StatusBadge } from "../../../components/ui/Badge";
import BankSlipViewer from "../../../components/ui/BankSlipViewer";
import Button from "../../../components/ui/Button";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import DataTable from "../../../components/ui/DataTable";
import Field, { Input } from "../../../components/ui/Field";
import Modal from "../../../components/ui/Modal";
import PageHeader from "../../../components/ui/PageHeader";
import Panel from "../../../components/ui/Panel";
import RowActions from "../../../components/ui/RowActions";
import { useAuth } from "../../../context/AuthContext";
import { runAction, useApi } from "../../../hooks/useApi";
import { useConfirm } from "../../../hooks/useConfirm";
import { dateTime, label, money } from "../../../utils/format";

export default function Payments() {
  const { data, loading, error, reload } = useApi(paymentApi.list);
  const [rejecting, setRejecting] = useState(null);
  const [viewing, setViewing] = useState(null);
  const confirm = useConfirm();
  const { hasRole } = useAuth();
  const isSales = hasRole("SALES_STAFF");
  const transfers = data.filter((p) => p.method === "BANK_TRANSFER" && p.status === "PENDING");

  const askConfirm = (row) =>
    confirm.ask({
      title: "Confirm bank transfer",
      message: `Did ${money(row.amount)} for order #${row.orderId} arrive in the bank account${row.bankReference ? ` (ref ${row.bankReference})` : ""}? The order is marked PAID and the invoice is generated.`,
      confirmLabel: "Yes, money received",
      variant: "success",
      action: async () => (await runAction(() => paymentApi.confirmTransfer(row.id), "Transfer confirmed - invoice generated")) && reload(),
    });

  const askDelete = (row) =>
    confirm.ask({
      title: "Delete payment",
      message: `Delete payment #${row.id} of ${money(row.amount)} for order #${row.orderId}? PAID payments are kept as financial records.`,
      action: async () => (await runAction(() => paymentApi.remove(row.id), "Payment deleted")) && reload(),
    });

  const columns = [
    { key: "id", header: "#", render: (r) => <span className="font-mono text-xs">PAY-{r.id}</span> },
    { key: "orderId", header: "Order", render: (r) => <div><p className="font-mono text-xs font-bold">#{r.orderId}</p><p className="text-xs text-muted">{r.customerName}</p></div> },
    { key: "amount", header: "Amount", render: (r) => <span className="font-semibold">{money(r.amount)}</span> },
    { key: "method", header: "Method", render: (r) => label(r.method) },
    { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "transactionId", header: "Transaction",
      render: (r) => (
        <div className="text-xs">
          <p className="font-mono">{r.transactionId || (r.bankReference ? `Ref ${r.bankReference}` : "—")}</p>
          <p className="text-muted">{r.note}</p>
          {r.slipUrl && <button type="button" onClick={() => setViewing(r)} className="font-semibold text-accent hover:underline">View bank slip</button>}
        </div>
      ),
    },
    { key: "paidAt", header: "Paid at", render: (r) => <span className="text-xs text-muted">{dateTime(r.paidAt)}</span> },
    { key: "actions", header: "", className: "text-right", render: (r) => r.status !== "PAID" && <RowActions onDelete={() => askDelete(r)} /> },
  ];

  return (
    <>
      <PageHeader eyebrow="Sales" title="Payments"
        subtitle="Payments are made by customers and recorded automatically: card at checkout, cash on delivery when the order is delivered. Check and confirm bank transfers here." />
      {transfers.length > 0 && (
        <Panel title="Bank transfers" subtitle="Open the bank slip, check it against the bank account, then confirm (invoice is generated) or tell the customer it was not found" className="mb-6">
          <div className="divide-y divide-line" data-testid="bank-transfers">
            {transfers.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-4 py-3">
                <Building2 className="h-5 w-5 shrink-0 text-accent" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold">Order #{p.orderId} · {p.customerName} · {money(p.amount)}</p>
                  <p className="text-xs text-muted">
                    {p.slipUrl
                      ? <>Bank slip uploaded {dateTime(p.transferSubmittedAt)}{p.bankReference && <> · ref <strong className="font-mono text-ink">{p.bankReference}</strong></>}</>
                      : "Waiting for the customer to transfer and upload the bank slip"}
                  </p>
                </div>
                {p.slipUrl && <Button size="sm" variant="secondary" icon={FileImage} onClick={() => setViewing(p)}>View slip</Button>}
                {isSales && p.slipUrl && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" icon={X} onClick={() => setRejecting(p)}>Not found</Button>
                    <Button size="sm" variant="success" icon={Check} onClick={() => askConfirm(p)}>Confirm</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}
      <DataTable columns={columns} rows={data} loading={loading} error={error} />
      {viewing && (
        <BankSlipViewer payment={viewing} onClose={() => setViewing(null)}
          footer={isSales && viewing.status === "PENDING" ? (
            <>
              <Button variant="secondary" icon={X} onClick={() => { setRejecting(viewing); setViewing(null); }}>Not found</Button>
              <Button variant="success" icon={Check} onClick={() => { askConfirm(viewing); setViewing(null); }}>Confirm payment</Button>
            </>
          ) : null} />
      )}
      {rejecting && <RejectTransfer payment={rejecting} onClose={() => setRejecting(null)} onSaved={reload} />}
      <ConfirmDialog {...confirm.props} />
    </>
  );
}

function RejectTransfer({ payment, onClose, onSaved }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!reason.trim()) return setError("Please tell the customer why");
    setSaving(true);
    const ok = await runAction(() => paymentApi.rejectTransfer(payment.id, reason.trim()), "Customer asked to check the transfer");
    setSaving(false);
    if (ok) {
      onSaved();
      onClose();
    }
  };

  return (
    <Modal open title="Transfer not found" subtitle={`Order #${payment.orderId} · ${payment.customerName}`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" onClick={save} loading={saving}>Notify customer</Button></>}>
      <Field label="Reason (sent to the customer)" error={error} required>
        <Input value={reason} error={error} maxLength={250} onChange={(ev) => { setReason(ev.target.value); setError(""); }}
          placeholder="e.g. The slip is not readable / no such transfer reached our account" />
      </Field>
    </Modal>
  );
}
