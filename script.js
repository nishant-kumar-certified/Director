"use strict";

const sourceText = document.querySelector("#sourceText");
const convertedText = document.querySelector("#convertedText");
const sourceCount = document.querySelector("#sourceCount");
const outputCount = document.querySelector("#outputCount");
const statusMessage = document.querySelector("#statusMessage");
const pdfInput = document.querySelector("#pdfInput");

const consonants = new Map(Object.entries({
  "क": "d", "ख": "[k", "ग": "x", "घ": "?k", "ङ": "³",
  "च": "p", "छ": "N", "ज": "t", "झ": ">", "ञ": "¥",
  "ट": "V", "ठ": "B", "ड": "M", "ढ": "<", "ण": ".k",
  "त": "r", "थ": "F", "द": "n", "ध": "/k", "न": "u",
  "प": "i", "फ": "Q", "ब": "c", "भ": "Hk", "म": "e",
  "य": ";", "र": "j", "ल": "y", "व": "o", "श": "'k",
  "ष": "\"k", "स": "l", "ह": "g", "ळ": "Gk",
  "क़": "d+", "ख़": "[k+", "ग़": "x+", "ज़": "t+", "ड़": "M+", "ढ़": "<+",
  "फ़": "Q+", "ऱ": "j+"
}));

const independentVowels = new Map(Object.entries({
  "अ": "v", "आ": "vk", "इ": "b", "ई": "bZ", "उ": "m", "ऊ": "Å",
  "ऋ": "_", "ए": ",", "ऐ": ",s", "ओ": "vks", "औ": "vkS"
}));

const vowelSigns = new Map(Object.entries({
  "ा": "k", "ि": "f", "ी": "h", "ु": "q", "ू": "w", "ृ": "`",
  "ॄ": "``", "े": "s", "ै": "S", "ो": "ks", "ौ": "kS"
}));

const marks = new Map(Object.entries({
  "ं": "a", "ँ": "W", "ः": "%", "़": "+", "्": "~",
  "।": "A", "॥": "AA"
}));

const sample = "हिन्दी भाषा हमारी पहचान है। यह एक सुंदर भाषा है।";
const virama = "्";
const joiners = new Set(["\u200c", "\u200d"]);

function isConsonant(character) {
  return consonants.has(character);
}

function convertToKrutiDev(text) {
  const chars = Array.from(text.normalize("NFC"));
  let output = "";

  for (let index = 0; index < chars.length;) {
    const character = chars[index];

    if (isConsonant(character)) {
      let cluster = consonants.get(character);
      index += 1;

      while (chars[index] === virama) {
        cluster += marks.get(virama);
        index += 1;
        if (isConsonant(chars[index])) {
          cluster += consonants.get(chars[index]);
          index += 1;
        } else {
          break;
        }
      }

      const sign = vowelSigns.get(chars[index]);
      if (sign) {
        output += chars[index] === "ि" ? sign + cluster : cluster + sign;
        index += 1;
      } else {
        output += cluster;
      }
      continue;
    }

    if (independentVowels.has(character)) {
      output += independentVowels.get(character);
    } else if (marks.has(character)) {
      output += marks.get(character);
    } else if (!joiners.has(character)) {
      output += character;
    }
    index += 1;
  }

  return output;
}

function updateOutput() {
  convertedText.value = convertToKrutiDev(sourceText.value);
  sourceCount.textContent = `${sourceText.value.length.toLocaleString()} characters`;
  outputCount.textContent = `${convertedText.value.length.toLocaleString()} characters`;
}

function setStatus(message, isError = false) {
  statusMessage.classList.toggle("error", isError);
  statusMessage.lastElementChild.textContent = message;
}

sourceText.addEventListener("input", updateOutput);

document.querySelector("#sampleButton").addEventListener("click", () => {
  sourceText.value = sample;
  updateOutput();
  sourceText.focus();
});

