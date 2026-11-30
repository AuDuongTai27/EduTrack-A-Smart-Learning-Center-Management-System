import { DataState } from '../Common/DataState';
import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useParent } from '../../../contexts/ParentContext';
import UserAvatar from '../Common/UserAvatar';

interface ChildSwitcherProps {
  className?: string;
  collapsed?: boolean;
  onChildSelected?: () => void;
}

/**
 * ChildSwitcher: Selector chọn học sinh tích hợp trực tiếp trong Sidebar của Cổng phụ huynh.
 * Khi cần liên kết thêm học sinh, chuyển hướng tới trang Feedback để gửi yêu cầu cho Staff xử lý.
 */
export function ChildSwitcher({
  className = '',
  collapsed = false,
  onChildSelected,
}: ChildSwitcherProps) {
  const navigate = useNavigate();
  const {
    childrenList,
    selectedChildId,
    selectedChild,
    loading,
    error,
    retryChildren,
    setSelectedChildId,
  } = useParent();

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleRequestLinkClick = () => {
    setIsOpen(false);
    navigate('/parent/feedback?type=link_student');
    if (onChildSelected) onChildSelected();
  };

  if (loading && !error) {
    return (
      <div className={`sidebar-child-switcher px-3 py-2 border-bottom ${className}`}>
        <div className="sidebar-nav-title child-switcher-header px-0 pb-1" style={{ fontSize: '10px' }}>
          SELECTED STUDENT
        </div>
        <div className="child-switcher-trigger d-flex align-items-center gap-2 p-2 rounded-3 border bg-light text-muted small">
          <span className="spinner-border spinner-border-sm text-primary flex-shrink-0" role="status" />
          <span className="child-switcher-info text-truncate" style={{ fontSize: '12px' }}>Loading child profile...</span>
        </div>
      </div>
    );
  }

  if (error) return <div className={`sidebar-child-switcher px-3 py-2 border-bottom ${className}`}>
    <DataState size="compact" collapsed={collapsed} error message={error} title="Child profiles unavailable" onRetry={retryChildren} retrying={loading} />
  </div>;

  if (childrenList.length === 0) {
    return (
      <div className={`sidebar-child-switcher px-3 py-2 border-bottom ${className}`}>
        <div className="sidebar-nav-title child-switcher-header px-0 pb-1" style={{ fontSize: '10px' }}>
          Student Profile
        </div>
        <button
          type="button"
          className="child-switcher-trigger btn btn-sm btn-primary w-100 py-1.5 rounded-3 fw-semibold small d-flex align-items-center justify-content-center gap-1 shadow-xs"
          onClick={handleRequestLinkClick}
          title="Submit Link Request"
        >
          <i className="bi bi-chat-dots-fill"></i>
          <span className="child-switcher-info">Submit Link Request</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`sidebar-child-switcher position-relative px-3 py-2 border-bottom ${className}`}
      ref={dropdownRef}
    >
      <div className="child-switcher-header d-flex align-items-center justify-content-between mb-1.5">
        <span
          className="sidebar-nav-title px-0 pb-0"
          style={{ fontSize: '10px', letterSpacing: '0.08em', color: 'var(--et-subtle)' }}
        >
          SELECTED STUDENT
        </span>
        <span
          className="badge bg-light text-muted border px-1.5 py-0.5 rounded-pill"
          style={{ fontSize: '9px' }}
        >
          {childrenList.length} {childrenList.length === 1 ? 'child' : 'children'}
        </span>
      </div>

      {/* Button Selector Card trong Sidebar */}
      <button
        type="button"
        className="child-switcher-trigger w-100 d-flex align-items-center gap-2 p-2 rounded-3 border text-start bg-light hover-shadow transition-all"
        style={{
          borderColor: isOpen ? '#3b82f6' : '#E2E8F0',
          cursor: 'pointer',
        }}
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label={selectedChild ? `Switch student (${selectedChild.name})` : 'Select student'}
        title={selectedChild ? `${selectedChild.name} (${selectedChild.grade})` : 'Select student'}
      >
        <UserAvatar
          key={selectedChild?.avatarUrl ?? 'none'}
          name={selectedChild?.name || 'Student'}
          avatarUrl={selectedChild?.avatarUrl}
          fallbackText={selectedChild?.avatar || 'ST'}
          className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold shadow-xs flex-shrink-0 overflow-hidden"
          style={{
            width: '32px',
            height: '32px',
            background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
            fontSize: '11px',
          }}
        />

        <div className="child-switcher-info flex-grow-1 overflow-hidden">
          <div
            className="fw-bold text-dark text-truncate"
            style={{ fontSize: '12.5px', lineHeight: '1.2' }}
          >
            {selectedChild?.name || 'Select student'}
          </div>
          <div
            className="text-muted text-truncate"
            style={{ fontSize: '10.5px', marginTop: '2px' }}
          >
            {selectedChild?.grade} · {selectedChild?.classesCount} {selectedChild?.classesCount === 1 ? 'class' : 'classes'}
          </div>
        </div>

        <i
          className={`child-switcher-chevron bi bi-chevron-down text-muted flex-shrink-0 fs-xs transition-transform ${
            isOpen ? 'rotate-180 text-primary' : ''
          }`}
          style={{ fontSize: '11px' }}
        ></i>
      </button>

      {/* Dropdown Menu nổi trong Sidebar */}
      {isOpen && (
        <div
          className="child-switcher-menu position-absolute bg-white rounded-3 shadow-lg border p-2 mt-1"
          style={{
            top: '100%',
            left: '12px',
            right: '12px',
            zIndex: 1050,
            borderColor: '#E2E8F0',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
          }}
        >
          <div className="px-2 py-1 mb-1 border-bottom d-flex align-items-center justify-content-between">
            <span className="fw-bold text-dark" style={{ fontSize: '11px' }}>
              Your Children List
            </span>
          </div>

          <div className="d-flex flex-column gap-1 my-1">
            {childrenList.map((child) => {
              const isSelected = child.id === selectedChildId;
              return (
                <button
                  key={child.id}
                  type="button"
                  className={`btn d-flex align-items-center gap-2 p-1.5 rounded-2 text-start w-100 border-0 ${
                    isSelected ? 'bg-primary-subtle' : 'hover-bg-light'
                  }`}
                  onClick={() => {
                    setSelectedChildId(child.id);
                    setIsOpen(false);
                    if (onChildSelected) onChildSelected();
                    navigate('/parent/dashboard');
                  }}
                >
                  <UserAvatar
                    name={child.name}
                    avatarUrl={child.avatarUrl}
                    fallbackText={child.avatar}
                    className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0 overflow-hidden"
                    style={{
                      width: '28px',
                      height: '28px',
                      background: isSelected
                        ? 'linear-gradient(135deg, #1d4ed8, #2563eb)'
                        : '#94a3b8',
                      fontSize: '10px',
                    }}
                  />
                  <div className="flex-grow-1 overflow-hidden">
                    <div
                      className="fw-bold text-dark text-truncate"
                      style={{ fontSize: '12px' }}
                    >
                      {child.name}
                    </div>
                    <div
                      className="text-muted text-truncate"
                      style={{ fontSize: '10px' }}
                    >
                      {child.grade}
                    </div>
                  </div>
                  {isSelected && (
                    <i className="bi bi-check-circle-fill text-primary" style={{ fontSize: '12px' }}></i>
                  )}
                </button>
              );
            })}
          </div>

          <div className="border-top pt-1.5 mt-1">
            <button
              type="button"
              className="btn btn-light w-100 py-1 rounded-2 text-primary fw-semibold small d-flex align-items-center justify-content-center gap-1"
              style={{ fontSize: '11.5px' }}
              onClick={handleRequestLinkClick}
            >
              <i className="bi bi-chat-dots-fill"></i>
              <span>+ Request Student Link</span>
            </button>

          </div>
        </div>
      )}
    </div>
  );
}

export default ChildSwitcher;
