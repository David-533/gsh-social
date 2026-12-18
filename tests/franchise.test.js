import assert from "node:assert/strict";
import test from "node:test";

import { previousSeasonId } from "../src/utils/releases.js";

const edge = (relationType, id, { type = "ANIME", format = "TV", year = 2020 } = {}) => ({ relationType, node: { id, type, format, startDate: { year } } });

test("previousSeasonId : prend la saison TV précédente", () => {
  assert.equal(previousSeasonId({ format: "TV", relations: { edges: [edge("SEQUEL", 3), edge("PREQUEL", 1)] } }), 1);
});

test("previousSeasonId : ignore les films, les mangas et les séries dérivées", () => {
  const media = { format: "TV", relations: { edges: [edge("PREQUEL", 5, { format: "MOVIE" }), edge("PREQUEL", 6, { type: "MANGA", format: "MANGA" }), edge("SIDE_STORY", 7)] } };
  assert.equal(previousSeasonId(media), 0);
});

test("previousSeasonId : un film ou un OVA est sa propre série", () => {
  assert.equal(previousSeasonId({ format: "MOVIE", relations: { edges: [edge("PREQUEL", 1)] } }), 0);
});

test("previousSeasonId : plusieurs saisons précédentes, la plus ancienne gagne", () => {
  assert.equal(previousSeasonId({ format: "TV", relations: { edges: [edge("PREQUEL", 9, { year: 2022 }), edge("PREQUEL", 4, { year: 2018 })] } }), 4);
});
