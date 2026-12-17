// Workers Assets can return a complete MP4 even when the player asked for
// a byte range. Browsers then treat the tour as a non-seekable stream.
export async function tourRange(request: Request, response: Response): Promise<Response> {
  if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("video/mp4")) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("Accept-Ranges", "bytes");
  const full = () => new Response(response.body, { headers });
  const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get("range") ?? "");
  if (request.method !== "GET" || !range || (!range[1] && !range[2])) return full();

  const validator = request.headers.get("if-range");
  if (
    validator &&
    validator !== headers.get("etag") &&
    validator !== headers.get("last-modified")
  ) {
    return full();
  }

  // Stream the common bytes=0- request. Only slice the two short, generated
  // videos for bounded reads and seeks, or if the asset omits its length.
  const size = Number(headers.get("content-length"));
  const blob = size > 0 ? null : await response.blob();
  const length = blob?.size ?? size;
  const start = range[1] ? Number(range[1]) : Math.max(0, length - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), length - 1) : length - 1;
  if (start > end) {
    if (!blob) await response.body?.cancel();
    headers.set("Content-Range", `bytes */${length}`);
    headers.set("Content-Length", "0");
    return new Response(null, { status: 416, headers });
  }

  headers.set("Content-Range", `bytes ${start}-${end}/${length}`);
  headers.set("Content-Length", String(end - start + 1));
  const body =
    start === 0 && end === length - 1
      ? (blob ?? response.body)
      : (blob ?? (await response.blob())).slice(start, end + 1);
  return new Response(body, { status: 206, headers });
}
