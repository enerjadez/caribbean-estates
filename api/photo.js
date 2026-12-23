import { handlePhotoPost } from "../app-api.js";

export async function POST(request) {
  return handlePhotoPost(request);
}
