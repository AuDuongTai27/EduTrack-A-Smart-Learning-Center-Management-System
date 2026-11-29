import { DataState } from '../../Common/DataState';
import React from 'react';

interface AssignmentInstructionsProps {
  description?: string | null;
}

export function AssignmentInstructions({ description }: AssignmentInstructionsProps) {
  return (
    <section className="mb-4">
      <h2 className="asg-section-heading">Instructions</h2>
      <div className="asg-instructions-card">
        {description ? (
          <p className="mb-0" style={{ whiteSpace: 'pre-line' }}>{description}</p>
        ) : (
          <DataState context="assignments" size="compact" message="No additional instructions provided." />
        )}
      </div>
    </section>
  );
};

export default AssignmentInstructions;
