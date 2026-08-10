import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

const OPTIONS = {
  pixelRatio: 2,
  backgroundColor: "#05070f",
  cacheBust: true,
};

function download(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}

function safeName(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "chaveamento"
  );
}

export async function exportPng(node: HTMLElement, name: string) {
  const dataUrl = await toPng(node, OPTIONS);
  download(dataUrl, `${safeName(name)}.png`);
}

export async function exportPdf(node: HTMLElement, name: string) {
  const dataUrl = await toPng(node, OPTIONS);
  const image = new Image();
  image.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Falha ao renderizar a imagem."));
  });

  const landscape = image.width >= image.height;
  const pdf = new jsPDF({
    orientation: landscape ? "landscape" : "portrait",
    unit: "pt",
    format: "a4",
  });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const scale = Math.min((pageW - margin * 2) / image.width, (pageH - margin * 2) / image.height);
  const w = image.width * scale;
  const h = image.height * scale;

  pdf.setFillColor(5, 7, 15);
  pdf.rect(0, 0, pageW, pageH, "F");
  pdf.addImage(dataUrl, "PNG", (pageW - w) / 2, (pageH - h) / 2, w, h);
  pdf.save(`${safeName(name)}.pdf`);
}
