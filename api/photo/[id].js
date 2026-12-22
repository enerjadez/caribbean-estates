import { handlePhotoGet, requestPath } from "../../app-api.js";

export async function GET(request, context) {
  const id = context?.params?.id || requestPath(request).slice("/api/photo/".length);
  return handlePhotoGet(request, id);
}
