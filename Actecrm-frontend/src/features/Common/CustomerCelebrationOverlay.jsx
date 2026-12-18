import React, { useEffect, useRef } from "react";
import { FaTrophy, FaStar, FaCheckCircle, FaRocket } from "react-icons/fa";
import "../Lead/styles.css";

const MOTIVATIONAL_QUOTES = [
  {
    title: "Lead Converted Successfully!",
    subtitle:
      "Great job turning this lead into a customer. Keep the momentum going for the next one!",
  },
  {
    title: "Awesome! Another Admission!",
    subtitle:
      "Your effort just won a new student. Every conversion brings you closer to your target!",
  },
  {
    title: "Great Closing Energy!",
    subtitle:
      "One more lead successfully converted into a customer. Keep up the winning streak!",
  },
  {
    title: "Well Done! New Customer Added!",
    subtitle:
      "Consistency turns prospects into success stories. Ready for the next conversion!",
  },
];

const CONFETTI_COLORS = [
  "#5b69ca",
  "#4f46e5",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#eab308",
];

export default function CustomerCelebrationOverlay({
  open,
  onClose,
  customerName = "",
  courseName = "",
  amount = null,
}) {
  const canvasRef = useRef(null);
  const quoteRef = useRef(MOTIVATIONAL_QUOTES[0]);

  if (open) {
    const idx = Math.floor(Date.now() / 1000) % MOTIVATIONAL_QUOTES.length;
    quoteRef.current = MOTIVATIONAL_QUOTES[idx];
  }

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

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

    const particles = [];

    const spawnBurst = (
      originX,
      originY,
      angleCenter,
      spread,
      count,
      minSpeed = 8,
      maxSpeed = 20,
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = angleCenter + (Math.random() - 0.5) * spread;
        const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
        const shapes = ["rect", "circle", "ribbon"];
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - Math.random() * 3.5,
          size: 5.5 + Math.random() * 6.5,
          color:
            CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.2,
          tilt: Math.random() * Math.PI,
          tiltSpeed: 0.05 + Math.random() * 0.07,
          gravity: 0.15 + Math.random() * 0.07,
          drag: 0.988,
          opacity: 1,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
        });
      }
    };

    const spawnSideCannons = (countPerSide) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      spawnBurst(
        w * 0.05,
        h * 0.88,
        -Math.PI / 3.2,
        0.95,
        countPerSide,
        10,
        22,
      );
      spawnBurst(
        w * 0.95,
        h * 0.88,
        (-2.2 * Math.PI) / 3.2,
        0.95,
        countPerSide,
        10,
        22,
      );
    };

    const w = window.innerWidth;
    const h = window.innerHeight;

    // Balanced initial left & right cannons + center burst
    spawnSideCannons(75);
    spawnBurst(w * 0.5, h * 0.42, -Math.PI / 2, Math.PI * 2, 45, 6, 15);

    // Moderate multi-wave left & right follow-up bursts
    const timeouts = [
      setTimeout(() => {
        spawnSideCannons(55);
        spawnBurst(w * 0.04, h * 0.55, -Math.PI / 5, 0.8, 25, 9, 18);
        spawnBurst(w * 0.96, h * 0.55, (-4 * Math.PI) / 5, 0.8, 25, 9, 18);
      }, 380),
      setTimeout(() => {
        spawnSideCannons(45);
      }, 850),
      setTimeout(() => {
        spawnSideCannons(35);
      }, 1350),
    ];

    const render = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.tilt += p.tiltSpeed;

        if (p.y > window.innerHeight * 0.86) {
          p.opacity -= 0.01;
        }

        if (p.opacity <= 0 || p.y > window.innerHeight + 50) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        const scaleY = Math.cos(p.tilt);
        ctx.scale(1, Math.abs(scaleY) < 0.2 ? 0.2 : scaleY);

        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "ribbon") {
          ctx.fillRect(
            -p.size * 0.9,
            -p.size * 0.22,
            p.size * 1.8,
            p.size * 0.44,
          );
        } else {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.7);
        }
        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      timeouts.forEach(clearTimeout);
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", resize);
    };
  }, [open]);

  if (!open) return null;

  const formattedAmount =
    amount !== null &&
    amount !== undefined &&
    amount !== "" &&
    !isNaN(Number(amount))
      ? `₹${Number(amount).toLocaleString("en-IN")}`
      : null;

  return (
    <div onClick={onClose} className="celeb_backdrop">
      <canvas ref={canvasRef} className="celeb_canvas" />

      <div onClick={(e) => e.stopPropagation()} className="celeb_card">
        <div className="celeb_top_bar" />

        <div className="celeb_badge">
          <FaCheckCircle size={13} />
          <span>+1 New Customer</span>
          <span className="celeb_badge_shimmer" />
        </div>

        <div className="celeb_emblem_wrap">
          <div className="celeb_pulse_ring_outer" />
          <div className="celeb_pulse_ring_inner" />
          <div className="celeb_trophy_circle">
            <FaTrophy size={34} color="#fde047" />
          </div>

          <FaStar size={14} color="#f59e0b" className="celeb_star_1" />
          <FaStar size={11} color="#10b981" className="celeb_star_2" />
          <FaStar size={10} color="#6366f1" className="celeb_star_3" />
        </div>

        <h2 className="celeb_title">{quoteRef.current.title}</h2>
        <p className="celeb_subtitle">{quoteRef.current.subtitle}</p>

        {(customerName || courseName || formattedAmount) && (
          <div className="celeb_summary_box">
            <div style={{ minWidth: 0 }}>
              {customerName && (
                <div className="celeb_customer_name">{customerName}</div>
              )}
              {courseName && (
                <div className="celeb_course_name">{courseName}</div>
              )}
            </div>
            {formattedAmount && (
              <div className="celeb_amount_pill">{formattedAmount}</div>
            )}
          </div>
        )}

        <button type="button" onClick={onClose} className="celeb_cta_btn">
          <FaRocket size={14} />
          <span>Awesome, Keep Going!</span>
        </button>
      </div>
    </div>
  );
}
