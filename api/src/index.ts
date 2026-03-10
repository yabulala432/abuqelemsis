import app from "./app";
import { bootstrap } from "./bootstrap";

// Vercel Serverless Function entrypoint
export default async function handler(req: any, res: any) {
  await bootstrap();
  return (app as any)(req, res);
}

