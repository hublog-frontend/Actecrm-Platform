import React from "react";
import { Col, Row, Tooltip } from "antd";
import "./styles.css";

export const INITIAL_SOURCE_REGIONAL_BUCKET = {
  total: 0,
  OverAllSourcesAndsubSources: [],
  regionAndbranchWise_leads_counts: [],
};

const SOURCE_REGION_PALETTE = [
  "#0284c7",
  "#4f46e5",
  "#ea580c",
  "#10b981",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#f59e0b",
];

export const SUB_SOURCE_PALETTE = [
  "#6e7bf2",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#8b5cf6",
  "#ef4444",
  "#14b8a6",
  "#f97316",
  "#6366f1",
];

const PREFERRED_REGION_ORDER = ["hub", "chennai", "bangalore"];

const formatCount = (num) => Number(num || 0).toLocaleString("en-IN");

const cleanFilterId = (val) => {
  if (val === null || val === undefined) return null;
  const trimmed = String(val).trim();
  if (
    !trimmed ||
    trimmed.toLowerCase() === "null" ||
    trimmed.toLowerCase() === "all"
  ) {
    return null;
  }
  return trimmed;
};

const isRegHub = (reg) => {
  const name = String(reg?.region_name || reg?.region || "")
    .toLowerCase()
    .trim();
  return name.includes("hub") || Number(reg?.region_id) === 3;
};

export const sanitizeSourceRegions = (rawRegions) => {
  if (!Array.isArray(rawRegions)) return [];
  return rawRegions
    .filter((reg) => {
      if (!reg) return false;
      const isNullEmpty =
        reg.region_id == null &&
        !reg.region_name &&
        !reg.region &&
        (!Array.isArray(reg.branches) || reg.branches.length === 0) &&
        (!Array.isArray(reg.sources) || reg.sources.length === 0);
      return !isNullEmpty;
    })
    .map((reg) => {
      const cleanBranches = (reg.branches || [])
        .filter((br) => {
          if (!br) return false;
          const isNullEmptyBr =
            br.branch_id == null &&
            !br.branch_name &&
            !br.name &&
            (!Array.isArray(br.sources) || br.sources.length === 0);
          return !isNullEmptyBr;
        })
        .map((br) => ({
          ...br,
          branch_name: br.branch_name
            ? String(br.branch_name).trim()
            : br.name
              ? String(br.name).trim()
              : "Unassigned Branch",
        }));

      return {
        ...reg,
        region_name: reg.region_name
          ? String(reg.region_name).trim()
          : reg.region
            ? String(reg.region).trim()
            : "Unassigned Region",
        branches: cleanBranches,
      };
    });
};

/**
 * Extracts Lead Sources with their nested Sub-Sources (colored segments)
 * for single-bar stacked differentiation inside each card row.
 */
