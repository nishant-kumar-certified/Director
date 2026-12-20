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
    if (navigator.clipboard?.write && window.ClipboardItem) {
      const html = `<div style="font-family:'Kruti Dev 010',Mangal,sans-serif;font-size:18pt;white-space:pre-wrap">${escapeHtml(convertedText.value)}</div>`;
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([convertedText.value], { type: "text/plain" })
        })
      ]);
    } else {
      await navigator.clipboard.writeText(convertedText.value);
    }
    event.currentTarget.textContent = "COPIED ✓";
    window.setTimeout(() => { event.currentTarget.textContent = "COPY ↗"; }, 1600);
    setStatus("Copied with Kruti Dev 010 formatting. The receiving app/device also needs the Kruti Dev 010 font to display Hindi.");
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

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;"
  })[character]);
}

function createFormattedDocument(text) {
  const content = escapeHtml(text);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Kruti Dev 010 - Converted document</title>
  <style>
    @page { size: A4; margin: 18mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; background: #dcecff; color: #172f4f; font: 14px Tahoma, Verdana, sans-serif; }
    .window { max-width: 760px; margin: 0 auto; border: 1px solid #174a88; background: #ece9d8; box-shadow: 3px 4px 12px #174a8840; }
    .titlebar { padding: 11px 15px; color: white; font-weight: bold; text-shadow: 1px 1px #164c98; background: linear-gradient(#3d92f5 0%, #1769d2 8%, #0755c9 48%, #0c65d8 52%, #2c83ee 100%); }
    .titlebar small { float: right; font-weight: normal; }
    .content { min-height: 240px; padding: 24px; border: 1px solid white; background: white; color: #111; font: 18pt/1.65 "Kruti Dev 010", Mangal, sans-serif; white-space: pre-wrap; overflow-wrap: anywhere; }
    .footer { padding: 8px 12px; color: #315981; border-top: 1px solid #9db8d3; background: #eaf2fa; font-size: 10px; }
    @media print {
      body { padding: 0; background: white; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .window { max-width: none; box-shadow: none; }
      .content { min-height: 0; }
    }
  </style>
</head>
<body>
  <main class="window">
    <header class="titlebar">Kruti Dev 010 - Converted document <small>Windows XP</small></header>
    <section class="content">${content}</section>
    <footer class="footer">Best viewed with the Kruti Dev 010 font installed.</footer>
  </main>
</body>
</html>`;
}

document.querySelector("#wordButton").addEventListener("click", () => {
  const text = getConvertedTextOrNotify();
  if (text === null) return;
  downloadBlob(new Blob(["\ufeff", createFormattedDocument(text)], { type: "application/msword;charset=utf-8" }), "mangal-to-krutidev010.doc");
  setStatus("Formatted Word-compatible file downloaded. The Kruti Dev 010 font must be installed wherever it is opened.");
});

document.querySelector("#pdfButton").addEventListener("click", () => {
  const text = getConvertedTextOrNotify();
  if (text === null) return;

  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    setStatus("Allow pop-ups for this page to print or save a formatted PDF.", true);
    return;
  }
  printWindow.document.open();
  printWindow.document.write(createFormattedDocument(text));
  printWindow.document.close();
  printWindow.document.title = "mangal-to-krutidev010";
  window.setTimeout(() => {
    if (!printWindow.closed) {
      printWindow.focus();
      printWindow.print();
    }
  }, 300);
  setStatus("Print window opened. Choose “Save as PDF”; the document uses Kruti Dev 010 formatting and a Windows XP-style design.");
});

updateOutput();
