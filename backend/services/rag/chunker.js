import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

const splitter = new RecursiveCharacterTextSplitter({
	chunkSize: 1000,
	chunkOverlap: 150,
	separators: [
		"\n\n",
		"\n",
		".",
		" ",
		""
	]
});

export async function chunkText(text){
	return await splitter.splitText(text);
}
