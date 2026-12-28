import { act, renderHook } from "@testing-library/react";
import { useRegistrationAvatar } from "./useRegistrationAvatar";

it("keeps generated avatar URLs out of the user-entered URL field", () => {
  const { result } = renderHook(() => useRegistrationAvatar(false));
  act(() => { result.current.chooseGenerated("https://api.example.com/avatar.png"); });
  expect(result.current.generated).toBe("https://api.example.com/avatar.png");
  expect(result.current.image).toBe("https://api.example.com/avatar.png");
  expect(result.current.url).toBe("");
});
