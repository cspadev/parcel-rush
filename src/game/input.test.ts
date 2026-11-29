import { afterEach, describe, expect, it } from "vitest";
import { bindKeyboard, input } from "./input";

afterEach(() => { for (const k of Object.keys(input) as (keyof typeof input)[]) input[k] = false; });
describe("hitch controls", () => {
  it("R holds the same hitch action used by touch, and release or focus loss lets go", () => {
    const unbind = bindKeyboard();
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR" })); expect(input.hitch).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyR" })); expect(input.hitch).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR" }));
    window.dispatchEvent(new Event("blur")); expect(input.hitch).toBe(false);
    unbind();
  });
});