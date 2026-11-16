/**
 * Password strength rules shared by the web form (instant feedback) and the API (the real check).
 *
 * This is NOT a breach check and cannot be: it blocks the passwords people most often pick and
 * the most predictable patterns. Length (10 to 128) is checked separately by `passwordSchema`.
 * We deliberately avoid "must contain a symbol" rules, which push people to predictable patterns
 * (docs/SECURITY.md section 4).
 */

/** Very common passwords that are long enough to pass the minimum length. Lower case. */
const COMMON_PASSWORDS: ReadonlySet<string> = new Set([
  "password12",
  "password123",
  "password1234",
  "password12345",
  "password123456",
  "password1!",
  "password1!!",
  "passw0rd123",
  "p@ssword123",
  "p@ssw0rd123",
  "1234567890",
  "12345678910",
  "123456789012",
  "0123456789",
  "9876543210",
  "1122334455",
  "1111111111",
  "0000000000",
  "1234512345",
  "123456789a",
  "123456789q",
  "a123456789",
  "q123456789",
  "1q2w3e4r5t",
  "1q2w3e4r5t6y",
  "1qaz2wsx3edc",
  "qazwsxedcrfv",
  "qwertyuiop",
  "qwertyuiop1",
  "qwertyuiop123",
  "qwerty1234",
  "qwerty12345",
  "qwerty123456",
  "qwertyuiopasdfghjkl",
  "asdfghjkl1",
  "asdfghjkl123",
  "asdfghjklqwerty",
  "zxcvbnm123",
  "zxcvbnmasdf",
  "abcdefghij",
  "abcdefghijk",
  "abcd123456",
  "abc1234567",
  "abcabcabcabc",
  "iloveyou12",
  "iloveyou123",
  "iloveyou1234",
  "iloveyou123456",
  "letmein123",
  "letmein1234",
  "letmein12345",
  "welcome123",
  "welcome1234",
  "welcome12345",
  "admin12345",
  "admin123456",
  "administrator",
  "login12345",
  "master1234",
  "monkey1234",
  "monkey12345",
  "dragon1234",
  "dragon12345",
  "football123",
  "baseball123",
  "sunshine123",
  "princess123",
  "superman123",
  "trustno1234",
  "whatever123",
  "freedom123",
  "shadow1234",
  "michael123",
  "jennifer123",
  "charlie123",
  "passwordpassword",
  "passwordqwerty",
  "changeme123",
  "changeme1234",
  "change_me123",
  "test123456",
  "testtest123",
  "testing123",
  "temp123456",
  "default123",
  "guest12345",
  "user123456",
  "hello12345",
  "hellohello",
  "helloworld",
  "helloworld1",
  "helloworld123",
  "mypassword",
  "mypassword1",
  "mypassword12",
  "mypassword123",
  "newpassword",
  "newpassword1",
  "newpassword123",
  "secretsecret",
  "secret1234",
  "secret12345",
  "computer123",
  "internet123",
  "starwars123",
  "pokemon123",
  "minecraft123",
  "liverpool123",
  "arsenal123",
  "chelsea123",
  "manutd1234",
  "barcelona123",
  "naruto12345",
  "daniel12345",
  "littlesteps",
  "littlesteps1",
  "littlesteps123",
  "littlesteps1234",
  "toddler1234",
  "family12345",
  "mummy12345",
  "mommy12345",
  "daddy12345",
]);

/**
 * Words that stay weak however many digits or symbols are added ("Password1!", "iloveyou2024").
 * A password whose letters, with everything else removed, equal one of these is rejected.
 */
const WEAK_BASE_WORDS: ReadonlySet<string> = new Set([
  "password",
  "passw",
  "qwerty",
  "qwertyuiop",
  "asdfghjkl",
  "zxcvbnm",
  "letmein",
  "welcome",
  "iloveyou",
  "admin",
  "administrator",
  "login",
  "master",
  "monkey",
  "dragon",
  "football",
  "baseball",
  "sunshine",
  "princess",
  "superman",
  "trustno",
  "whatever",
  "freedom",
  "shadow",
  "changeme",
  "secret",
  "hello",
  "helloworld",
  "mypassword",
  "newpassword",
  "littlesteps",
  "abcdefghij",
]);

export interface PasswordContext {
  email?: string;
  displayName?: string;
}

export const PASSWORD_MESSAGES = {
  common: "That password is too common. Choose something harder to guess.",
  pattern: "Avoid repeated or sequential characters, such as 1111111111 or abcdefghij.",
  personal: "Do not use your email address or name as your password.",
} as const;

/** Common look-alike substitutions: p@ssw0rd is still "password". */
const LEET: Record<string, string> = {
  "@": "a",
  "4": "a",
  "0": "o",
  "3": "e",
  $: "s",
  "5": "s",
  "7": "t",
};

/** The letters of a password, plain and with look-alikes read as letters ("1" can be an i or an l). */
function baseWordVariants(lower: string): string[] {
  const letters = (oneAs: string) =>
    [...lower]
      .map((c) => (c === "1" ? oneAs : (LEET[c] ?? c)))
      .join("")
      .replace(/[^a-z]/g, "");
  // The plain reading handles trailing digits ("Welcome2024!!"); the others handle look-alikes.
  return [lower.replace(/[^a-z]/g, ""), letters("i"), letters("l")];
}

function isRepeatingPattern(value: string): boolean {
  for (const period of [1, 2, 3, 4]) {
    if (
      value.length >= period * 3 &&
      value ===
        value
          .slice(0, period)
          .repeat(Math.ceil(value.length / period))
          .slice(0, value.length)
    ) {
      return true;
    }
  }
  return false;
}

function isSequential(value: string): boolean {
  if (value.length < 6) return false;
  let step: number | undefined;
  for (let i = 1; i < value.length; i++) {
    const diff = value.charCodeAt(i) - value.charCodeAt(i - 1);
    if (Math.abs(diff) !== 1) return false;
    step ??= diff;
    if (diff !== step) return false;
  }
  return true;
}

/**
 * Returns a human-readable reason the password is too weak, or `null` if it is acceptable.
 * Pass the parent's email and name so passwords built from them are rejected too.
 */
export function passwordWeakness(password: string, context: PasswordContext = {}): string | null {
  const lower = password.toLowerCase();

  if (COMMON_PASSWORDS.has(lower)) return PASSWORD_MESSAGES.common;
  if (baseWordVariants(lower).some((word) => WEAK_BASE_WORDS.has(word))) {
    return PASSWORD_MESSAGES.common;
  }

  if (isRepeatingPattern(lower) || isSequential(lower)) return PASSWORD_MESSAGES.pattern;

  const email = context.email?.trim().toLowerCase();
  const localPart = email?.split("@")[0];
  const name = context.displayName?.trim().toLowerCase();
  const personal = [email, localPart, name].filter((v): v is string => !!v && v.length >= 4);
  if (
    personal.some(
      (value) =>
        lower === value || lower.replace(/[^a-z0-9]/g, "") === value.replace(/[^a-z0-9]/g, ""),
    )
  ) {
    return PASSWORD_MESSAGES.personal;
  }
  return null;
}

/** Convenience for places that only need a yes/no. */
export function isCommonPassword(password: string): boolean {
  return passwordWeakness(password) === PASSWORD_MESSAGES.common;
}
