import React from "react";
import { Skeleton } from "antd";

const KPI_THEMES = [
  "ot-theme-indigo",
  "ot-theme-sky",
  "ot-theme-amber",
  "ot-theme-emerald",
];

/**
 * KPI summary skeleton matching `.ot-stats-grid`.
 */
export function StatsGridSkeleton({ count = 4 }) {
  return (
    <div className="ot-stats-grid">
      {KPI_THEMES.slice(0, count).map((theme) => (
        <div key={theme} className={`ot-kpi-card ${theme}`}>
          <div className="ot-kpi-top">
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <Skeleton.Input
                active
                size="small"
                style={{ width: 110, height: 13, minWidth: 110 }}
              />
              <Skeleton.Input
                active
                style={{ width: 56, height: 28, minWidth: 56 }}
              />
            </div>
            <Skeleton.Avatar
              active
              size={38}
              shape="square"
              style={{ borderRadius: 10 }}
            />
          </div>
          <div className="ot-kpi-bottom" style={{ marginTop: 12 }}>
            <Skeleton.Input
              active
              size="small"
              style={{ width: 78, height: 18, minWidth: 78, borderRadius: 20 }}
            />
            <Skeleton.Input
              active
              size="small"
              style={{ width: 92, height: 14, minWidth: 92 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Grid of assessment card skeletons matching `.ot-test-card`.
 */
export function TestCardsSkeleton({ count = 3 }) {
  return (
    <div className="ot-cards-grid">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="ot-test-card">
          <div>
            <div className="ot-test-card-top">
              <Skeleton.Input
                active
                size="small"
                style={{ width: 112, height: 22, minWidth: 112, borderRadius: 8 }}
              />
              <Skeleton.Input
                active
                size="small"
                style={{ width: 64, height: 22, minWidth: 64, borderRadius: 20 }}
              />
            </div>
            <Skeleton.Input
              active
              style={{ width: "80%", height: 20, marginBottom: 10 }}
            />
            <Skeleton
              active
              title={false}
              paragraph={{ rows: 2, width: ["95%", "65%"] }}
              style={{ marginBottom: 12 }}
            />
            <div className="ot-meta-pills" style={{ marginBottom: 16 }}>
              <Skeleton.Input
                active
                size="small"
                style={{ width: 74, height: 24, minWidth: 74, borderRadius: 8 }}
              />
              <Skeleton.Input
                active
                size="small"
                style={{ width: 82, height: 24, minWidth: 82, borderRadius: 8 }}
              />
              <Skeleton.Input
                active
                size="small"
                style={{ width: 62, height: 24, minWidth: 62, borderRadius: 8 }}
              />
            </div>
          </div>
          <Skeleton.Button
            active
            block
            style={{ height: 40, borderRadius: 10 }}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * Clean table skeleton replacing Ant Table's loading spinner.
 */
export function TableSkeleton({ rows = 5, columns = 6 }) {
  return (
    <div
      style={{
        border: "1px solid #eef2f7",
        borderRadius: 12,
        overflow: "hidden",
        background: "#ffffff",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, minmax(80px, 1fr))`,
          gap: 14,
          padding: "13px 16px",
          background: "#f8fafc",
          borderBottom: "1px solid #eef2f7",
        }}
      >
        {Array.from({ length: columns }).map((_, cIdx) => (
          <Skeleton.Input
            key={cIdx}
            active
            size="small"
            style={{ width: cIdx === 0 ? "80%" : "68%", height: 14, minWidth: 60 }}
          />
        ))}
      </div>

      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${columns}, minmax(80px, 1fr))`,
            gap: 14,
            alignItems: "center",
            padding: "15px 16px",
            borderBottom: rIdx === rows - 1 ? "none" : "1px solid #f1f5f9",
          }}
        >
          {Array.from({ length: columns }).map((__, cIdx) => (
            <Skeleton.Input
              key={cIdx}
              active
              size="small"
              style={{
                width: cIdx === 0 ? "88%" : cIdx === columns - 1 ? "64%" : "76%",
                height: 16,
                minWidth: 54,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Question Paper Builder page skeleton.
 */
export function BuilderSkeleton() {
  return (
    <div className="ot-container">
      <div className="ot-builder-header">
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
          <Skeleton.Avatar
            active
            size={38}
            shape="square"
            style={{ borderRadius: 10, marginTop: 2 }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <Skeleton.Input
                active
                size="small"
                style={{ width: 112, height: 22, minWidth: 112, borderRadius: 8 }}
              />
              <Skeleton.Input
                active
                size="small"
                style={{ width: 78, height: 22, minWidth: 78, borderRadius: 20 }}
              />
            </div>
            <Skeleton.Input
              active
              style={{ width: 290, height: 24, minWidth: 220 }}
            />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[86, 94, 102, 74].map((w, idx) => (
                <Skeleton.Input
                  key={idx}
                  active
                  size="small"
                  style={{ width: w, height: 24, minWidth: w, borderRadius: 8 }}
                />
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Skeleton.Button active style={{ width: 136, height: 36, borderRadius: 10 }} />
          <Skeleton.Button active style={{ width: 124, height: 36, borderRadius: 10 }} />
        </div>
      </div>

      {[1, 2].map((sec) => (
        <div
          key={sec}
          style={{
            background: "#ffffff",
            border: "1px solid #e8eef5",
            borderRadius: 16,
            padding: 20,
            marginBottom: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <Skeleton.Input active style={{ width: 220, height: 22 }} />
            <Skeleton.Button active style={{ width: 120, height: 32, borderRadius: 8 }} />
          </div>
          {[1, 2].map((q) => (
            <div
              key={q}
              style={{
                border: "1px solid #eef2f7",
                borderRadius: 12,
                padding: 16,
                marginBottom: q === 1 ? 12 : 0,
                background: "#fafbfe",
              }}
            >
              <Skeleton active paragraph={{ rows: 2, width: ["88%", "56%"] }} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Attempt Evaluation Drawer skeleton.
 */
export function EvaluationDrawerSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div
        style={{
          background: "linear-gradient(135deg, #f7f8ff 0%, #eef1ff 100%)",
          border: "1px solid #dfe4fb",
          borderRadius: 14,
          padding: 18,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Skeleton.Input active style={{ width: 220, height: 22 }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Skeleton.Input
              active
              size="small"
              style={{ width: 110, height: 18, minWidth: 110 }}
            />
            <Skeleton.Input
              active
              size="small"
              style={{ width: 90, height: 18, minWidth: 90 }}
            />
          </div>
        </div>
        <div
          style={{
            background: "#ffffff",
            borderRadius: 12,
            padding: "10px 16px",
            border: "1px solid #e5e7eb",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <Skeleton.Input active size="small" style={{ width: 72, height: 12, minWidth: 72 }} />
          <Skeleton.Input active style={{ width: 96, height: 24, minWidth: 96 }} />
        </div>
      </div>

      {[1, 2].map((idx) => (
        <div
          key={idx}
          style={{
            background: "#ffffff",
            border: "1px solid #e8eef5",
            borderRadius: 14,
            padding: 18,
          }}
        >
          <Skeleton.Input
            active
            size="small"
            style={{ width: 180, height: 18, marginBottom: 14 }}
          />
          <Skeleton active paragraph={{ rows: 3, width: ["94%", "78%", "60%"] }} />
        </div>
      ))}
    </div>
  );
}

/**
 * Assessment Runner / Welcome page skeleton.
 */
export function TestRunnerSkeleton({ embedded = false }) {
  return (
    <div className={embedded ? "ot-runner-embedded" : "ot-runner-shell"}>
      <div className="ot-runner-topbar">
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <Skeleton.Input
            active
            size="small"
            style={{
              width: 220,
              height: 18,
              background: "rgba(255, 255, 255, 0.14)",
            }}
          />
          <Skeleton.Input
            active
            size="small"
            style={{
              width: 140,
              height: 12,
              background: "rgba(255, 255, 255, 0.1)",
            }}
          />
        </div>
        <Skeleton.Button
          active
          style={{
            width: 112,
            height: 34,
            borderRadius: 10,
            background: "rgba(255, 255, 255, 0.14)",
          }}
        />
      </div>

      <div style={{ maxWidth: 760, width: "100%", margin: "32px auto", padding: "0 16px" }}>
        <div
          style={{
            background: "#ffffff",
            borderRadius: 18,
            border: "1px solid #e8eef5",
            padding: 28,
            boxShadow: "0 10px 30px rgba(15, 23, 42, 0.05)",
          }}
        >
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <Skeleton.Input
              active
              size="small"
              style={{ width: 110, height: 22, minWidth: 110, borderRadius: 8 }}
            />
            <Skeleton.Input
              active
              size="small"
              style={{ width: 76, height: 22, minWidth: 76, borderRadius: 20 }}
            />
          </div>
          <Skeleton.Input active style={{ width: "62%", height: 26, marginBottom: 12 }} />
          <Skeleton
            active
            title={false}
            paragraph={{ rows: 2, width: ["92%", "70%"] }}
            style={{ marginBottom: 20 }}
          />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
              gap: 12,
              marginBottom: 24,
            }}
          >
            {[1, 2, 3, 4].map((box) => (
              <div
                key={box}
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e8eef5",
                  borderRadius: 12,
                  padding: 14,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <Skeleton.Input active size="small" style={{ width: 68, height: 12, minWidth: 68 }} />
                <Skeleton.Input active size="small" style={{ width: 84, height: 18, minWidth: 84 }} />
              </div>
            ))}
          </div>

          <Skeleton
            active
            title={{ width: 160 }}
            paragraph={{ rows: 3, width: ["100%", "90%", "84%"] }}
            style={{ marginBottom: 24 }}
          />
          <Skeleton.Button active block style={{ height: 44, borderRadius: 10 }} />
        </div>
      </div>
    </div>
  );
}
