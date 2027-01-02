import { act, renderHook } from "@testing-library/react";
import { useRegistrationAvatar } from "./useRegistrationAvatar";

it("keeps generated avatar URLs out of the user-entered URL field", () => {
  const { result } = renderHook(() => useRegistrationAvatar(false));
  act(() => { result.current.chooseGenerated("https://api.example.com/avatar.png"); });
  expect(result.current.generated).toBe("https://api.example.com/avatar.png");
  expect(result.current.image).toBe("https://api.example.com/avatar.png");
  expect(result.current.url).toBe("");
});

it("clears the dialog selection without replacing the original avatar", () => {
  const { result } = renderHook(() => useRegistrationAvatar(false));
  act(() => { result.current.chooseGenerated("https://api.example.com/avatar.png"); });
  const draft = renderHook(() => useRegistrationAvatar(false, result.current));
  act(() => { draft.result.current.chooseUrl(""); });
  expect(draft.result.current.image).toBeNull();
  expect(result.current.image).toBe("https://api.example.com/avatar.png");
});
