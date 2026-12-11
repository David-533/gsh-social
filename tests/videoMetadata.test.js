import test from "node:test";
import assert from "node:assert/strict";
import { stripVideoMetadata } from "../src/utils/videoMetadata.js";

const box = (type, ...content) => {
  const body = Buffer.concat(content.map(item => Buffer.from(item)));
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8);
  head.write(type, 4, "latin1");
  return Buffer.concat([head, body]);
};
const video = (...boxes) => new File([Buffer.concat(boxes)], "clip.mp4", { type: "video/mp4" });
const text = async file => Buffer.from(await file.arrayBuffer()).toString("latin1");

test("retire la position et les informations du téléphone sans changer la taille", async () => {
  const input = video(
    box("ftyp", "isom"),
    box("mdat", "IMAGES-ET-SON"),
    box("moov", box("udta", "+48.8566+002.3522/"), box("trak", box("meta", "MonTelephone"), box("tkhd", "garde"))),
    box("uuid", "XMP-secret"),
  );
  const output = await stripVideoMetadata(input);
  const content = await text(output);
  assert.equal(output.size, input.size);
  for (const secret of ["+48.8566", "MonTelephone", "XMP-secret", "udta", "uuid"]) assert.ok(!content.includes(secret), secret);
  assert.ok(content.includes("IMAGES-ET-SON"));
  assert.ok(content.includes("garde"));
  assert.equal(output.type, "video/mp4");
});

test("laisse un autre format tel quel", async () => {
  const input = new File(["webm quelconque udta"], "clip.webm", { type: "video/webm" });
  assert.equal(await stripVideoMetadata(input), input);
});