document.querySelector("#clearButton").addEventListener("click", () => {
  sourceText.value = "";
  pdfInput.value = "";
  updateOutput();
  setStatus("PDFs are read on your device. Scanned/image-only PDFs need OCR before their text can be converted.");
  sourceText.focus();
});

document.querySelector("#copyButton").addEventListener("click", async (event) => {
  if (!convertedText.value) {
    setStatus("Add or paste Hindi text first, then copy your converted result.", true);
    return;
  }

  try {
    await navigator.clipboard.writeText(convertedText.value);
    event.currentTarget.textContent = "COPIED ✓";
    window.setTimeout(() => { event.currentTarget.textContent = "COPY ↗"; }, 1600);
    setStatus("Converted text copied to your clipboard.");
  } catch (error) {
    convertedText.focus();
    convertedText.select();
    setStatus("Clipboard access was unavailable. The converted text is selected so you can copy it manually.", true);
  }
});

pdfInput.addEventListener("change", async () => {
  const file = pdfInput.files?.[0];
  if (!file) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    setStatus("Please choose a PDF file.", true);
    pdfInput.value = "";
    return;
  }

  try {
    if (!window.pdfjsLib) throw new Error("PDF reader did not load. Check your internet connection and try again.");
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    setStatus(`Reading ${file.name} on this device…`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const pdf = await window.pdfjsLib.getDocument({ data: bytes }).promise;
    const pages = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => item.str).join(" "));
    }

    const extracted = pages.join("\n").trim();
    if (!extracted) {
      setStatus("No selectable text was found. This may be a scanned PDF; run OCR on it first.", true);
      return;
    }

    sourceText.value = extracted;
    updateOutput();
    setStatus(`Text extracted from ${file.name} (${pdf.numPages} ${pdf.numPages === 1 ? "page" : "pages"}). Review it before downloading.`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "The PDF could not be read.", true);
  }
});

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getConvertedTextOrNotify() {
  if (convertedText.value) return convertedText.value;
  setStatus("Add or paste Hindi text before downloading a converted file.", true);
  return null;
}

document.querySelector("#wordButton").addEventListener("click", () => {
  const text = getConvertedTextOrNotify();
  if (text === null) return;
  const safeText = text.replace(/[&<>"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;"
  })[character]);
  const documentHtml = `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:"Kruti Dev 013",sans-serif;font-size:14pt;white-space:pre-wrap}</style></head><body>${safeText}</body></html>`;
  downloadBlob(new Blob(["\ufeff", documentHtml], { type: "application/msword;charset=utf-8" }), "mangal-to-krutidev013.doc");
  setStatus("Word-compatible .doc file downloaded. Open it with Kruti Dev 013 installed for Hindi display.");
});

document.querySelector("#pdfButton").addEventListener("click", async () => {
  const text = getConvertedTextOrNotify();
  if (text === null) return;

  try {
    if (!window.jspdf?.jsPDF) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
        script.onload = resolve;
        script.onerror = () => reject(new Error("PDF export could not load. Check your internet connection and try again."));
        document.head.append(script);
      });
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF();
    const margin = 15;
    const lineHeight = 7;
    const maxY = pdf.internal.pageSize.getHeight() - margin;
    let y = margin;
    pdf.setFont("courier", "normal");
    pdf.setFontSize(11);

    for (const paragraph of text.split("\n")) {
      const lines = pdf.splitTextToSize(paragraph || " ", pdf.internal.pageSize.getWidth() - margin * 2);
      for (const line of lines) {
        if (y + lineHeight > maxY) {
          pdf.addPage();
          y = margin;
        }
        pdf.text(line, margin, y);
        y += lineHeight;
      }
    }
    pdf.save("mangal-to-krutidev013.pdf");
    setStatus("PDF downloaded. To display the text as Hindi, use a PDF workflow with Kruti Dev 013 installed.");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "The PDF could not be created.", true);
  }
});

updateOutput();
