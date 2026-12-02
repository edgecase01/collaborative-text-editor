import { segmentText } from "../services/rag/text-preprocessor.js";

const input = `
Database Management System

A DBMS is software used to manage databases.
It provides storage and retrieval.

ACID Properties

Atomicity ensures all-or-nothing transactions.
Consistency maintains database constraints.
`;

console.log(JSON.stringify(input));
console.log(JSON.stringify(segmentText(input)));