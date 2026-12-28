
import AdjustmentsPanel from "./AdjustmentsPanel";

const AdjustmentsWorkspace = ({
  canvasContent,
  adjustments,
  activeAdjustment,
  onSelectAdjustment,
  onChange,
  onClose
}) => {
  return (
    <div className="adjustments-workspace">

      <div className="adjustments-workspace-header">
        <button
          type="button"
          onClick={onClose}
        >
          Back
        </button>

        <h2>Adjustments</h2>
      </div>

      <div className="adjustments-preview">
        {canvasContent}
      </div>

      <AdjustmentsPanel
        adjustments={adjustments || {}}
        activeAdjustment={activeAdjustment}
        onSelectAdjustment={onSelectAdjustment}
        onChange={onChange}
      />

    </div>
  );
};

export default AdjustmentsWorkspace;
