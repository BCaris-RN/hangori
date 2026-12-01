import { describe, expect, it } from "vitest";
import { skyBlend } from "./sky";

const at = (h: number, m = 0) => h * 60 + m;

describe("skyBlend boundaries", () => {
  it("is night before 06:00", () => {
    expect(skyBlend(at(5))).toEqual({ mode: "night", blendToOther: 0 });
    expect(skyBlend(at(6))).toEqual({ mode: "night", blendToOther: 0 });
  });

  it("blends toward day during 06:00 to 07:00", () => {
    expect(skyBlend(at(6, 30))).toEqual({ mode: "night", blendToOther: 0.5 });
  });

  it("is day at 07:00", () => {
    expect(skyBlend(at(7))).toEqual({ mode: "day", blendToOther: 0 });
  });

  it("is day at 17:00 and blends toward night until 18:00", () => {
    expect(skyBlend(at(17))).toEqual({ mode: "day", blendToOther: 0 });
    expect(skyBlend(at(17, 30))).toEqual({ mode: "day", blendToOther: 0.5 });
  });

  it("is night at 18:00 and 19:00", () => {
    expect(skyBlend(at(18))).toEqual({ mode: "night", blendToOther: 0 });
    expect(skyBlend(at(19))).toEqual({ mode: "night", blendToOther: 0 });
  });
});
