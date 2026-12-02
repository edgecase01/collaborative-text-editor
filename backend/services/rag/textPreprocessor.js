export function normalizeText(text){
    if(typeof text !== "string"){
        throw new TypeError("Document content must be a string");
    }

    return text.replace(/\r\n?/g, "\n")
               .replace(/[\n]{2,}/g, "\n")
               .split("\n")
               .map(line => line.trim())
               .join("\n")
               .replace(/[ \t]+/g, " ")
               .trim();
}

export function segmentText(text){
    if(typeof text !== "string"){
        throw new TypeError("Document content must be a string");
    }

    const paragraphs = text.split(/\n\s*\n/)
                           .map(paras => paras.trim())
                           .filter(paras => paras.length > 0);

    return paragraphs.map((content, index) => ({
        paragraphIndex: index,
        content
    }));
}