import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "antd";
import { FiArrowRight, FiKey, FiShield } from "react-icons/fi";
import Logo from "../../assets/acte-logo.png";
import { getPublicPaperByCode } from "../ApiService/action";
import { CommonMessage } from "../Common/CommonMessage";
import CommonInputField from "../Common/CommonInputField";
import OnlineTestRunner from "./OnlineTestRunner";
import "./OnlineTest.css";

export default function CandidateTestPage() {
  const { testCode } = useParams();
  const navigate = useNavigate();

  const [enteredCode, setEnteredCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [checking, setChecking] = useState(false);

  if (testCode) {
    return (
      <OnlineTestRunner
        testCode={testCode}
        participantType="candidate"
        embedded={false}
      />
    );
  }

  const handleProceed = async (e) => {
    e && e.preventDefault();
    const cleaned = enteredCode.trim().toUpperCase();
    if (!cleaned) {
      setCodeError(" is required");
      CommonMessage("warning", "Please enter the Test Code shared by HR");
      return;
    }

    setCodeError("");
    setChecking(true);
    try {
      const res = await getPublicPaperByCode(cleaned);
      const paper = res?.data?.data;
      if (!paper || paper.status !== "published") {
        CommonMessage(
          "error",
          "This assessment is not currently active. Please check with HR.",
        );
        return;
      }
      if (paper.audience_type === "crm_user") {
        CommonMessage(
          "error",
          "This assessment is restricted to internal CRM users.",
        );
        return;
      }
      navigate(`/online-test/${paper.test_code}`);
    } catch (err) {
      CommonMessage(
        "error",
        err?.response?.data?.message ||
          "Invalid Test Code. Please verify the code shared by your coordinator.",
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="ot-public-wrapper"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 480,
          background: "#ffffff",
          borderRadius: 20,
          border: "1px solid #e8eef5",
          boxShadow: "0 16px 44px rgba(15, 23, 42, 0.08)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: 4,
            background: "linear-gradient(90deg, #0d1c40 0%, #5b69ca 100%)",
          }}
        />

        <form onSubmit={handleProceed} style={{ padding: "32px 28px 28px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              marginBottom: 24,
            }}
          >
            <img
              src={Logo}
              alt="ACTE Logo"
              style={{ height: 36, marginBottom: 16 }}
            />
            <h2
              style={{
                margin: "0 0 6px",
                fontSize: 20,
                fontWeight: 700,
                color: "#0f172a",
                letterSpacing: "-0.3px",
              }}
            >
              ACTE Online Assessment Portal
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: 13,
                color: "#64748b",
                lineHeight: 1.55,
              }}
            >
              Enter the unique <b>Test Code</b> shared by your HR / Interview
              coordinator, or open the direct link sent to you.
            </p>
          </div>

          <div style={{ marginBottom: 18 }}>
            <CommonInputField
              label="Assessment Test Code"
              required
              placeholder="e.g., TEST-QYVH7SEZE"
              disableAutoCapitalize={true}
              startAdornment={
                <FiKey color="#5b69ca" style={{ marginRight: 8 }} />
              }
              value={enteredCode}
              error={codeError}
              onChange={(e) => {
                setEnteredCode(e.target.value);
                if (codeError && e.target.value.trim()) setCodeError("");
              }}
            />
          </div>

          <Button
            type="primary"
            htmlType="submit"
            block
            size="large"
            loading={checking}
            className="ot-btn-primary"
            style={{ height: 42, fontSize: 13.5 }}
          >
            Continue to Assessment <FiArrowRight style={{ marginLeft: 6 }} />
          </Button>

          <div
            style={{
              marginTop: 18,
              background: "#f8fafc",
              border: "1px solid #eef2f7",
              borderRadius: 10,
              padding: "10px 12px",
              display: "flex",
              alignItems: "center",
              gap: 9,
              fontSize: 12,
              color: "#475569",
            }}
          >
            <FiShield color="#5b69ca" size={16} style={{ flexShrink: 0 }} />
            <span>
              Assessments are private and accessible only via your assigned test
              code or direct invitation link.
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}
