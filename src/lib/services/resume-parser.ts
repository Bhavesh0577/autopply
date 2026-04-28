// Resume text extraction service
// Extracts raw text from PDF (including LaTeX-generated) and DOCX files
// Uses pdfjs-dist for robust PDF parsing

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  try {
    // Use pdfjs-dist for robust PDF parsing (handles LaTeX, scanned, etc.)
    const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");

    const uint8Array = new Uint8Array(buffer);
    const loadingTask = pdfjsLib.getDocument({
      data: uint8Array,
      useSystemFonts: true,
    });

    const pdf = await loadingTask.promise;
    const textParts: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item: { str?: string }) => item.str || "")
        .join(" ");
      textParts.push(pageText);
    }

    const text = textParts.join("\n\n").trim();

    if (!text || text.length < 20) {
      throw new Error(
        "Could not extract text from PDF. The file may be image-based or corrupted."
      );
    }

    return text;
  } catch (error) {
    console.error("PDF parsing error:", error);
    // If pdfjs fails, try a simple binary text extraction as last resort
    try {
      return extractTextFallback(buffer);
    } catch {
      const msg = error instanceof Error ? error.message : "Unknown error";
      throw new Error(`Failed to parse PDF: ${msg}`);
    }
  }
}

// Fallback: extract readable strings from binary PDF data
function extractTextFallback(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  // Extract text between BT...ET blocks (PDF text objects)
  const textBlocks: string[] = [];
  const btPattern = /BT\s([\s\S]*?)ET/g;
  let match;
  while ((match = btPattern.exec(raw)) !== null) {
    const block = match[1];
    // Extract strings in parentheses (Tj/TJ operators)
    const stringPattern = /\(([^)]*)\)/g;
    let strMatch;
    while ((strMatch = stringPattern.exec(block)) !== null) {
      const decoded = strMatch[1]
        .replace(/\\n/g, "\n")
        .replace(/\\r/g, "")
        .replace(/\\\(/g, "(")
        .replace(/\\\)/g, ")")
        .replace(/\\\\/g, "\\");
      if (decoded.trim()) textBlocks.push(decoded.trim());
    }
  }

  const text = textBlocks.join(" ").trim();
  if (text.length < 20) {
    throw new Error("Could not extract meaningful text from PDF");
  }
  return text;
}

export async function extractTextFromDOCX(buffer: Buffer): Promise<string> {
  try {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value || "";
  } catch (error) {
    console.error("DOCX parsing error:", error);
    throw new Error("Failed to parse DOCX file");
  }
}

export async function extractTextFromFile(
  buffer: Buffer,
  fileType: string
): Promise<string> {
  if (fileType === "pdf") {
    return extractTextFromPDF(buffer);
  } else if (fileType === "docx") {
    return extractTextFromDOCX(buffer);
  }
  throw new Error(`Unsupported file type: ${fileType}`);
}
