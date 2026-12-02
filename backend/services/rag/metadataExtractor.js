import crypto from 'crypto';

export function generateContentHash(content){
    return crypto
        .createHash("sha256")
        .update(content, "utf8")
        .digest("hex")
}

export function extractMetadata(chunks, documentId, documentVersion){
    return chunks.map((content, index) => ({
        documentId,
        chunkIndex: index,
        content,
        contentHash: generateContentHash(content),
        documentVersion
    }));
}