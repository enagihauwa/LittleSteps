import { childInputSchema } from "@littlesteps/shared";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui-parent/Button";
import { Select } from "@/components/ui-parent/Select";
import { TextField } from "@/components/ui-parent/TextField";

import { useZodForm } from "./useZodForm";

/** A small form on the SHARED child-profile rules, built from the real components. */
function ChildForm({ onValid }: { onValid: (values: unknown) => void | Promise<void> }) {
  const form = useZodForm(childInputSchema);
  const { errors, isSubmitting } = form.formState;
  return (
    <form noValidate onSubmit={form.handleSubmit(onValid)}>
      <TextField label="Nickname" error={errors.nickname?.message} {...form.register("nickname")} />
      <Select
        label="Age group"
        placeholder="Choose"
        options={[
          { value: "AGE_2", label: "2 years" },
          { value: "AGE_3", label: "3 years" },
        ]}
        error={errors.ageGroup?.message}
        {...form.register("ageGroup")}
      />
      <Select
        label="Avatar"
        placeholder="Choose"
        options={[{ value: "fox", label: "Fox" }]}
        error={errors.avatarKey?.message}
        {...form.register("avatarKey")}
      />
      <Button type="submit" loading={isSubmitting}>
        Add child
      </Button>
    </form>
  );
}

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Add child" }));

describe("useZodForm with the shared child-profile schema", () => {
  it("shows a human message for every invalid field when submitted empty, and does not submit", async () => {
    const onValid = vi.fn();
    const user = userEvent.setup();
    render(<ChildForm onValid={onValid} />);
    await submit(user);

    const alerts = await screen.findAllByRole("alert");
    expect(alerts.map((a) => a.textContent)).toEqual([
      "Enter a nickname",
      "Choose an age group",
      "Choose an avatar",
    ]);
    expect(onValid).not.toHaveBeenCalled();
  });

  it("moves keyboard focus to the FIRST invalid field so the problem is found at once", async () => {
    const user = userEvent.setup();
    render(<ChildForm onValid={vi.fn()} />);
    await submit(user);
    await waitFor(() => expect(screen.getByLabelText("Nickname")).toHaveFocus());
    expect(screen.getByLabelText("Nickname")).toBeInvalid();
  });

  it("focuses a later field when the earlier ones are valid", async () => {
    const user = userEvent.setup();
    render(<ChildForm onValid={vi.fn()} />);
    await user.type(screen.getByLabelText("Nickname"), "Ada");
    await submit(user);
    await waitFor(() => expect(screen.getByLabelText("Age group")).toHaveFocus());
  });

  it("validates a field when it is left, then re-checks as you type, clearing the error once fixed", async () => {
    const user = userEvent.setup();
    render(<ChildForm onValid={vi.fn()} />);
    const nickname = screen.getByLabelText("Nickname");

    await user.click(nickname);
    await user.tab(); // leave it empty
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a nickname");

    await user.type(nickname, "Ada");
    // (Leaving the empty age-group select to click here also touched it, so ITS error is
    // expected to appear; only the nickname error must be gone.)
    await waitFor(() => expect(screen.queryByText("Enter a nickname")).not.toBeInTheDocument());
    expect(nickname).not.toHaveAttribute("aria-invalid");
  });

  it("applies the schema's rules, such as the 20-character nickname limit", async () => {
    const user = userEvent.setup();
    render(<ChildForm onValid={vi.fn()} />);
    await user.type(screen.getByLabelText("Nickname"), "x".repeat(21));
    await user.tab();
    expect(await screen.findByRole("alert")).toHaveTextContent("Use 20 characters or fewer");
  });

  it("passes the schema's cleaned OUTPUT to the submit handler (whitespace trimmed)", async () => {
    const onValid = vi.fn();
    const user = userEvent.setup();
    render(<ChildForm onValid={onValid} />);
    await user.type(screen.getByLabelText("Nickname"), "   Ada   ");
    await user.selectOptions(screen.getByLabelText("Age group"), "AGE_3");
    await user.selectOptions(screen.getByLabelText("Avatar"), "fox");
    await submit(user);

    await waitFor(() => expect(onValid).toHaveBeenCalledTimes(1));
    expect(onValid.mock.calls[0]?.[0]).toEqual({
      nickname: "Ada",
      ageGroup: "AGE_3",
      avatarKey: "fox",
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the busy state on the submit button while saving, and ignores a second submit", async () => {
    let finish: () => void = () => undefined;
    const onValid = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    render(<ChildForm onValid={onValid} />);
    await user.type(screen.getByLabelText("Nickname"), "Ada");
    await user.selectOptions(screen.getByLabelText("Age group"), "AGE_3");
    await user.selectOptions(screen.getByLabelText("Avatar"), "fox");
    await submit(user);

    const button = await screen.findByRole("button", { name: "Add child" });
    await waitFor(() => expect(button).toHaveAttribute("aria-busy", "true"));
    await submit(user); // a double click must not submit twice
    expect(onValid).toHaveBeenCalledTimes(1);

    finish();
    await waitFor(() => expect(button).not.toHaveAttribute("aria-busy"));
  });
});
