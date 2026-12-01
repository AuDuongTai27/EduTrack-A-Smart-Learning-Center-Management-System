import { DataState, dataError } from '../../../components/Common/DataState';
import React, { useState, useEffect, useMemo } from "react";
import PageHeader from "../../../components/Common/PageHeader";
import {
  ClassListPagination,
  ClassListTable,
  ClassListToolbar,
} from "../../../components/teacher/TeachingAssistant/classes";
import teachingDAL, { DEFAULT_TA_ID } from "../../../../DAL/teachingDAL";
import type { TeachingClassItemDto } from "../../../../BLL/models/teaching/TeachingClassItemDto";

export default function TeachingAssistantClassesPage() {
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);

  const [classes, setClasses] = useState<TeachingClassItemDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Search, Filter, Sort & Pagination states
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const rowsPerPage = 10; // Cố định mặc định 10 lớp mỗi trang

  useEffect(() => {
    let isMounted = true;
    async function loadClasses() {
      try {
        setLoading(true);
      setLoadError(null);
        const res = await teachingDAL.getMyClasses(DEFAULT_TA_ID);
        if (isMounted && res.data) {
          setClasses(res.data);
        }
      } catch (err) {
        if (isMounted) setLoadError(dataError(err));
        console.warn("Lỗi tải danh sách lớp trợ giảng:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadClasses();

    return () => {
      isMounted = false;
    };
  }, [retryVersion]);

  const filteredAndSortedClasses = useMemo(() => {
    let result = [...classes];

    // Lọc theo trạng thái
    if (statusFilter !== "all") {
      result = result.filter((c) => {
        const normalized = (c.status || "").trim().toLowerCase();
        if (statusFilter === "active") {
          return normalized === "active" || c.status === "Đang học" || normalized === "open";
        }
        if (statusFilter === "upcoming") {
          return normalized === "upcoming" || c.status === "Sắp khai giảng";
        }
        if (statusFilter === "inactive") {
          return normalized === "inactive" || normalized === "suspended";
        }
        if (statusFilter === "completed") {
          return normalized === "completed" || c.status === "Đã hoàn thành";
        }
        return normalized === statusFilter;
      });
    }

    // Tìm kiếm theo từ khóa
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (c) =>
          c.className.toLowerCase().includes(term) ||
          (c.subjectName && c.subjectName.toLowerCase().includes(term)) ||
          (c.room && c.room.toLowerCase().includes(term)) ||
          String(c.classId).includes(term)
      );
    }

    // Sắp xếp tự nhiên theo tên lớp (ví dụ: Class 8 < Class 9, Lớp 10 < Lớp 11)
    result.sort((a, b) =>
      a.className.localeCompare(b.className, "vi", {
        numeric: true,
        sensitivity: "base",
      })
    );

    return result;
  }, [classes, statusFilter, searchTerm]);

  const paginatedClasses = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredAndSortedClasses.slice(start, start + rowsPerPage);
  }, [filteredAndSortedClasses, currentPage, rowsPerPage]);

  if (loadError) return <><PageHeader title="My Classes" breadcrumbItems={[{ label: 'Dashboard', path: '/teaching-assistant/dashboard' }, { label: 'My Classes' }]} /><DataState context="classes" size="page" error message={loadError} onRetry={() => { setLoadError(null); setRetryVersion(v => v + 1); }}  title={loadError === 'Unable to load this information. Please try again.' ? "Couldn't load your classes" : undefined} /></>;

  return (
    <>
      {/* Breadcrumb & Page Title */}
      <PageHeader
        title="My Classes"
        breadcrumbItems={[
          { label: "Dashboard", path: "/teaching-assistant/dashboard" },
          { label: "My Classes" },
        ]}
      />

      {loading && (
        <div className="alert alert-info py-2 px-3 mb-3 d-flex align-items-center gap-2">
          <div className="spinner-border spinner-border-sm" role="status" />
          <span>Loading teaching assistant class list...</span>
        </div>
      )}

      {/* Class list section */}
      <div className="card class-list-card border-0 mb-4 shadow-sm">
        {/* Toolbar */}
        <ClassListToolbar
          searchTerm={searchTerm}
          onSearchChange={(val) => {
            setSearchTerm(val);
            setCurrentPage(1);
          }}
          statusFilter={statusFilter}
          onStatusFilterChange={(val) => {
            setStatusFilter(val);
            setCurrentPage(1);
          }}
        />

        {/* Table */}
        <ClassListTable classes={paginatedClasses} />

        {/* Footer Pagination */}
        <ClassListPagination
          totalItems={filteredAndSortedClasses.length}
          currentPage={currentPage}
          rowsPerPage={rowsPerPage}
          onPageChange={(page) => setCurrentPage(page)}
        />
      </div>
    </>
  );
}
