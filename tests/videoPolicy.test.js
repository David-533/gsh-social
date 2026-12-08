import test from "node:test";
import assert from "node:assert/strict";
import { VIDEO_MAX_SECONDS, isVideoDurationAllowed } from "../src/utils/videoPolicy.js";

test("une vidéo de 1 minute ou moins est acceptée", () => {
  assert.equal(VIDEO_MAX_SECONDS, 60);
  assert.equal(isVideoDurationAllowed(1), true);
  assert.equal(isVideoDurationAllowed(45.3), true);
  assert.equal(isVideoDurationAllowed(60), true);
});

test("une vidéo plus longue qu'une minute est refusée", () => {
  assert.equal(isVideoDurationAllowed(61), false);
  assert.equal(isVideoDurationAllowed(600), false);
});

test("une durée inconnue ou invalide est refusée", () => {
  assert.equal(isVideoDurationAllowed(NaN), false);
  assert.equal(isVideoDurationAllowed(Infinity), false);
  assert.equal(isVideoDurationAllowed(-1), false);
  assert.equal(isVideoDurationAllowed(undefined), false);
});
