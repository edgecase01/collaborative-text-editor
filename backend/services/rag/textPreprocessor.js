export function normalizeText(text) {
  if (typeof text !== "string") {
    throw new TypeError("Document content must be a string");
  }

  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function segmentText(text) {
  if (typeof text !== "string") {
    throw new TypeError("Document content must be a string");
  }

  const paragraphs = text
    .split(/\n\s*\n/)
    .map((para) => para.trim())
    .filter((para) => para.length > 0);

  return paragraphs.map((content, index) => ({
    paragraphIndex: index,
    content,
  }));
}
