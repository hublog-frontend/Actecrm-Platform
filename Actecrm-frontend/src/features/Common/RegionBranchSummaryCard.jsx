import React from "react";
import "../Admissions/styles.css";

export default function RegionBranchSummaryCard({
  permissions = [],
  regionAndBranchWiseCounts = [],
  selectedRegionId,
  selectedBranchId,
  onSelectRegion,
  onSelectBranch,
  onClearFilter,
  style,
}) {
  if (
    !permissions.includes("Region-Wise Filtering") &&
    !permissions.includes("Branch-Wise Filtering")
  ) {
    return null;
  }

  const normalizeBranchName = (name = "") =>
    String(name).trim().toLowerCase().replace(/\s+/g, "");

  const excludedBranches = new Set(["hebbal", "virtual"]);

  const branchOrderMap = {
    velachery: 1,
    annanagar: 2,
    omr: 3,
    tambaram: 4,
    thambaram: 4,
    porur: 5,
    electroniccity: 6,
    btmlayout: 7,
    marathahalli: 8,
    rajajinagar: 9,
    kalyannagar: 10,
  };

  const visibleBranches = regionAndBranchWiseCounts
    .flatMap((reg) => reg.branches || [])
    .filter((br) => !excludedBranches.has(normalizeBranchName(br.branch_name)))
    .sort((a, b) => {
      const idxA = branchOrderMap[normalizeBranchName(a.branch_name)] ?? 999;
      const idxB = branchOrderMap[normalizeBranchName(b.branch_name)] ?? 999;
      return idxA - idxB;
    });

  const showRegionRow =
    permissions.includes("Region-Wise Filtering") ||
    permissions.includes("Show Region Summary");
  const showBranchRow =
    permissions.includes("Branch-Wise Filtering") && visibleBranches.length > 0;

  const renderClearAndHint = () => (
    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
      {(selectedRegionId || selectedBranchId) && (
        <button
          type="button"
          className="adm_summary_clear_btn"
          onClick={onClearFilter}
        >
          Clear filter
        </button>
      )}
      <span className="adm_summary_hint">Click any pill to filter</span>
    </div>
  );

  return (
    <div className="adm_region_branch_card" style={style}>
      {showRegionRow && (
        <div className="adm_summary_row">
          <div className="adm_summary_left">
            <span className="adm_summary_label">REGION SUMMARY</span>
            {[...regionAndBranchWiseCounts]
              .sort((a, b) => {
                const order = { 3: 1, 1: 2, 2: 3 };
                return (order[a.region_id] ?? 99) - (order[b.region_id] ?? 99);
              })
              .map((reg) => {
                const isActive = selectedRegionId === reg.region_id;
                const color =
                  reg.region_id == 3
                    ? "#16a34a"
                    : reg.region_id == 1
                      ? "#2563eb"
                      : reg.region_id == 2
                        ? "#b45309"
                        : "#4f46e5";
                return (
                  <button
                    key={reg.region_id}
                    type="button"
                    className={`adm_filter_pill ${isActive ? "active" : ""}`}
                    style={{ "--pill-color": color }}
                    onClick={() => {
                      if (
                        !permissions.includes("Region-Wise Filtering") ||
                        isActive
                      ) {
                        return;
                      }
                      onSelectRegion?.(reg.region_id);
                    }}
                  >
                    <span className="adm_filter_pill_dot" />
                    <span>{reg.region_name}</span>
                    <span className="adm_filter_pill_count">
                      {reg.total_count ?? 0}
                    </span>
                  </button>
                );
              })}
          </div>
          {renderClearAndHint()}
        </div>
      )}

      {showBranchRow && (
        <div className="adm_summary_row">
          <div className="adm_summary_left">
            <span className="adm_summary_label">BRANCHES</span>
            {visibleBranches.map((br) => {
              const isActive = selectedBranchId === br.branch_id;
              return (
                <button
                  key={br.branch_id}
                  type="button"
                  className={`adm_filter_pill ${isActive ? "active" : ""}`}
                  style={{ "--pill-color": "#4f46e5" }}
                  onClick={() => {
                    if (isActive) return;
                    onSelectBranch?.(br.branch_id);
                  }}
                >
                  <span>{br.branch_name}</span>
                  <span className="adm_filter_pill_count">
                    ({br.count ?? 0})
                  </span>
                </button>
              );
            })}
          </div>
          {!showRegionRow && renderClearAndHint()}
        </div>
      )}
    </div>
  );
}
