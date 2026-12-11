import html2canvas from "html2canvas";
import jsPDF from "jspdf";

/**
 * Loads an image once and downscales it to a compact PNG data URL so multi-page
 * PDF captures do not re-fetch or decode large source images on every page.
 */
const loadResizedLogoDataUrl = (url, maxDim = 160) =>
  new Promise((resolve) => {
    if (!url) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = img.naturalWidth || maxDim;
        const h = img.naturalHeight || maxDim;
        const ratio = Math.min(maxDim / w, maxDim / h, 1);
        const tw = Math.max(1, Math.round(w * ratio));
        const th = Math.max(1, Math.round(h * ratio));
        const canvas = document.createElement("canvas");
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, tw, th);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

/**
 * Renders `.accounts_pdf_page` elements inside an isolated offscreen iframe
 * at 2x HD resolution with high-quality JPEG encoding, avoiding full-app DOM
 * cloning and slow per-page PNG re-compression.
 */
export const exportReportPagesToPdf = async ({
  rootEl,
  filename,
  logoPath = "/crm.png",
  onProgress,
}) => {
  if (!rootEl) return false;
  const pages = rootEl.querySelectorAll(".accounts_pdf_page");
  if (!pages.length) return false;

  const logoDataUrl = await loadResizedLogoDataUrl(logoPath, 160);

  const iframe = document.createElement("iframe");
  iframe.style.cssText =
    "position:fixed;left:-99999px;top:0;width:800px;height:1130px;border:0;pointer-events:none;z-index:-1;";
  document.body.appendChild(iframe);

  try {
    const fontLinksHtml = Array.from(
      document.head.querySelectorAll('link[rel="stylesheet"]'),
    )
      .filter((el) => (el.href || "").includes("fonts"))
      .map((el) => `<link rel="stylesheet" href="${el.href}" />`)
      .join("");
    const fallbackPoppinsLink = fontLinksHtml
      ? ""
      : '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" />';

    const iDoc = iframe.contentDocument;
    iDoc.open();
    iDoc.write(
      `<!DOCTYPE html><html><head>${fontLinksHtml}${fallbackPoppinsLink}<style>*,*::before,*::after{box-sizing:border-box;font-family:'Poppins',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;}html,body{margin:0;padding:0;background:#ffffff;font-family:'Poppins',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;}table{border-collapse:collapse;}</style></head><body></body></html>`,
    );
    iDoc.close();

    // Wait for font stylesheets in the iframe to parse before loading/capturing Poppins
    const styleLinks = Array.from(iDoc.querySelectorAll('link[rel="stylesheet"]'));
    await Promise.all(
      styleLinks.map((lnk) =>
        lnk.sheet
          ? Promise.resolve()
          : new Promise((res) => {
              lnk.addEventListener("load", res, { once: true });
              lnk.addEventListener("error", res, { once: true });
            }),
      ),
    );

    // Ensure Poppins font weights are loaded inside the isolated iframe before capturing
    if (iDoc.fonts) {
      await Promise.allSettled([
        iDoc.fonts.load("400 12px Poppins"),
        iDoc.fonts.load("500 12px Poppins"),
        iDoc.fonts.load("600 12px Poppins"),
        iDoc.fonts.load("700 12px Poppins"),
        iDoc.fonts.load("800 12px Poppins"),
      ]);
      await iDoc.fonts.ready;
    }

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "pt",
      format: "a4",
      compress: true,
    });
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();

    for (let i = 0; i < pages.length; i++) {
      if (onProgress) onProgress(i + 1, pages.length);

      const clone = iDoc.importNode(pages[i], true);
      if (logoDataUrl) {
        clone.querySelectorAll("img").forEach((imgEl) => {
          const rawSrc = imgEl.getAttribute("src") || "";
          if (!rawSrc.startsWith("data:")) {
            imgEl.setAttribute("src", logoDataUrl);
          }
        });
      }
      iDoc.body.replaceChildren(clone);

      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: false,
        logging: false,
        backgroundColor: "#ffffff",
        width: 800,
        height: 1130,
        windowWidth: 800,
        windowHeight: 1130,
        removeContainer: true,
      });

      const imgData = canvas.toDataURL("image/jpeg", 0.96);
      if (i > 0) pdf.addPage("a4", "portrait");
      pdf.addImage(imgData, "JPEG", 0, 0, pdfW, pdfH);

      if (i % 4 === 3) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    pdf.save(filename);
    return true;
  } finally {
    iframe.remove();
  }
};
