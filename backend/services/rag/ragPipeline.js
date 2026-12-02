import { normalizeText } from './textPreprocessor.js'
import { chunkText } from './chunker.js';
import { extractMetadata } from './metadataExtractor.js';
import { generateEmbeddings } from './embeddingService.js';

export async function processDocument(document){
	const normalized = normalizeText(document);
	
	const chunks = await chunkText(normalized);

	const metadata = extractMetadata(
		chunks,
		document.id,
		document.version
	);

	const embeddings = await generateEmbeddings(chunks);

	return metadata.map((chunk, index) => ({
		...chunk,
		embedding: embeddings[index]
	}));
}
