import { render, screen } from "@testing-library/react";
import { AvatarInput } from "./AvatarInput";

it("wraps disabled tooltip buttons so their tooltips remain interactive", () => {
  render(<AvatarInput seed="test" url="" disabled error={false} helperText="Choose an avatar"
    onUrlChange={jest.fn()} onFileChange={jest.fn()} onGenerated={jest.fn()} />);
  expect(screen.getByRole("button", { name: "Find from web" }).parentElement?.tagName).toBe("SPAN");
  expect(screen.getByRole("button", { name: "Upload image" }).parentElement?.tagName).toBe("SPAN");
});
