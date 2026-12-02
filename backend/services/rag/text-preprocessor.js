export function segmentText(input){
    if(typeof input !== "string"){
        throw new TypeError("Document content should be string");
    }

    const paras = input.split(/\n\s*\n/)
                       .map(para => para.trim())
                       .filter(para => para.length > 0);

    return paras.map((content, index) => ({
        paragraphIndex: index,
        content
    }));
}