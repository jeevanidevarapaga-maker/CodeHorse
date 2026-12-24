import { Pinecone } from "@pinecone-database/pinecone";

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });

/** One namespace per repository keeps every repo's code isolated and easy to wipe. */
export const repoIndex = (repositoryId: string) =>
  pc.index(process.env.PINECONE_INDEX!).namespace(repositoryId);