export const extractSourceItems = (sourcesArr = []) => {
  if (!Array.isArray(sourcesArr) || sourcesArr.length === 0) return [];

  return sourcesArr
    .map((src) => {
      const totalCount = Number(src?.leads_count || 0);
      const rawSubs = (Array.isArray(src?.sub_sources) ? src.sub_sources : [])
        .map((sub) => ({
          id: `sub-${src.source_id ?? src.source_name}-${sub.sub_source_id ?? sub.sub_source_name}`,
          name: sub.sub_source_name || "Unknown",
          count: Number(sub.leads_count || 0),
        }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

      const coloredSubs = rawSubs.map((sub, idx) => ({
        ...sub,
        color: SUB_SOURCE_PALETTE[idx % SUB_SOURCE_PALETTE.length],
        pctOfSource:
          totalCount > 0 ? ((sub.count / totalCount) * 100).toFixed(1) : "0.0",
      }));

      const activeSubsSum = coloredSubs.reduce((s, sub) => s + sub.count, 0);
      if (coloredSubs.length > 0 && totalCount > activeSubsSum) {
        const diff = totalCount - activeSubsSum;
        coloredSubs.push({
          id: `sub-${src.source_id ?? src.source_name}-other`,
          name: "Other",
          count: diff,
          color: "#94a3b8",
          pctOfSource:
            totalCount > 0 ? ((diff / totalCount) * 100).toFixed(1) : "0.0",
        });
      }

      return {
        id: `src-${src.source_id ?? src.source_name}`,
        name: src.source_name || "Unknown Source",
        count: totalCount,
        subSources: coloredSubs,
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
};

const mergeSourceTrackerList = (targetMap, sourcesArr = []) => {
  (sourcesArr || []).forEach((src) => {
    const sId = src.source_id ?? src.source_name ?? "unknown";
    const sKey = String(sId);
    if (!targetMap.has(sKey)) {
      targetMap.set(sKey, {
        source_id: src.source_id,
        source_name: src.source_name || "Unknown Source",
        leads_count: 0,
        subMap: new Map(),
      });
    }
    const targetSrc = targetMap.get(sKey);
    targetSrc.leads_count += Number(src.leads_count || 0);

    (src.sub_sources || []).forEach((sub) => {
      const subId = sub.sub_source_id ?? sub.sub_source_name ?? "unknown";
      const subKey = String(subId);
      if (!targetSrc.subMap.has(subKey)) {
        targetSrc.subMap.set(subKey, {
          sub_source_id: sub.sub_source_id,
          sub_source_name: sub.sub_source_name || "Unknown Sub-Source",
          leads_count: 0,
        });
      }
      targetSrc.subMap.get(subKey).leads_count += Number(sub.leads_count || 0);
    });
  });
};

const serializeMergedSourceMap = (srcMap) =>
  [...srcMap.values()].map(({ subMap, ...rest }) => ({
    ...rest,
    sub_sources: [...subMap.values()],
  }));

/**
 * Aggregates `day.source_counts_new` across all date/month periods
 * returned by `getPreSalesDetailsReportsCounts` into one unified hierarchy.
 */
export const aggregateSourceCountsFromPeriods = (rawPeriods = []) => {
  if (!Array.isArray(rawPeriods) || rawPeriods.length === 0) {
    return INITIAL_SOURCE_REGIONAL_BUCKET;
  }

  let overallTotal = 0;
  const overallSourceMap = new Map();
  const regionMap = new Map();

  rawPeriods.forEach((period) => {
    const scn = period?.source_counts_new;
    if (!scn) return;

    overallTotal += Number(scn.total || 0);
    mergeSourceTrackerList(
      overallSourceMap,
      scn.OverAllSourcesAndsubSources || [],
    );

    (scn.regionAndbranchWise_leads_counts || []).forEach((reg) => {
      if (!reg) return;
      const regKey = String(reg.region_id ?? reg.region_name ?? "null");
      if (!regionMap.has(regKey)) {
        regionMap.set(regKey, {
          region_id: reg.region_id,
          region_name: reg.region_name || reg.region || "Unassigned Region",
          total: 0,
          sourceMap: new Map(),
          branchMap: new Map(),
        });
      }
      const regNode = regionMap.get(regKey);
      regNode.total += Number(reg.total || 0);
      mergeSourceTrackerList(regNode.sourceMap, reg.sources || []);

      (reg.branches || []).forEach((br) => {
        if (!br) return;
        const brKey = String(br.branch_id ?? br.branch_name ?? "null");
        if (!regNode.branchMap.has(brKey)) {
          regNode.branchMap.set(brKey, {
            branch_id: br.branch_id,
            branch_name: br.branch_name || br.name || "Unassigned Branch",
            leads_count: 0,
            sourceMap: new Map(),
          });
        }
        const brNode = regNode.branchMap.get(brKey);
        brNode.leads_count += Number(br.leads_count || 0);
        mergeSourceTrackerList(brNode.sourceMap, br.sources || []);
      });
    });
  });

  return {
    total: overallTotal,
    OverAllSourcesAndsubSources: serializeMergedSourceMap(overallSourceMap),
    regionAndbranchWise_leads_counts: [...regionMap.values()].map((reg) => ({
      region_id: reg.region_id,
      region_name: reg.region_name,
      total: reg.total,
      sources: serializeMergedSourceMap(reg.sourceMap),
      branches: [...reg.branchMap.values()].map((br) => ({
        branch_id: br.branch_id,
        branch_name: br.branch_name,
        leads_count: br.leads_count,
        sources: serializeMergedSourceMap(br.sourceMap),
      })),
    })),
  };
};

/**
 * Shared 4-Tier Restricted / 3-State Admin Card Builder for Unified Lead Source & Sub-Source Distribution
 * Mirrors `buildPreSalesRegionalCardsData` for "Leads Summary & Regional Distribution".
 */
export const buildPreSalesSourceRegionalCardsData = ({
  globalSourceCounts = null,
  filteredSourceCounts = null,
  selectedRegionId,
  selectedBranchId,
  hasAllRegionsPermission = false,
  overallColor = "#4f46e5",
}) => {
  const sanitizedGlobal = sanitizeSourceRegions(
    globalSourceCounts?.regionAndbranchWise_leads_counts,
  );
  const sanitizedFiltered = sanitizeSourceRegions(
    filteredSourceCounts?.regionAndbranchWise_leads_counts,
  );
  const apiRegions =
    sanitizedGlobal.length > 0 ? sanitizedGlobal : sanitizedFiltered;

  const activeRegionId = cleanFilterId(selectedRegionId);
  const activeBranchId = cleanFilterId(selectedBranchId);

  const matchRegionFromList = (list, targetId) =>
    targetId
      ? list.find(
          (r) =>
            String(r.region_id) === String(targetId) ||
            String(r.id) === String(targetId) ||
            String(r.region || r.region_name || "")
              .toLowerCase()
              .trim() === String(targetId).toLowerCase().trim(),
        )
      : null;

  const matchBranchFromList = (list, targetId) =>
    targetId
      ? list.find(
          (b) =>
            String(b.branch_id ?? b.id) === String(targetId) ||
            String(b.branch_name || b.name || "")
              .toLowerCase()
              .trim() === String(targetId).toLowerCase().trim(),
        )
      : null;

  const calculatedTotal = apiRegions.reduce(
    (sum, reg) => sum + (Number(reg.total) || 0),
    0,
  );
  const overallTotal =
    sanitizedGlobal.length > 0
      ? Number(globalSourceCounts?.total) || calculatedTotal || 0
      : Number(filteredSourceCounts?.total) || calculatedTotal || 0;

  const overallSourcesRaw =
    sanitizedGlobal.length > 0 &&
    Array.isArray(globalSourceCounts?.OverAllSourcesAndsubSources) &&
    globalSourceCounts.OverAllSourcesAndsubSources.length > 0
      ? globalSourceCounts.OverAllSourcesAndsubSources
      : filteredSourceCounts?.OverAllSourcesAndsubSources || [];

  const overallCard = {
    id: "overall",
    title: "1. OVERALL",
    totalCount: overallTotal,
    rateLabel: "TOTAL",
    color: overallColor,
    items: extractSourceItems(overallSourcesRaw),
  };

  const buildRegionCard = (
    reg,
    cardIndex,
    paletteIdx = 0,
    customRateLabel = null,
  ) => {
    const regName = reg.region_name || reg.region || "Region";
    const regCount = Number(reg.total) || 0;
    const pct =
      overallTotal > 0 ? ((regCount / overallTotal) * 100).toFixed(1) : "0.0";

    return {
      id: `region-${reg.region_id ?? cardIndex}`,
      regionId: reg.region_id ?? reg.id,
      regionName: regName,
      title: `${cardIndex}. ${String(regName).toUpperCase()}`,
      totalCount: regCount,
      rateLabel:
        customRateLabel !== null ? customRateLabel : `${pct}% In ${regName}`,
      color: SOURCE_REGION_PALETTE[paletteIdx % SOURCE_REGION_PALETTE.length],
      items: extractSourceItems(reg.sources || []),
    };
  };

  const buildBranchCard = (
    br,
    cardIndex,
    paletteIdx = 0,
    baseTotal = overallTotal,
    regName = "",
    options = {},
  ) => {
    const brName = br.branch_name || br.name || "Branch";
    const brCount = Number(br.leads_count) || 0;
    const targetBase = baseTotal > 0 ? baseTotal : overallTotal;
    const pct =
      targetBase > 0 ? ((brCount / targetBase) * 100).toFixed(1) : "0.0";
    const branchNameUpper = String(brName).toUpperCase();
    const cardTitle = options.customTitle
      ? `${cardIndex}. ${options.customTitle}`
      : `${cardIndex}. ${branchNameUpper}`;
    const rateLabel =
      options.useOfRegionLabel && regName
        ? `${pct}% of ${regName}`
        : `${pct}% In ${brName}`;

    return {
      id: `branch-${br.branch_id ?? cardIndex}`,
      branchId: br.branch_id ?? br.id,
      branchName: brName,
      title: cardTitle,
      totalCount: brCount,
      rateLabel,
      color: SOURCE_REGION_PALETTE[paletteIdx % SOURCE_REGION_PALETTE.length],
      items: extractSourceItems(br.sources || []),
    };
  };

  // Restricted Users (!hasAllRegionsPermission)
  if (!hasAllRegionsPermission) {
    const globalRegions = sanitizedGlobal;
    const filteredRegions = sanitizedFiltered;
    const effectivePool =
      globalRegions.length > 0 ? globalRegions : filteredRegions;

    const matchReg = (list) =>
      matchRegionFromList(list, activeRegionId) || list[0];

    const regionForTotal = matchReg(effectivePool);
    const regionForBranches = matchReg(filteredRegions) || regionForTotal;

    const cards = [];
    let regCardTotal = overallTotal;

    if (regionForTotal) {
      const regCard = buildRegionCard(regionForTotal, 1, 0, "REGION TOTAL");
      regCardTotal = regCard.totalCount;
      cards.push(regCard);
    }

    const rawBranches = (regionForBranches?.branches || []).filter(
      (br) =>
        String(br.branch_name || br.name || "")
          .toLowerCase()
          .trim() !== "virtual",
    );

    const matchingBranches = activeBranchId
      ? rawBranches.filter(
          (b) =>
            String(b.branch_id ?? b.id) === String(activeBranchId) ||
            String(b.branch_name || b.name || "")
              .toLowerCase()
              .trim() === String(activeBranchId).toLowerCase().trim(),
        )
      : rawBranches;

    const regDisplayName =
      regionForTotal?.region_name || regionForBranches?.region_name || "";

    if (!isRegHub(regionForTotal || regionForBranches)) {
      matchingBranches.forEach((br, bIdx) => {
        cards.push(
          buildBranchCard(
            br,
            cards.length + 1,
            bIdx + 1,
            regCardTotal > 0 ? regCardTotal : overallTotal,
            regDisplayName,
            { useOfRegionLabel: true },
          ),
        );
      });
    }

    return cards;
  }

  // Admin State 3: Branch selected
  if (activeBranchId) {
    let selectedReg = activeRegionId
      ? matchRegionFromList(apiRegions, activeRegionId)
      : null;
    if (!selectedReg) {
      selectedReg = apiRegions.find((r) =>
        Boolean(matchBranchFromList(r.branches || [], activeBranchId)),
      );
    }
    if (!selectedReg) selectedReg = apiRegions[0];
    if (!selectedReg) return [overallCard];

    if (isRegHub(selectedReg)) {
      return [overallCard, buildRegionCard(selectedReg, 2, 0)];
    }

    const regionCard = buildRegionCard(selectedReg, 1, 0);
    const selectedBranch =
      matchBranchFromList(selectedReg.branches || [], activeBranchId) ||
      (selectedReg.branches || [])[0];

    if (selectedBranch) {
      return [regionCard, buildBranchCard(selectedBranch, 2, 1)];
    }
    return [regionCard];
  }

  // Admin State 2: Region selected -> Overall + Selected Region + Branches
  if (activeRegionId) {
    const selectedReg =
      matchRegionFromList(apiRegions, activeRegionId) || apiRegions[0];
    if (!selectedReg) return [overallCard];

    const regionCard = buildRegionCard(selectedReg, 2, 0);
    if (isRegHub(selectedReg)) {
      return [overallCard, regionCard];
    }

    const validBranches = (selectedReg.branches || []).filter(
      (br) =>
        String(br.branch_name || br.name || "")
          .toLowerCase()
          .trim() !== "virtual",
    );

    const branchCards = validBranches.map((br, bIdx) =>
      buildBranchCard(br, bIdx + 3, bIdx + 1),
    );

    return [overallCard, regionCard, ...branchCards];
  }

  // Admin State 1: All Regions -> Overall + HUB + Chennai + Bangalore
  const sortedRegions = [...apiRegions].sort((a, b) => {
    const nameA = String(a.region_name || a.region || "")
      .toLowerCase()
      .trim();
    const nameB = String(b.region_name || b.region || "")
      .toLowerCase()
      .trim();
    const idxA = PREFERRED_REGION_ORDER.indexOf(nameA);
    const idxB = PREFERRED_REGION_ORDER.indexOf(nameB);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return nameA.localeCompare(nameB);
  });

  const regionCards = sortedRegions.map((reg, idx) =>
    buildRegionCard(reg, idx + 2, idx),
  );

  return [overallCard, ...regionCards];
};

export const resolveSourceSectionMeta = ({
  metricTitle = "Lead Source & Sub-Source",
  hasAllRegionsPermission,
  selectedRegionId,
  selectedBranchId,
}) => {
  const isSelectedRegHub =
    selectedRegionId == 3 || String(selectedRegionId).toLowerCase() === "hub";

  const sectionTitle = !hasAllRegionsPermission
    ? isSelectedRegHub
      ? `${metricTitle} Summary & Regional Distribution`
      : `Branch-Wise ${metricTitle} Summary`
    : selectedBranchId && !isSelectedRegHub
      ? `${metricTitle} Summary`
      : selectedRegionId
        ? isSelectedRegHub
          ? `${metricTitle} Summary & Regional Distribution`
          : `Branch-Wise ${metricTitle} Summary`
        : `${metricTitle} Summary & Regional Distribution`;

  const badgeText = !hasAllRegionsPermission
    ? "Region & Branch Divisions"
    : selectedBranchId && !isSelectedRegHub
      ? "Region & Branch Divisions"
      : selectedRegionId
        ? isSelectedRegHub
          ? "Overall & Regional Divisions"
          : "Overall & Branch Divisions"
        : "Overall & Regional Divisions";

  return { sectionTitle, badgeText, isSelectedRegHub };
};

/**
 * Reusable Card Grid for Regional & Branch-Wise Lead Source Distribution
 * with inline multi-color stacked progress bar differentiating nested Sub-Sources.
 */
export function PreSalesSourceRegionalSection({
  title,
  icon,
  badgeText,
  badgeStyle,
  cards = [],
  emptyText = "No lead sources recorded",
  progressBarColor = "#6e7bf2",
  metricNoun = "Leads",
  marginTop = 28,
}) {
  return (
    <>
      <div className="presales_section_header" style={{ marginTop }}>
        <h2 className="presales_section_title">
          {icon} {title}
        </h2>
        <span className="presales_section_title_badge" style={badgeStyle}>
          {badgeText}
        </span>
      </div>

      <div className="presales_funnel_container">
        <Row gutter={[16, 16]}>
          {cards.map((card) => {
            const maxCount = card.items?.[0]?.count || 1;
            const cardColor = card.color || "#4f46e5";

            return (
              <Col xs={24} sm={12} lg={6} key={card.id}>
                <div
                  className="presales_funnel_step"
                  style={{
                    height: 390,
                    minHeight: 390,
                    padding: "14px 12px",
                    display: "flex",
                    flexDirection: "column",
                    cursor: "default",
                  }}
                >
                  <div
                    className="presales_funnel_step_header"
                    style={{ flexShrink: 0 }}
                  >
                    <p
                      className="presales_funnel_step_label"
                      title={card.title}
                    >
                      {card.title}
                    </p>
                    <div className="presales_funnel_count_row">
                      <span className="presales_funnel_step_count">
                        {formatCount(card.totalCount)}
                      </span>
                      {String(card.id || "").startsWith("overall") ||
                      card.rateLabel === "REGION TOTAL" ? (
                        <span
                          style={{
                            fontSize: "10px",
                            fontWeight: 600,
                            color: "#64748b",
                            textTransform: "uppercase",
                            letterSpacing: "0.3px",
                          }}
                        >
                          {card.rateLabel === "REGION TOTAL"
                            ? "REGION TOTAL"
                            : "TOTAL"}
                        </span>
                      ) : (
                        <span
                          className="presales_funnel_step_rate"
                          style={{
                            color: cardColor,
                            fontWeight: 700,
                            fontSize: "10.5px",
                          }}
                        >
                          {card.rateLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className="presales_funnel_subitems admission_subitems_scroll"
                    style={{
                      flex: 1,
                      minHeight: 0,
                      overflowY: "auto",
                      paddingRight: 4,
                      marginTop: 8,
                      borderTop: "1px solid #eef2f6",
                    }}
                  >
                    {card.items.length === 0 ? (
                      <div
                        style={{
                          textAlign: "center",
                          padding: "24px 8px",
                          fontSize: "11px",
                          color: "#94a3b8",
                        }}
                      >
                        {emptyText}
                      </div>
                    ) : (
                      card.items.map((item, idx) => {
                        const percentOfMax =
                          maxCount > 0 && item.count > 0
                            ? Math.min(
                                100,
                                Math.max(
                                  2,
                                  Math.round((item.count / maxCount) * 100),
                                ),
                              )
                            : 0;
                        const activeSubs = (item.subSources || []).filter(
                          (sub) => sub.count > 0,
                        );
                        const hasSegmentedSubs =
                          item.count > 0 && activeSubs.length > 0;
                        const sourceSharePct =
                          card.totalCount > 0
                            ? ((item.count / card.totalCount) * 100).toFixed(1)
                            : "0.0";

                        return (
                          <div
                            key={item.id || idx}
                            className="presales_funnel_subitem"
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 5,
                              padding: "7px 8px",
                            }}
                          >
                            {/* Source Name + Total Count */}
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                width: "100%",
                                gap: 6,
                              }}
                              title={`${item.name}: ${formatCount(item.count)} ${metricNoun} (${sourceSharePct}%)`}
                            >
                              <span
                                className="presales_funnel_subitem_name"
                                style={{ minWidth: 0 }}
                              >
                                <span
                                  className="presales_subitem_sno"
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    color: "#64748b",
                                    minWidth: 10,
                                    flexShrink: 0,
                                    lineHeight: "14px",
                                  }}
                                >
                                  {idx + 1}.
                                </span>
                                <span className="presales_subitem_text">
                                  {item.name}
                                </span>
                              </span>

                              <span className="presales_funnel_subitem_count">
                                {formatCount(item.count)}
                              </span>
                            </div>

                            {/* Single Stacked Multi-Color Bar Differentiating Sub-Sources */}
                            <div
                              style={{
                                height: 6,
                                background: "#f1f5f9",
                                borderRadius: 999,
                                overflow: "hidden",
                                width: "100%",
                              }}
                            >
                              {hasSegmentedSubs ? (
                                <div
                                  style={{
                                    display: "flex",
                                    height: "100%",
                                    width: `${percentOfMax}%`,
                                    borderRadius: 999,
                                    overflow: "hidden",
                                    transition: "width 0.3s ease",
                                  }}
                                >
                                  {activeSubs.map((sub, sIdx) => {
                                    const segWidthPct =
                                      item.count > 0
                                        ? (sub.count / item.count) * 100
                                        : 0;
                                    return (
                                      <Tooltip
                                        key={sub.id}
                                        title={`${item.name} → ${sub.name}: ${formatCount(sub.count)} (${sub.pctOfSource}%)`}
                                      >
                                        <div
                                          style={{
                                            width: `${segWidthPct}%`,
                                            minWidth: 3,
                                            height: "100%",
                                            background: sub.color,
                                            borderRight:
                                              sIdx < activeSubs.length - 1
                                                ? "1px solid rgba(255,255,255,0.85)"
                                                : "none",
                                            transition: "width 0.3s ease",
                                          }}
                                        />
                                      </Tooltip>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div
                                  style={{
                                    height: "100%",
                                    width: `${percentOfMax}%`,
                                    background: progressBarColor,
                                    borderRadius: 999,
                                    transition: "width 0.3s ease",
                                  }}
                                />
                              )}
                            </div>

                            {/* Color-Matched Sub-Source Breakdown Chips */}
                            {activeSubs.length > 0 && (
                              <div
                                style={{
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: "3px 8px",
                                  paddingLeft: 14,
                                  marginTop: 1,
                                }}
                              >
                                {activeSubs.map((sub) => (
                                  <Tooltip
                                    key={sub.id}
                                    title={`${sub.name}: ${formatCount(sub.count)} ${metricNoun} (${sub.pctOfSource}% of ${item.name})`}
                                  >
                                    <span
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 4,
                                        fontSize: "10px",
                                        color: "#475569",
                                        lineHeight: 1.3,
                                      }}
                                    >
                                      <span
                                        style={{
                                          width: 6,
                                          height: 6,
                                          borderRadius: "50%",
                                          backgroundColor: sub.color,
                                          flexShrink: 0,
                                        }}
                                      />
                                      <span style={{ fontWeight: 500 }}>
                                        {sub.name}
                                      </span>
                                      <span
                                        style={{
                                          fontWeight: 700,
                                          color: "#0f172a",
                                        }}
                                      >
                                        {formatCount(sub.count)}
                                      </span>
                                    </span>
                                  </Tooltip>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
      </div>
    </>
  );
}

/**
 * Shared paginated PDF page generator for Regional/Branch-Wise Lead Sources
 * with inline Sub-Source breakdown column.
 */
export const buildSourceRegionalPdfPages = ({
  secPrefix = "6",
  secTitle,
  cardsData = [],
  accentColor = "#4f46e5",
  selectedRegionName = "",
  selectedBranchId = null,
  pageStyle,
  renderHeader,
}) => {
  if (!Array.isArray(cardsData) || cardsData.length === 0) return [];

  const stripDivNum = (title = "") =>
    String(title)
      .replace(/^\d+\.\s*/, "")
      .trim();

  const formatHeading = (rawTitle, cardId = "") => {
    const clean = stripDivNum(rawTitle);
    const isBr = String(cardId || "").startsWith("branch-");
    if (isBr && selectedRegionName) {
      return `${selectedRegionName.toUpperCase()} — ${clean}`;
    }
    return clean;
  };

  const brCards = cardsData.filter((c) =>
    String(c.id || "").startsWith("branch-"),
  );
  const regCards = cardsData.filter((c) =>
    String(c.id || "").startsWith("region-"),
  );
  const divCards =
    brCards.length > 0
      ? brCards
      : regCards.length > 0
        ? regCards
        : cardsData.filter((c) => String(c.id || "").startsWith("overall"));

  const summaryTableHeight = 62 + cardsData.length * 24;
  const MAX_PAGE_CONTENT_H = 920;
  const ROW_H = 26;
  const TABLE_OVERHEAD = 76;

  const sectionPages = [{ showSummary: true, blocks: [] }];
  let currentPage = sectionPages[0];
  let usedH = summaryTableHeight;

  const pushNewPage = () => {
    const next = { showSummary: false, blocks: [] };
    sectionPages.push(next);
    currentPage = next;
    usedH = 0;
  };

  divCards.forEach((divCard, divIdx) => {
    const cleanDivName = stripDivNum(divCard.title);
    const tableHeading = formatHeading(divCard.title, divCard.id);
    const divTotal = Math.round(Number(divCard.totalCount || 0));
    const divItems = divCard.items || [];

    if (divItems.length === 0) {
      const emptyH = 112;
      if (usedH > 0 && usedH + emptyH > MAX_PAGE_CONTENT_H) pushNewPage();
      currentPage.blocks.push({
        key: `ps-src-${secPrefix}-${divCard.id || divIdx}-empty`,
        heading: tableHeading,
        cleanDivName,
        divTotal,
        rows: [],
        totalRowsCount: 0,
        startRank: 1,
        showGrandTotal: true,
      });
      usedH += emptyH;
      return;
    }

    const fullTableH = TABLE_OVERHEAD + divItems.length * ROW_H;
    if (usedH > 0 && usedH + fullTableH > MAX_PAGE_CONTENT_H) {
      if (fullTableH <= MAX_PAGE_CONTENT_H) pushNewPage();
    }

    let cursor = 0;
    let chunkIdx = 0;
    while (cursor < divItems.length) {
      const remainingH = MAX_PAGE_CONTENT_H - usedH;
      const maxRowsHere = Math.floor((remainingH - TABLE_OVERHEAD) / ROW_H);
      if (maxRowsHere < 5 && usedH > 0) {
        pushNewPage();
        continue;
      }
      const safeCap = Math.max(5, maxRowsHere);
      const slice = divItems.slice(cursor, cursor + safeCap);
      const isLastSlice = cursor + slice.length >= divItems.length;
      const hasMultipleParts = chunkIdx > 0 || !isLastSlice;

      currentPage.blocks.push({
        key: `ps-src-${secPrefix}-${divCard.id || divIdx}-c${chunkIdx}`,
        heading: hasMultipleParts
          ? `${tableHeading} (Part ${chunkIdx + 1})`
          : tableHeading,
        cleanDivName,
        divTotal,
        rows: slice,
        totalRowsCount: divItems.length,
        startRank: cursor + 1,
        showGrandTotal: isLastSlice,
      });

      usedH +=
        (isLastSlice ? TABLE_OVERHEAD : TABLE_OVERHEAD - 26) +
        slice.length * ROW_H;
      cursor += slice.length;
      chunkIdx += 1;

      if (!isLastSlice) pushNewPage();
    }
  });

  const pagesList = [];

  sectionPages.forEach((secPage, secPageIdx) => {
    const pageSuffix =
      sectionPages.length > 1
        ? ` (${secPageIdx + 1}/${sectionPages.length})`
        : "";
    pagesList.push(
      <div
        key={`pdf-src-${secPrefix}-p${secPageIdx}`}
        className="accounts_pdf_page"
        style={pageStyle}
      >
        <div>
          {renderHeader(
            `${secPrefix}. ${secTitle.toUpperCase()}${pageSuffix}`,
            secPageIdx === 0
              ? `${brCards.length > 0 ? "Branch" : "Region"} Totals, Lead Sources & Inline Sub-Source Breakdown`
              : `${secTitle} — Continued`,
            accentColor,
          )}

          {secPage.showSummary && (
            <>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: "#1e1b4b",
                  marginBottom: 6,
                }}
              >
                {brCards.length > 0
                  ? `Branch Summary — ${selectedRegionName || "Region"}`
                  : "Regional Distribution Summary"}
              </div>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 9.5,
                  tableLayout: "fixed",
                  marginBottom: 16,
                }}
              >
                <thead>
                  <tr style={{ background: accentColor, color: "#ffffff" }}>
                    <th
                      style={{
                        padding: "6px 6px",
                        textAlign: "left",
                        width: "30%",
                      }}
                    >
                      {brCards.length > 0 ? "Region / Branch" : "Region Name"}
                    </th>
                    <th
                      style={{
                        padding: "6px 6px",
                        textAlign: "right",
                        width: "16%",
                      }}
                    >
                      Total Leads
                    </th>
                    <th
                      style={{
                        padding: "6px 6px",
                        textAlign: "center",
                        width: "20%",
                      }}
                    >
                      Share / Rate
                    </th>
                    <th
                      style={{
                        padding: "6px 6px",
                        textAlign: "left",
                        width: "34%",
                      }}
                    >
                      Top Source
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cardsData.map((card, rIdx) => {
                    const isOverall =
                      String(card.id || "").startsWith("overall") ||
                      (Boolean(selectedBranchId) &&
                        String(card.id || "").startsWith("region-"));
                    const topItem = card.items?.[0] || null;
                    return (
                      <tr
                        key={card.id || rIdx}
                        style={{
                          background: isOverall
                            ? "#f5f3ff"
                            : rIdx % 2 === 0
                              ? "#ffffff"
                              : "#f8fafc",
                          borderBottom: "1px solid #e2e8f0",
                        }}
                      >
                        <td
                          style={{
                            padding: "5px 6px",
                            fontWeight: 700,
                            color: isOverall ? "#4338ca" : "#0f172a",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {stripDivNum(card.title)}
                        </td>
                        <td
                          style={{
                            padding: "5px 6px",
                            textAlign: "right",
                            color: accentColor,
                            fontWeight: 700,
                          }}
                        >
                          {formatCount(card.totalCount)}
                        </td>
                        <td
                          style={{
                            padding: "5px 6px",
                            textAlign: "center",
                            color: "#475569",
                          }}
                        >
                          {card.rateLabel || "-"}
                        </td>
                        <td
                          style={{
                            padding: "5px 6px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {topItem
                            ? `${topItem.name} (${formatCount(topItem.count)})`
                            : "-"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}

          {secPage.blocks.map((block, bIdx) => (
            <div
              key={block.key}
              style={{ marginTop: bIdx > 0 ? 14 : 0, marginBottom: 4 }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: 10,
                  fontWeight: 700,
                  color: "#0f172a",
                  marginBottom: 5,
                }}
              >
                <span>
                  {block.heading} — Sources ({block.totalRowsCount})
                </span>
                <span style={{ color: accentColor, fontWeight: 800 }}>
                  Total: {formatCount(block.divTotal)}
                </span>
              </div>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 8.8,
                  tableLayout: "fixed",
                }}
              >
                <thead>
                  <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                    <th
                      style={{
                        padding: "5px 4px",
                        textAlign: "center",
                        width: "6%",
                      }}
                    >
                      #
                    </th>
                    <th
                      style={{
                        padding: "5px 5px",
                        textAlign: "left",
                        width: "17%",
                      }}
                    >
                      Lead Source
                    </th>
                    <th
                      style={{
                        padding: "5px 5px",
                        textAlign: "left",
                        width: "53%",
                      }}
                    >
                      Sub-Source Breakdown
                    </th>
                    <th
                      style={{
                        padding: "5px 4px",
                        textAlign: "center",
                        width: "11%",
                      }}
                    >
                      Share
                    </th>
                    <th
                      style={{
                        padding: "5px 5px",
                        textAlign: "right",
                        width: "13%",
                      }}
                    >
                      Leads
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {block.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          padding: "12px 8px",
                          textAlign: "center",
                          color: "#94a3b8",
                        }}
                      >
                        No sources recorded for {block.cleanDivName}
                      </td>
                    </tr>
                  ) : (
                    block.rows.map((item, idx) => {
                      const cnt = Math.round(Number(item.count || 0));
                      const sharePct =
                        block.divTotal > 0
                          ? `${((cnt / block.divTotal) * 100).toFixed(1)}%`
                          : "0.0%";
                      const activeSubs = (item.subSources || []).filter(
                        (s) => s.count > 0,
                      );
                      const subsText =
                        activeSubs.length > 0
                          ? activeSubs
                              .map(
                                (s) =>
                                  `${s.name}: ${formatCount(s.count)} (${s.pctOfSource}%)`,
                              )
                              .join(" • ")
                          : "Direct / No Sub-Source";

                      return (
                        <tr
                          key={`${block.key}-${item.id || idx}`}
                          style={{
                            background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                            borderBottom: "1px solid #e2e8f0",
                          }}
                        >
                          <td
                            style={{
                              padding: "4.5px 4px",
                              textAlign: "center",
                              color: "#64748b",
                              fontWeight: 600,
                            }}
                          >
                            {block.startRank + idx}
                          </td>
                          <td
                            style={{
                              padding: "4.5px 5px",
                              fontWeight: 700,
                              color: "#0f172a",
                            }}
                          >
                            {item.name}
                          </td>
                          <td
                            style={{
                              padding: "4.5px 5px",
                              color: "#334155",
                              fontSize: 8.2,
                              lineHeight: 1.35,
                            }}
                          >
                            {subsText}
                          </td>
                          <td
                            style={{
                              padding: "4.5px 4px",
                              textAlign: "center",
                              color: "#475569",
                            }}
                          >
                            {sharePct}
                          </td>
                          <td
                            style={{
                              padding: "4.5px 5px",
                              textAlign: "right",
                              color: accentColor,
                              fontWeight: 700,
                            }}
                          >
                            {formatCount(cnt)}
                          </td>
                        </tr>
                      );
                    })
                  )}

                  {block.showGrandTotal && (
                    <tr
                      style={{
                        background: "#f5f3ff",
                        borderTop: `2px solid ${accentColor}`,
                        fontWeight: 800,
                      }}
                    >
                      <td
                        colSpan={3}
                        style={{ padding: "5.5px 5px", color: "#1e1b4b" }}
                      >
                        {block.cleanDivName} TOTAL ({block.totalRowsCount}{" "}
                        Sources)
                      </td>
                      <td
                        style={{
                          padding: "5.5px 4px",
                          textAlign: "center",
                          color: "#1e1b4b",
                        }}
                      >
                        100.0%
                      </td>
                      <td
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "right",
                          color: accentColor,
                        }}
                      >
                        {formatCount(block.divTotal)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </div>,
    );
  });

  return pagesList;
};
