import React, { useEffect, useRef, useState } from "react";
import { FaCheckCircle, FaWallet, FaUniversity, FaStar } from "react-icons/fa";
import "../Lead/styles.css";

const COLLECTION_QUOTES = [
  {
    title: "Payment Collected!",
    subtitle:
      "Great follow-up! Timely fee collections keep revenue flowing strong.",
  },
  {
    title: "Due Amount Received!",
    subtitle:
      "Consistent follow-ups turn pending dues into steady growth. Keep it up!",
  },
  {
    title: "Revenue Unlocked!",
    subtitle:
      "Every rupee collected counts. Strong persistence on the follow-up!",
  },
  {
    title: "Great Collection Effort!",
    subtitle:
      "Smooth follow-through! One step closer to clearing all pending dues.",
  },
];

export default function PaymentCollectionCelebration({
  open,
  onClose,
  customerName = "",
  collectedAmount = 0,
  remainingBalance = null,
}) {
  const canvasRef = useRef(null);
  const quoteRef = useRef(COLLECTION_QUOTES[0]);
  const [displayAmount, setDisplayAmount] = useState(0);

  if (open) {
    const idx = Math.floor(Date.now() / 1000) % COLLECTION_QUOTES.length;
    quoteRef.current = COLLECTION_QUOTES[idx];
  }

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  // Smooth count-up synchronized with coins/notes landing in the pocket
  useEffect(() => {
    if (!open) {
      setDisplayAmount(0);
      return;
    }
    const target = Math.max(0, Number(collectedAmount) || 0);
    if (target === 0) {
      setDisplayAmount(0);
      return;
    }

    let rafId;
    const duration = 950;
    const startTime = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayAmount(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [open, collectedAmount]);

  // Subtle ambient gold/emerald stardust shimmer around the card
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId;
    const dpr = window.devicePixelRatio || 1;

    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const sparkles = Array.from({ length: 34 }, () => ({
      x: window.innerWidth * (0.25 + Math.random() * 0.5),
      y: window.innerHeight * (0.25 + Math.random() * 0.5),
      r: 1.5 + Math.random() * 2.5,
      vy: -0.35 - Math.random() * 0.55,
      vx: (Math.random() - 0.5) * 0.35,
      alpha: Math.random() * 0.65 + 0.25,
      color: Math.random() > 0.45 ? "#fde047" : "#34d399",
    }));

    const render = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const s of sparkles) {
        s.x += s.vx;
        s.y += s.vy;
        s.alpha -= 0.004;
        if (s.alpha <= 0) {
          s.x = window.innerWidth * (0.3 + Math.random() * 0.4);
          s.y = window.innerHeight * (0.55 + Math.random() * 0.2);
          s.alpha = 0.7;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", resize);
    };
  }, [open]);

  if (!open) return null;

  const hasRemaining =
    remainingBalance !== null &&
    remainingBalance !== undefined &&
    !isNaN(Number(remainingBalance));
  const isCleared = hasRemaining && Number(remainingBalance) <= 0;

  return (
    <div onClick={onClose} className="celeb_backdrop">
      <canvas ref={canvasRef} className="celeb_canvas" />

      <div onClick={(e) => e.stopPropagation()} className="pay_celeb_card">
        <div className="pay_celeb_top_bar" />

        <div className="pay_celeb_badge">
          <FaCheckCircle size={12} />
          <span>Payment Collected</span>
          <span className="celeb_badge_shimmer" />
        </div>

        {/* Money-into-Bank/Wallet Pocket Animation Stage */}
        <div className="pay_pocket_stage">
          <div className="pay_pocket_glow" />

          <FaStar size={12} color="#f59e0b" className="celeb_star_1" />
          <FaStar size={10} color="#10b981" className="celeb_star_2" />

          <div className="pay_pocket_assembly">
            {/* Back of wallet/vault */}
            <div className="pay_pocket_back">
              <div className="pay_pocket_slot_shadow" />
            </div>

            {/* Flying currency notes & gold coins clipping cleanly into the slot */}
            <div className="pay_pocket_money_layer">
              <div className="pay_fly_note n1">₹</div>
              <div className="pay_fly_note n2">₹</div>
              <div className="pay_fly_note n3">₹</div>
              <div className="pay_fly_note n4">₹</div>
              <div className="pay_fly_coin c1">₹</div>
              <div className="pay_fly_coin c2">₹</div>
              <div className="pay_fly_coin c3">₹</div>
              <div className="pay_fly_coin c4">₹</div>
              <div className="pay_fly_coin c5">₹</div>
              <div className="pay_fly_coin c6">₹</div>
            </div>

            {/* Front pocket flap */}
            <div className="pay_pocket_front">
              <div className="pay_pocket_stitch" />
              <div className="pay_pocket_emblem">
                <FaUniversity size={14} />
              </div>
            </div>

            {/* Top closing flap that snaps shut after all money lands inside */}
            <div className="pay_pocket_flap">
              <div className="pay_pocket_clasp" />
            </div>

            <div className="pay_pocket_check">
              <FaCheckCircle size={20} />
            </div>
          </div>
        </div>

        <div className="pay_celeb_amount_hero">
          ₹{Number(displayAmount || 0).toLocaleString("en-IN")}
        </div>

        <h2 className="celeb_title">{quoteRef.current.title}</h2>
        <p className="celeb_subtitle">{quoteRef.current.subtitle}</p>

        {(customerName || hasRemaining) && (
          <div className="pay_celeb_meta_row">
            <div style={{ minWidth: 0 }}>
              {customerName && (
                <div className="celeb_customer_name">{customerName}</div>
              )}
              <div className="celeb_course_name">Due Payment Received</div>
            </div>
            {hasRemaining && (
              <div
                className={`pay_celeb_balance_pill ${isCleared ? "cleared" : ""}`}
              >
                {isCleared
                  ? "Fully Paid!"
                  : `Bal: ₹${Number(remainingBalance).toLocaleString("en-IN")}`}
              </div>
            )}
          </div>
        )}

        <button type="button" onClick={onClose} className="pay_celeb_cta_btn">
          <FaWallet size={14} />
          <span>Awesome, Keep Going!</span>
        </button>
      </div>
    </div>
  );
}
