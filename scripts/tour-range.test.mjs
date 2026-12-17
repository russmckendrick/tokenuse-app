import assert from "node:assert/strict";
import test from "node:test";
import { tourRange } from "../src/lib/tour-range.ts";

const url = "https://tokenuse.app/media/dark.mp4";
function video({ length = true } = {}) {
  const headers = { "Content-Type": "video/mp4", ETag: '"tour"' };
  if (length) headers["Content-Length"] = "10";
  return new Response("0123456789", { headers });
}

test("the player can load the full tour, probe the first bytes and seek to a chapter", async () => {
  for (const [range, expected, data] of [
    ["0-", "0-9", "0123456789"],
    ["0-1", "0-1", "01"],
    ["3-7", "3-7", "34567"],
    ["7-", "7-9", "789"],
    ["8-100", "8-9", "89"],
    ["-4", "6-9", "6789"],
  ]) {
    for (const length of [true, false]) {
      const request = new Request(url, { headers: { Range: "bytes=" + range } });
      const result = await tourRange(request, video({ length }));
      assert.equal(result.status, 206);
      assert.equal(result.headers.get("content-range"), "bytes " + expected + "/10");
      assert.equal(result.headers.get("content-length"), String(data.length));
      assert.equal(result.headers.get("accept-ranges"), "bytes");
      assert.equal(result.headers.get("etag"), '"tour"');
      assert.equal(await result.text(), data);
    }
  }
});

test("out-of-range requests get 416 and the full asset size", async () => {
  const request = new Request(url, { headers: { Range: "bytes=10-" } });
  const result = await tourRange(request, video());
  assert.equal(result.status, 416);
  assert.equal(result.headers.get("content-range"), "bytes */10");
  assert.equal(await result.text(), "");
});

test("ordinary downloads, unsupported ranges and stale validators return the complete video", async () => {
  for (const headers of [
    {},
    { Range: "bytes=0-1,5-8" },
    { Range: "bytes=2-", "If-Range": '"old"' },
  ]) {
    const result = await tourRange(new Request(url, { headers }), video());
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("accept-ranges"), "bytes");
    assert.equal(await result.text(), "0123456789");
  }
  const upstream = new Response("01", { status: 206, headers: { "content-type": "video/mp4" } });
  assert.equal(await tourRange(new Request(url), upstream), upstream);
});
