export const MODEL_NAME = "Xenova/all-MiniLM-L6-v2";

let extractorPromise = null;

async function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const { pipeline } = await import("@huggingface/transformers");
      return await pipeline("feature-extraction", MODEL_NAME);
    })().catch((err) => {
      extractorPromise = null;
      throw err;
    });
  }
  return extractorPromise;
}

export async function generateEmbeddings(texts) {
  if (!Array.isArray(texts) || texts.length === 0) {
    throw new Error("Expected a non-empty array of texts");
  }

  if (texts.some((text) => typeof text !== "string" || !text.trim())) {
    throw new Error("All inputs must be non-empty strings");
  }

  const extractor = await getExtractor();

  const output = await extractor(texts, {
    pooling: "mean",
    normalize: true,
  });

  return output.tolist();
}
