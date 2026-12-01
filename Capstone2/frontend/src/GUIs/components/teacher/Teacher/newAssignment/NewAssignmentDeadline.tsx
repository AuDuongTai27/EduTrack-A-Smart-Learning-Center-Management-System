import React from "react";
import DateTimeInput24h from "../../../Common/DateTimeInput24h";

interface NewAssignmentDeadlineProps {
  value: string;
  onChange: (val: string) => void;
  error?: string;
  disabled?: boolean;
}

export default function NewAssignmentDeadline({
  value,
  onChange,
  error,
  disabled = false,
}: NewAssignmentDeadlineProps) {
  return (
    <div className="col-md-5">
      <label
        htmlFor="assignmentDeadline"
        className="form-label fw-semibold text-dark"
      >
        Deadline <span className="text-danger">*</span>
      </label>
      <DateTimeInput24h
        id="assignmentDeadline"
        className={error ? "is-invalid" : ""}
        value={value}
        onChange={onChange}
        disabled={disabled}
        required
      />
      {error && <div className="invalid-feedback d-block">{error}</div>}
    </div>
  );
}
