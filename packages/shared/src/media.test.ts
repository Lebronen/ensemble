import { expect, test } from "vitest";
import { detectMedia } from "./media";

const bytes = (...parts: Array<string | number[]>) => {
  const out: number[] = [];
  for (const p of parts)
    out.push(
      ...(typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p),
    );
  while (out.length < 16) out.push(0);
  return new Uint8Array(out);
};

test("reconnaît les photos par leur signature", () => {
  expect(detectMedia("photo", bytes([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe(
    "image/jpeg",
  );
  expect(
    detectMedia("photo", bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]))?.mime,
  ).toBe("image/png");
  expect(detectMedia("photo", bytes("RIFF", [0, 0, 0, 0], "WEBP"))?.mime).toBe(
    "image/webp",
  );
});

test("refuse un faux fichier image (script renommé en .jpg)", () => {
  expect(detectMedia("photo", bytes("<script>alert(1)</script>"))).toBe(null);
  expect(
    detectMedia("photo", bytes("<svg xmlns='http://www.w3.org/2000/svg'>")),
  ).toBe(null);
});

test("reconnaît les formats audio courants, dont les vocaux enregistrés par le navigateur", () => {
  expect(detectMedia("audio", bytes("ID3"))?.mime).toBe("audio/mpeg");
  expect(detectMedia("audio", bytes("RIFF", [0, 0, 0, 0], "WAVE"))?.mime).toBe(
    "audio/wav",
  );
  expect(detectMedia("audio", bytes("OggS"))?.mime).toBe("audio/ogg");
  expect(detectMedia("audio", bytes([0, 0, 0, 0x20], "ftypM4A "))?.mime).toBe(
    "audio/mp4",
  );
  expect(detectMedia("audio", bytes([0x1a, 0x45, 0xdf, 0xa3]))?.mime).toBe(
    "audio/webm",
  );
});

test("reconnaît les vidéos MP4, MOV et WebM", () => {
  expect(detectMedia("video", bytes([0, 0, 0, 0x20], "ftypisom"))?.mime).toBe(
    "video/mp4",
  );
  expect(detectMedia("video", bytes([0, 0, 0, 0x14], "ftypqt  "))?.mime).toBe(
    "video/quicktime",
  );
  expect(detectMedia("video", bytes([0x1a, 0x45, 0xdf, 0xa3]))?.mime).toBe(
    "video/webm",
  );
});

test("un type ne passe pas pour un autre", () => {
  expect(detectMedia("video", bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe(null);
  expect(detectMedia("photo", bytes([0, 0, 0, 0x20], "ftypisom"))).toBe(null);
  expect(detectMedia("audio", bytes([0, 0, 0, 0x14], "ftypqt  "))).toBe(null);
});
