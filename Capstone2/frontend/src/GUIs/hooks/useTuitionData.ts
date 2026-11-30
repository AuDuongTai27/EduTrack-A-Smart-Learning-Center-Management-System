import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import tuitionDAL from "../../DAL/tuitionDAL";
import type { PaymentDto, TuitionDto } from "../../BLL/models/TuitionDto";
import { collectedInMonth, currentCollectionLabel, withInvoiceBalances } from "../../BLL/services/tuitionMetricsService";

interface QueryState<T> {
  data: T[] | null;
  loading: boolean;
  error: string | null;
}

const initialQuery = <T>(): QueryState<T> => ({ data: null, loading: true, error: null });

/** Invoice and payment failures are independent; missing payments never mean zero paid. */
export function useTuitionData() {
  const [invoices, setInvoices] = useState<QueryState<TuitionDto>>(initialQuery);
  const [payments, setPayments] = useState<QueryState<PaymentDto>>(initialQuery);
  const [now, setNow] = useState(() => new Date());
  const mounted = useRef(false);
  const epochs = useRef({ invoices: 0, payments: 0 });
  const pending = useRef(new Map<string, Promise<unknown>>());
  const read = useCallback(<T,>(key: 'invoices' | 'payments', fetch: () => Promise<{ data: T[] }>, set: (state: QueryState<T>) => void, markLoading: () => void): Promise<QueryState<T>> => {
    const current = pending.current.get(key);
    if (current) return current as Promise<QueryState<T>>;
    const request = ++epochs.current[key];
    if (mounted.current) markLoading();
    const task = (async () => {
      let next: QueryState<T>;
      try {
        const result = await fetch();
        if (!Array.isArray(result.data)) throw new Error('Tuition API returned invalid data.');
        next = { data: result.data, error: null, loading: false };
      } catch (cause) { next = { data: null, error: cause instanceof Error ? cause.message : 'Failed to load tuition data.', loading: false }; }
      if (mounted.current && epochs.current[key] === request) set(next);
      if (epochs.current[key] === request) pending.current.delete(key);
      return next;
    })();
    pending.current.set(key, task); return task;
  }, []);
  const loadInvoices = useCallback(() => read('invoices', () => tuitionDAL.getAllTuitions(), setInvoices,
    () => setInvoices(previous => ({ ...previous, loading: true }))), [read]);
  const loadPayments = useCallback(() => read('payments', () => tuitionDAL.getAllPayments(), setPayments,
    () => setPayments(previous => ({ ...previous, loading: true }))), [read]);
  const refresh = useCallback(async () => {
    setNow(new Date());
    const [invoiceResult, paymentResult] = await Promise.all([loadInvoices(), loadPayments()]);
    return { invoices: invoiceResult, payments: paymentResult };
  }, [loadInvoices, loadPayments]);
  const retryFailed = useCallback((only?: string[]) => Promise.all([
    ...(invoices.error && (!only || only.includes('invoices')) ? [loadInvoices()] : []), ...(payments.error && (!only || only.includes('payments')) ? [loadPayments()] : []),
  ]), [invoices.error, payments.error, loadInvoices, loadPayments]);
  useEffect(() => {
    mounted.current = true; void refresh();
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => { mounted.current = false; epochs.current.invoices++; epochs.current.payments++; pending.current.clear(); window.clearInterval(timer); };
  }, [refresh]);

  const invoiceReady = !invoices.loading && invoices.data != null && !invoices.error;
  const paymentReady = !payments.loading && payments.data != null && !payments.error;
  const balanceReady = invoiceReady && paymentReady;
  const rows = useMemo(() => {
    if (!invoices.data) return [];
    return paymentReady ? withInvoiceBalances(invoices.data, payments.data!, now) : invoices.data;
  }, [invoices.data, payments.data, paymentReady, now]);
  const monthly = useMemo(() => {
    if (!paymentReady) return { amount: null, error: null };
    try { return { amount: collectedInMonth(payments.data!, now), error: null }; }
    catch (cause) { return { amount: null, error: cause instanceof Error ? cause.message : "Failed to calculate actual collections for this month." }; }
  }, [payments.data, paymentReady, now]);

  const upsertInvoice = useCallback((invoice: TuitionDto) => {
    setInvoices(previous => ({
      ...previous,
      data: [{ ...invoice, tuitionId: invoice.invoiceId, amount: invoice.amountDue },
        ...(previous.data ?? []).filter(item => item.invoiceId !== invoice.invoiceId)],
    }));
  }, []);

  return {
    invoices, payments, rows, now, invoiceReady, paymentReady, balanceReady, refresh, retryFailed, reloadPayments: loadPayments, upsertInvoice,
    loading: invoices.loading,
    error: [invoices.error && `Invoices: ${invoices.error}`, payments.error && `Payments: ${payments.error}`].filter(Boolean).join(" ") || null,
    monthlyCollected: monthly.amount,
    monthlyError: monthly.error,
    collectionLabel: currentCollectionLabel(now),
  };
}
