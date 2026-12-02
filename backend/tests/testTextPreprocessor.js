import { normalizeText, segmentText } from "../services/rag/textPreprocessor.js";

const input = `
Database Management System

A DBMS is software used to manage databases.
It provides storage and retrieval.

ACID Properties

Atomicity ensures all-or-nothing transactions.
Consistency maintains database constraints.





`;

console.log(JSON.stringify(input));
console.log(JSON.stringify(normalizeText(input)));
console.log(JSON.stringify(segmentText(input)));
const normalized = JSON.stringify(normalizeText(input));
console.log(segmentText(normalized));