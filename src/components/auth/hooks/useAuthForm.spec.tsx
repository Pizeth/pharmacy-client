import { act, renderHook } from "@testing-library/react";
import { useAuthForm } from "./useAuthForm";
import type { AuthAction } from "@/types/auth";

jest.mock("@/features/account/gravatar", () => ({ useGravatarLookup: () => ({ email: "match@example.org", url: "https://gravatar.com/avatar/test" }) }));
const mockLogin = jest.fn();
const mockRegister = jest.fn();
const mockReplace = jest.fn();
const mockReset = jest.fn();
const mockBegin = jest.fn();
const mockFailure = jest.fn();
const mockEmail = jest.fn();
const mockUsername = jest.fn();
const mockStrength = jest.fn();
const mockResolver = jest.fn((..._args:unknown[]) => (values:unknown) => Promise.resolve({values,errors:{}}));
let mockPending = false;
jest.mock("@refinedev/core", () => ({
  useLogin: () => ({mutate:mockLogin,isPending:mockPending}),
  useRegister: () => ({mutate:mockRegister,isPending:false}),
}));
jest.mock("next/navigation", () => ({useRouter: () => ({replace:mockReplace})}));
jest.mock("jotai", () => ({useSetAtom: () => mockReset}));
jest.mock("@/Stores/validationStore", () => ({resetAllValidationsAtom:{}}));
jest.mock("@/lib/auth/loginFeedback", () => ({beginLoginAttempt: () => mockBegin(),reportLoginFailure: () => mockFailure()}));
jest.mock("@/lib/hooks/useFieldValidation", () => ({
  useAsyncFieldRule: (field:string) => ({validate:field === "email" ? mockEmail : mockUsername}),
  usePasswordValidation: () => ({validate:mockStrength}),
}));
jest.mock("@/lib/validations/hybridResolver", () => ({__esModule:true,default:(...args:unknown[])=>mockResolver(...args)}));

beforeEach(() => {jest.clearAllMocks(); mockPending=false;});

it("sends the CAPTCHA with login and clears expired tokens", () => {
  const {result} = renderHook(() => useAuthForm("signin","/forgot-password"));
  act(() => result.current.setCaptchaToken("test-token"));
  const submit = result.current.onSubmit;
  act(() => { result.current.onSubmit({identifier:"test@example.com",password:"test-only"}); });
  expect(mockBegin).toHaveBeenCalledTimes(1);
  expect(mockLogin.mock.calls[0][0]).toEqual({identifier:"test@example.com",password:"test-only",captchaToken:"test-token"});
  act(() => { result.current.setCaptchaToken("late-callback-token"); });
  act(() => { submit({identifier:"test@example.com",password:""}); });
  expect(mockLogin).toHaveBeenCalledTimes(1);
  act(() => result.current.handleCaptchaExpire());
  act(() => { submit({identifier:"test@example.com",password:"test-only"}); });
  expect(mockLogin).toHaveBeenCalledTimes(1);
  act(() => { mockLogin.mock.calls[0][1].onSettled(); });
  expect(result.current.captchaAttempt).toBe(1);
});

it("refreshes a stale CAPTCHA instead of submitting it", () => {
  const clock = jest.spyOn(Date, "now").mockReturnValue(0);
  try {
    const { result } = renderHook(() => useAuthForm("signin", "/forgot-password"));
    act(() => { result.current.setCaptchaToken("test-token"); });
    clock.mockReturnValue(300_000);
    act(() => { result.current.onSubmit({ identifier: "test@example.com", password: "" }); });
    expect(mockLogin).not.toHaveBeenCalled();
    expect(result.current.captchaAttempt).toBe(1);
  } finally {
    clock.mockRestore();
  }
});

it("keeps a newer attempt locked when an earlier settlement fires again", () => {
  const { result } = renderHook(() => useAuthForm("signin", "/forgot-password"));
  const values = result.current.form.getValues();
  act(() => {
    result.current.setCaptchaToken("first-token");
    result.current.onSubmit(values);
    mockLogin.mock.calls[0][1].onSettled();
    result.current.setCaptchaToken("second-token");
    result.current.onSubmit(values);
    mockLogin.mock.calls[0][1].onSettled();
  });
  expect(result.current.isCaptchaSubmitting()).toBe(true);
  expect(result.current.captchaAttempt).toBe(1);
});

it("releases the CAPTCHA reservation if mutation invocation throws", () => {
  const failure = new Error("Mutation unavailable");
  mockLogin.mockImplementationOnce(() => { throw failure; });
  const { result } = renderHook(() => useAuthForm("signin", "/forgot-password"));
  act(() => {
    result.current.setCaptchaToken("first-token");
    result.current.onSubmit(result.current.form.getValues());
  });
  expect(result.current.isCaptchaSubmitting()).toBe(false);
  expect(result.current.captchaAttempt).toBe(1);
  expect(mockFailure).toHaveBeenCalledTimes(1);
});

