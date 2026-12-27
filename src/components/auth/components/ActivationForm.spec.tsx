import { fireEvent, render, screen } from "@testing-library/react";
import { authClient } from "@/lib/auth-client";
import { activationPath } from "@/lib/auth/activation";
import { ActivationForm } from "./ActivationForm";

jest.mock("@/lib/auth-client", () => ({ authClient: { sendVerificationEmail: jest.fn() } }));
jest.mock("@/components/layouts/ResourcePage", () => ({ ResourcePage: ({ children }: React.PropsWithChildren) => children }));

it("requires a valid mailbox and never uses a query-provided destination", async () => {
  expect(activationPath("someone")).toBe("/activate");
  expect(activationPath("a+b@example.org")).toBe("/activate");
  expect(sessionStorage.getItem("razeth.activationEmail")).toBe("a+b@example.org");
  sessionStorage.clear();
  render(<ActivationForm initialEmail="bad" failed />);
  const button = screen.getByRole("button", { name: /resend/i });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "a+b@example.org" } });
  (authClient.sendVerificationEmail as jest.Mock).mockResolvedValueOnce({ error: null });
  fireEvent.click(button);
  expect(authClient.sendVerificationEmail).toHaveBeenCalledWith({
    email: "a+b@example.org", callbackURL: expect.stringContaining(`${window.location.origin}/activate?flow=signup&request=`),
  });
  expect(await screen.findByRole("status")).toHaveTextContent("If this account needs verification");
});

it("allows retry without disclosing provider errors", async () => {
  render(<ActivationForm initialEmail="a@example.org" failed={false} />);
  (authClient.sendVerificationEmail as jest.Mock).mockRejectedValueOnce(new Error("unknown account"));
  const button = screen.getByRole("button", { name: /resend/i });
  fireEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("try again later");
  expect(button).toBeEnabled();
});

it("does not disclose that an address is already verified", async () => {
  render(<ActivationForm initialEmail="a@example.org" failed={false} />);
  (authClient.sendVerificationEmail as jest.Mock).mockResolvedValueOnce({
    error: { code: "EMAIL_ALREADY_VERIFIED" },
  });
  fireEvent.click(screen.getByRole("button", { name: /resend/i }));
  expect(await screen.findByRole("status")).toHaveTextContent("If this account needs verification");
  expect(screen.queryByText(/already verified/i)).not.toBeInTheDocument();
});
