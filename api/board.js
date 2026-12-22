import { handleBoardGet, handleBoardPost } from "../app-api.js";

export async function GET(request) {
  return handleBoardGet(request);
}

export async function POST(request) {
  return handleBoardPost(request);
}