it("preserves email activation and mutation failure feedback", () => {
  const {result} = renderHook(() => useAuthForm("signin","/forgot-password"));
  act(() => result.current.setCaptchaToken("test-token"));
  act(() => { result.current.onSubmit({identifier:"test+auth@example.com",password:"test-only"}); });
  const callbacks=mockLogin.mock.calls[0][1];
  act(() => callbacks.onSuccess({success:false,error:{name:"EMAIL_NOT_VERIFIED"}}));
  expect(mockReplace).toHaveBeenCalledWith("/activate?email=test%2Bauth%40example.com");
  act(() => callbacks.onError());
  expect(mockFailure).toHaveBeenCalledTimes(1);
});

it("registers without accidentally logging in and preserves async validation", () => {
  const {result} = renderHook(() => useAuthForm("signup","/forgot-password"));
  const values={name:"Test User",username:"test-user",email:"test@example.com",password:"test-only",confirmPassword:"test-only"};
  act(() => { result.current.onSubmit(values); });
  expect(mockRegister).not.toHaveBeenCalled();
  act(() => result.current.setCaptchaToken("test-token"));
  act(() => { result.current.onSubmit(values); });
  expect(mockRegister.mock.calls[0][0]).toEqual({...values,captchaToken:"test-token"});
  expect(mockLogin).not.toHaveBeenCalled();
  expect(mockResolver).toHaveBeenLastCalledWith(expect.anything(),{email:mockEmail,username:mockUsername,password:mockStrength});
});

it("clears form values and validation when switching modes", () => {
  const {result,rerender} = renderHook(({mode}:{mode:AuthAction})=>useAuthForm(mode,"/forgot-password"),{initialProps:{mode:"signin" as AuthAction}});
  act(() => result.current.form.setValue("identifier","test@example.com"));
  rerender({mode:"signup"});
  expect(result.current.form.getValues()).toEqual({name:"",email:"",username:"",password:"",confirmPassword:""});
  rerender({mode:"signin"});
  expect(result.current.form.getValues()).toEqual({identifier:"",password:""});
  expect(mockReset).toHaveBeenCalledTimes(3);
});

it("disables submission while the authentication mutation is pending", () => {
  mockPending=true;
  const {result}=renderHook(()=>useAuthForm("signin","/forgot-password"));
  expect(result.current.isSubmitting).toBe(true);
  expect(result.current.isReady).toBe(false);
});

it("exposes registration failures and allows another attempt", () => {
  const { result } = renderHook(() => useAuthForm("signup", "/forgot-password"));
  const values = { name: "Test User", username: "test-user", email: "test@example.com", password: String(123), confirmPassword: String(123) };
  act(() => { result.current.setCaptchaToken("first-token"); });
  act(() => { result.current.onSubmit(values); });
  act(() => {
    mockRegister.mock.calls[0][1].onSuccess({ success: false, error: { message: "Registration rejected" } });
    mockRegister.mock.calls[0][1].onSettled();
  });
  expect(result.current.registrationError).toBe("Registration rejected");
  act(() => { result.current.setCaptchaToken("second-token"); });
  act(() => { result.current.onSubmit(values); });
  expect(result.current.registrationError).toBe("");
  act(() => {
    mockRegister.mock.calls[1][1].onError(new Error("Network unavailable"));
    mockRegister.mock.calls[1][1].onSettled();
  });
  expect(result.current.registrationError).toBe("Network unavailable");
});

it("prefers a manually chosen file even if a Gravatar result remains available", () => {
  const original = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const revoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  URL.createObjectURL = jest.fn(() => "blob:preview");
  const revokeMock = jest.fn();
  URL.revokeObjectURL = revokeMock;
  try {
    const { result, unmount } = renderHook(() => useAuthForm("signup", "/forgot-password"));
    const file = new File(["avatar"], "avatar.png", { type: "image/png" });
    act(() => { result.current.avatar.chooseFile(file); result.current.setCaptchaToken("test"); });
    act(() => { result.current.onSubmit({ email: "match@example.org", name: "Test", username: "member", password: "test", confirmPassword: "test" }); });
    expect(mockRegister.mock.calls[0][0].avatarFile).toBe(file);
    expect(mockRegister.mock.calls[0][0]).not.toHaveProperty("image");
    unmount();
    expect(revokeMock).toHaveBeenCalledWith("blob:preview");
  } finally {
    if (original) Object.defineProperty(URL, "createObjectURL", original); else Reflect.deleteProperty(URL, "createObjectURL");
    if (revoke) Object.defineProperty(URL, "revokeObjectURL", revoke); else Reflect.deleteProperty(URL, "revokeObjectURL");
  }
});
