// Archived from src/components/auth/unused/signUpForm.tsx.
// import { useCallback, useState } from "react";
// import { Form, useCreate, useNotify, useRedirect, useTranslate } from "ra-core";
// import { SubmitHandler, FieldValues, useFormState } from "react-hook-form";
// import {
//   Box,
//   Button,
//   CircularProgress,
//   FormControlLabel,
//   Checkbox,
//   CardContent,
//   Typography,
//   Link,
//   Theme,
// } from "@mui/material";
// import { styled, useThemeProps } from "@mui/material/styles";
// import PasswordValidationInput from "@/components/CustomInputs/PasswordValidationInput";
// import { Person, Email, Password, PersonAdd } from "@mui/icons-material";
// import { useRequired } from "@/utils/validator";
// import { SignUpFormProps } from "@/interfaces/component-props.interface";
// import { SignUpParams } from "@/interfaces/auth.interface";
// import PasswordFields from "@/components/CustomInputs/PasswordComponents";
// import ValidationInput from "@/components/CustomInputs/ValidationInput";
// import { SaveButton, SaveButtonProps } from "react-admin";
// import Loader from "@/components/auth/ui/loading";
// import ValidatedButton from "@/components/auth/ui/validatedButton";
//
// // interface SignUpFormProps {
// //   onSubmit?: (data: SignUpData) => void | Promise<void>;
// //   redirectTo?: string;
// //   className?: string;
// //   sx?: any;
// //   children?: React.ReactNode;
// //   termsUrl?: string;
// //   privacyUrl?: string;
// // }
//
// // interface SignUpData {
// //   username: string;
// //   email: string;
// //   password: string;
// //   confirmPassword: string;
// //   agreeToTerms: boolean;
// // }
//
// const PREFIX = "RazethSignUpForm";
//
// const StyledSignUpForm = styled(Form, {
//   name: PREFIX,
//   slot: "Root",
//   overridesResolver: (_props, styles) => styles.root,
// })<SignUpFormProps>((props: { theme: Theme }) => ({
//   ["& .MuiCardContent-root"]: {
//     minWidth: 300,
//     padding: `${props.theme.spacing(0)}`,
//   },
// }));
//
// const Content = styled(Box, {
//   name: PREFIX,
//   slot: "Content",
//   overridesResolver: (_props, styles) => styles.content,
// })<SignUpFormProps>((props: { theme: Theme }) => ({
//   display: "flex",
//   flexDirection: "column",
//   gap: props.theme.spacing(0),
//   input: {
//     transition: props.theme.transitions.create("color", {
//       easing: props.theme.transitions.easing.easeInOut,
//       duration: props.theme.transitions.duration.short,
//     }),
//     "&:focus": {
//       // color: "#e1232e", // focused
//       color: props.theme.palette.primary.main, // focused
//     },
//   },
//   // Apply custom styles to the last child element inside this container
//   "& > :last-child": {
//     // For example, you could add extra margin to the button
//     // if it's the last item. Let's override its default top margin.
//     marginTop: props.theme.spacing(1),
//   },
// }));
//
// const PasswordArea = styled(Box, {
//   name: PREFIX,
//   slot: "Password",
//   overridesResolver: (_props, styles) => styles.password,
// })<SignUpFormProps>((props: { theme: Theme }) => ({
//   display: "flex",
//   flexDirection: "column",
//   width: "100%",
//   gap: props.theme.spacing(0),
// }));
//
// const TermsArea = styled(Box, {
//   name: PREFIX,
//   slot: "Terms",
//   overridesResolver: (_props, styles) => styles.terms,
// })<SignUpFormProps>(() => ({}));
//
// const FormButton = styled(Button, {
//   name: PREFIX,
//   slot: "Button",
//   overridesResolver: (_props, styles) => styles.button,
// })<SignUpFormProps>(() => ({}));
//
// const SignUpForm = (inProps: SignUpFormProps) => {
//   const props = useThemeProps({ props: inProps, name: PREFIX });
//
//   const {
//     // onSubmit,
//     redirectTo,
//     className,
//     sx,
//     children,
//     termsUrl = "/terms",
//     privacyUrl = "/privacy",
//     ...rest
//   } = props;
//
//   const handleTerms = useCallback(() => {
//     // Navigate to terms of service page
//     window.location.href = termsUrl;
//   }, [termsUrl]);
//
//   const handlePrivacy = useCallback(() => {
//     // Navigate to privacy policy page
//     window.location.href = privacyUrl;
//   }, [privacyUrl]);
//
//   const [loading, setLoading] = useState(false);
//   const translate = useTranslate();
//   const notify = useNotify();
//   const redirect = useRedirect();
//   // const required = useRequired();
//
//   // Custom validation for password confirmation
//   const validatePasswordMatch = (value: string, allValues: any) => {
//     if (value !== allValues.password) {
//       return (
//         translate("razeth.auth.passwords_dont_match") || "Passwords don't match"
//       );
//     }
//     return undefined;
//   };
//
//   // Custom validation for email
//   const validateEmail = (value: string) => {
//     if (!value) {
//       return translate("razeth.auth.email_required") || "Email is required";
//     }
//     if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
//       return translate("razeth.auth.email_invalid") || "Invalid email address";
//     }
//     return undefined;
//   };
//
//   // Custom validation for username
//   const validateUsername = (value: string) => {
//     if (!value) {
//       return (
//         translate("razeth.auth.username_required") || "Username is required"
//       );
//     }
//     if (value.length < 3) {
//       return (
//         translate("razeth.auth.username_min_length") ||
//         "Username must be at least 3 characters"
//       );
//     }
//     return undefined;
//   };
//
//   // Custom validation for terms
//   const validateTerms = (value: boolean) => {
//     if (!value) {
//       return (
//         translate("razeth.auth.terms_required") || "You must agree to the terms"
//       );
//     }
//     return undefined;
//   };
//
//   const [
//     create,
//     {
//       data,
//       error,
//       isError,
//       isIdle,
//       isPending,
//       isPaused,
//       isSuccess,
//       failureCount,
//       failureReason,
//       mutate,
//       mutateAsync,
//       reset,
//       status,
//       submittedAt,
//       variables,
//     },
//   ] = useCreate();
//
//   const handleSubmit: SubmitHandler<FieldValues> = async (
//     values: SignUpParams,
//   ) => {
//     setLoading(true);
//
//     try {
//       // Default behavior - replace with your actual signup API call
//       console.log("Sign up data:", values);
//       const user = await create(
//         "users",
//         { data: values },
//         {
//           mutationMode: "pessimistic",
//           onSuccess: () => {
//             setLoading(false);
//             notify(
//               translate("razeth.auth.signup_success") ||
//                 "Account created successfully!",
//               { type: "success" },
//             );
//
//             // Redirect if specified
//             redirect("/dashboard");
//           },
//           onSettled: (data, error) => {
//             setLoading(false);
//           },
//           onError: (error) => {
//             setLoading(false);
//             const errorMessage: string =
//               typeof error === "string"
//                 ? error
//                 : error && typeof error === "object" && "message" in error
//                   ? String(error.message)
//                   : translate("razeth.auth.sign_up_error") ||
//                     "Registration failed";
//             notify(errorMessage, {
//               type: "error",
//               messageArgs: {
//                 _: typeof error === "string" ? error : undefined,
//               },
//             });
//           },
//           returnPromise: true,
//         },
//       );
//       // if (onSubmit) {
//       //   await onSubmit(values);
//       // } else {
//       //   // Default behavior - replace with your actual signup API call
//       //   console.log("Sign up data:", values);
//
//       //   // Simulate API call
//       //   // await new Promise((resolve) => setTimeout(resolve, 1000));
//
//       //   notify(
//       //     translate("razeth.auth.signup_success") ||
//       //       "Account created successfully!",
//       //     { type: "success" }
//       //   );
//
//       //   // Redirect if specified
//       //   if (redirectTo) {
//       //     redirect(redirectTo);
//       //     //   window.location.href = redirectTo;
//       //   }
//       // }
//     } catch (error) {
//       const errorMessage: string =
//         typeof error === "string"
//           ? error
//           : error && typeof error === "object" && "message" in error
//             ? String(error.message)
//             : translate("razeth.auth.sign_up_error") || "Registration failed";
//       notify(errorMessage, {
//         type: "error",
//         messageArgs: {
//           _: typeof error === "string" ? error : undefined,
//         },
//       });
//       // notify(
//       //   typeof error === "string"
//       //     ? error
//       //     : typeof error === "undefined" || !error.message
//       //     ? translate("razeth.auth.sign_up_error") || "Registration failed"
//       //     : error.message,
//       //   {
//       //     type: "error",
//       //     messageArgs: {
//       //       _:
//       //         typeof error === "string"
//       //           ? error
//       //           : error && error.message
//       //           ? error.message
//       //           : undefined,
//       //     },
//       //   }
//       // );
//     } finally {
//       setLoading(false);
//     }
//   };
//
//   return (
//     <StyledSignUpForm
//       onSubmit={handleSubmit}
//       mode="onChange"
//       noValidate
//       sanitizeEmptyValues
//       warnWhenUnsavedChanges
//       className={className}
//       sx={sx}
//       {...rest}
//     >
//       <CardContent>
//         {children || (
//           <SignUpForm.content>
//             {/* Username Field */}
//             <ValidationInput
//               source="username"
//               className="icon-input"
//               iconStart={<Person />}
//               fullWidth
//               // label={translate("razeth.auth.username")}
//               autoComplete="username"
//               resettable
//             />
//             {/* Email Field */}
//             <ValidationInput
//               source="email"
//               className="icon-input"
//               iconStart={<Email />}
//               fullWidth
//               // label={translate("razeth.auth.email") || "Email"}
//               autoComplete="email"
//               resettable
//             />
//             {/* Password Area */}
//             <SignUpForm.password>
//               <PasswordFields
// [Archived hard-coded password example removed.]
// [Archived hard-coded password example removed.]
//                 className="icon-input"
//                 iconStart={<Password />}
//               />
//             </SignUpForm.password>
//             {/* Terms and Conditions */}
//             {/* <SignUpForm.terms>
//               <FormControlLabel
//                 control={
//                   <Checkbox
//                     name="agreeToTerms"
//                     // validate={validateTerms}
//                   />
//                 }
//                 label={
//                   <Typography variant="body2">
//                     {translate("razeth.title.agree_to")}{" "}
//                     <Link
//                       component="button"
//                       type="button"
//                       variant="body2"
//                       onClick={handleTerms}
//                       // href={termsUrl}
//                       // target="_blank"
//                       // rel="noopener noreferrer"
//                     >
//                       {translate("razeth.title.terms_of_service")}
//                     </Link>{" "}
//                     {translate("razeth.title.ampersand")}{" "}
//                     <Link
//                       component="button"
//                       type="button"
//                       variant="body2"
//                       onClick={handlePrivacy}
//                       // href={privacyUrl}
//                       // target="_blank"
//                       // rel="noopener noreferrer"
//                     >
//                       {translate("razeth.title.privacy_policy")}
//                     </Link>
//                   </Typography>
//                 }
//               />
//             </SignUpForm.terms> */}
//             {/* Submit Button */}
//             <ValidatedButton
//               loading={loading}
//               authType="signup"
//               // icon={
//               //   loading ? (
//               //     <CircularProgress color="inherit" size={19} thickness={3} />
//               //   ) : (
//               //     <PersonAdd />
//               //   )
//               // }
//               // label="razeth.auth.sign_up"
//               // variant="contained"
//               // color="primary"
//               // size="large"
//               // disabled={hasErrors || !isValid || !isDirty}
//               // fullWidth
//             />
//             {/* <SignUpForm.button
//               type="submit"
//               variant="contained"
//               color="primary"
//               size="large"
//               disabled={loading}
//               fullWidth
//             >
//               {loading ? (
//                 <CircularProgress color="inherit" size={19} thickness={3} />
//               ) : (
//                 translate("razeth.auth.sign_up") || "Sign Up"
//               )}
//               <PersonAdd />
//             </SignUpForm.button> */}
//           </SignUpForm.content>
//         )}
//       </CardContent>
//     </StyledSignUpForm>
//   );
// };
//
// // Slot API exports
// SignUpForm.content = Content;
// SignUpForm.password = PasswordArea;
// SignUpForm.terms = TermsArea;
// SignUpForm.button = FormButton;
//
// export default SignUpForm;
