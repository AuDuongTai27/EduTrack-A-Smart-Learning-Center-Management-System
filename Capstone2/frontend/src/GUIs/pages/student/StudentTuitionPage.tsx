import React, { useState, useEffect, useRef } from 'react';
import { DataState } from '../../components/Common/DataState';
import { LearnerPageLoader } from '../../components/student/common/LearnerPageLoader';
import { TuitionPageHeader } from '../../components/student/tuition/TuitionPageHeader';
import { TuitionBillCard } from '../../components/student/tuition/TuitionBillCard';
import { TuitionHistorySection } from '../../components/student/tuition/TuitionHistorySection';
import { learningDAL, DEFAULT_STUDENT_ID } from '../../../DAL/learningDAL';
import type {
  TuitionBill,
  TuitionHistoryItem,
} from '../../components/student/tuition/tuitionData';

export function StudentTuitionPage() {
  const [bill, setBill] = useState<TuitionBill | null>(null);
  const [history, setHistory] = useState<TuitionHistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pending = useRef<Promise<void> | null>(null);
  const loadTuition = () => {
    if (pending.current) return pending.current;
    const task = fetchTuition().finally(() => { pending.current = null; });
    pending.current = task; return task;
  };
  const fetchTuition = async () => {
    setLoading(true);
    try {
      const vm = await learningDAL.getStudentTuition(DEFAULT_STUDENT_ID);
      if (vm) {
        setErrorMsg(null);
        setBill(vm.bill);
        setHistory(vm.history);
      }
    } catch (err) {
      console.warn('Lỗi khi tải thông tin học phí học sinh:', err);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load tuition information from the system.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTuition();
  }, []);

  if (loading && !bill && !errorMsg) {
    return (
      <LearnerPageLoader
        title="Loading tuition information..."
        message="The system is checking current term invoices and your payment history."
        containerClassName="tuition-container"
      />
    );
  }

  return (
    <main className="main-content">
      <div className="content-container tuition-container">
        {/* 1. Breadcrumbs & Page Header */}
        <TuitionPageHeader />

        {errorMsg && <DataState context="tuition" size="page" error message={errorMsg} onRetry={loadTuition} retrying={loading} />}

        {!errorMsg && bill && (
          <>
            {/* 2. Bill Card (2-Column Grid) */}
            <TuitionBillCard bill={bill} />

            {/* 3. Payment History Section */}
            <div className="mt-4">
              <TuitionHistorySection history={history} />
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export default StudentTuitionPage;
