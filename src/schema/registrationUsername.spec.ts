import { registerSchema } from "./auth.schema";

it.each(["avatar tester", " avatar", "avatar ", "avatar\ttester", "avatar-tester"])(
  "rejects invalid username %p before the availability check",
  username => { expect(registerSchema.shape.username.safeParse(username).success).toBe(false); },
);

it("accepts username punctuation supported by the API", () => {
  expect(registerSchema.shape.username.safeParse("avatar.tester_2").success).toBe(true);
});
