import { afterEach, describe, expect, it } from "vitest";
import { bindKeyboard, input } from "./input";

afterEach(() => { for (const k of Object.keys(input) as (keyof typeof input)[]) input[k] = false; });
describe("hitch controls", () => {
  it("Shift holds the same boost/hitch button used by touch, and release or focus loss lets go", () => {
    const unbind = bindKeyboard();
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "ShiftLeft" })); expect(input.alt).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "ShiftLeft" })); expect(input.alt).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "ShiftLeft" }));
    window.dispatchEvent(new Event("blur")); expect(input.alt).toBe(false);
    unbind();
  });
  it("Space is the single action button", () => {
    const unbind = bindKeyboard();
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" })); expect(input.action).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF" })); expect(input.toss).toBe(false);
    unbind();
  });
});