import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";

import { Checkbox } from "./Checkbox";
import { PasswordField } from "./PasswordField";
import { Select } from "./Select";
import { TextField } from "./TextField";

describe("TextField", () => {
  it("is labelled by a visible label", () => {
    render(<TextField label="Nickname" />);
    expect(screen.getByLabelText("Nickname")).toBeInTheDocument();
    expect(screen.getByText("Nickname").tagName).toBe("LABEL");
  });

  it("ties the hint to the input (aria-describedby)", () => {
    render(<TextField label="Nickname" hint="A first name is fine" />);
    expect(screen.getByLabelText("Nickname")).toHaveAccessibleDescription("A first name is fine");
  });

  it("shows an error: marks the field invalid, ties the message to it, and announces it", () => {
    render(<TextField label="Nickname" hint="A first name is fine" error="Enter a nickname" />);
    const input = screen.getByLabelText("Nickname");
    expect(input).toBeInvalid();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("A first name is fine Enter a nickname");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a nickname");
  });

  it("is not marked invalid and has no alert when there is no error", () => {
    render(<TextField label="Nickname" />);
    const input = screen.getByLabelText("Nickname");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("marks required fields for everyone: an asterisk for sighted users, 'required' for screen readers", () => {
    render(<TextField label="Nickname" required />);
    const input = screen.getByLabelText(/Nickname/);
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("aria-required", "true");
    expect(input).toHaveAccessibleName("Nickname (required)");
    expect(screen.getByText("*")).toHaveAttribute("aria-hidden", "true");
  });

  it("forwards its ref (needed so react-hook-form can focus the first invalid field)", () => {
    const ref = createRef<HTMLInputElement>();
    render(<TextField label="Nickname" ref={ref} />);
    expect(ref.current).toBe(screen.getByLabelText("Nickname"));
  });

  it("accepts typing, a type, a custom id and extra attributes", async () => {
    const user = userEvent.setup();
    render(<TextField label="Email" type="email" id="my-email" autoComplete="email" />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("type", "email");
    expect(input).toHaveAttribute("id", "my-email");
    expect(input).toHaveAttribute("autocomplete", "email");
    await user.type(input, "a@b.co");
    expect(input).toHaveValue("a@b.co");
  });

  it("is at least 44 px tall and shows an invalid border colour only when invalid", () => {
    const { rerender } = render(<TextField label="Nickname" />);
    expect(screen.getByLabelText("Nickname").className).toContain("min-h-touch-parent");
    expect(screen.getByLabelText("Nickname").className).toContain("border-border-strong");
    rerender(<TextField label="Nickname" error="Bad" />);
    expect(screen.getByLabelText("Nickname").className).toContain("border-danger-solid");
  });

  it("gives each field its own ids so two fields never share labels or messages", () => {
    render(
      <>
        <TextField label="One" error="Error one" />
        <TextField label="Two" error="Error two" />
      </>,
    );
    expect(screen.getByLabelText("One")).toHaveAccessibleDescription("Error one");
    expect(screen.getByLabelText("Two")).toHaveAccessibleDescription("Error two");
  });
});

describe("PasswordField", () => {
  it("hides the password by default", () => {
    render(<PasswordField label="Password" />);
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  });

  it("has a show/hide toggle with a stable name and aria-pressed state", async () => {
    const user = userEvent.setup();
    render(<PasswordField label="Password" />);
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Show password" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(toggle);
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  });

  it("keeps keyboard focus on the toggle after using it", async () => {
    const user = userEvent.setup();
    render(<PasswordField label="Password" />);
    const toggle = screen.getByRole("button", { name: "Show password" });
    await user.click(toggle);
    expect(toggle).toHaveFocus();
  });

  it("the toggle never submits the surrounding form", async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <PasswordField label="Password" />
      </form>,
    );
    expect(screen.getByRole("button", { name: "Show password" })).toHaveAttribute("type", "button");
    await userEvent.setup().click(screen.getByRole("button", { name: "Show password" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("helps password managers and avoids autocorrect on passwords", () => {
    render(<PasswordField label="Password" autoComplete="new-password" />);
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("autocomplete", "new-password");
    expect(input).toHaveAttribute("autocapitalize", "none");
    expect(input).toHaveAttribute("spellcheck", "false");
  });

  it("shows hint and error like other fields, and forwards its ref", () => {
    const ref = createRef<HTMLInputElement>();
    render(
      <PasswordField label="Password" hint="At least 10 characters" error="Too short" ref={ref} />,
    );
    const input = screen.getByLabelText("Password");
    expect(ref.current).toBe(input);
    expect(input).toHaveAccessibleDescription("At least 10 characters Too short");
    expect(screen.getByRole("alert")).toHaveTextContent("Too short");
  });
});

describe("Select", () => {
  const OPTIONS = [
    { value: "AGE_2", label: "2 years" },
    { value: "AGE_3", label: "3 years" },
  ];

  it("is a labelled native select with its options and an optional placeholder", () => {
    render(<Select label="Age group" options={OPTIONS} placeholder="Choose an age group" />);
    const select = screen.getByLabelText("Age group");
    expect(select.tagName).toBe("SELECT");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Choose an age group",
      "2 years",
      "3 years",
    ]);
    expect(select).toHaveValue("");
  });

  it("has no placeholder option unless asked", () => {
    render(<Select label="Age group" options={OPTIONS} />);
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("changes value by keyboard or mouse", async () => {
    const user = userEvent.setup();
    render(<Select label="Age group" options={OPTIONS} placeholder="Choose" />);
    await user.selectOptions(screen.getByLabelText("Age group"), "AGE_3");
    expect(screen.getByLabelText("Age group")).toHaveValue("AGE_3");
  });

  it("shows hint and error with the same wiring as text fields", () => {
    render(
      <Select
        label="Age group"
        options={OPTIONS}
        hint="How old?"
        error="Choose an age group"
        required
      />,
    );
    const select = screen.getByLabelText(/Age group/);
    expect(select).toBeInvalid();
    expect(select).toBeRequired();
    expect(select).toHaveAccessibleDescription("How old? Choose an age group");
    expect(screen.getByRole("alert")).toHaveTextContent("Choose an age group");
  });

  it("forwards its ref", () => {
    const ref = createRef<HTMLSelectElement>();
    render(<Select label="Age group" options={OPTIONS} ref={ref} />);
    expect(ref.current).toBe(screen.getByLabelText("Age group"));
  });
});

describe("Checkbox", () => {
  it("is a labelled checkbox that toggles by click and by Space", async () => {
    const user = userEvent.setup();
    render(<Checkbox label="I agree" />);
    const box = screen.getByRole("checkbox", { name: "I agree" });
    expect(box).not.toBeChecked();
    await user.click(box);
    expect(box).toBeChecked();
    await user.tab();
    box.focus();
    await user.keyboard(" ");
    expect(box).not.toBeChecked();
  });

  it("clicking the label text toggles it too (a big target)", async () => {
    render(<Checkbox label="I agree" />);
    await userEvent.setup().click(screen.getByText("I agree"));
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("can hold a link in its label", () => {
    render(
      <Checkbox
        label={
          <>
            I accept the <a href="/privacy">privacy notice</a>
          </>
        }
      />,
    );
    expect(screen.getByRole("link", { name: "privacy notice" })).toHaveAttribute(
      "href",
      "/privacy",
    );
    expect(screen.getByRole("checkbox")).toBeInTheDocument();
  });

  it("shows hint and error, announces the error, and marks required", () => {
    render(
      <Checkbox label="I agree" hint="Required to continue" error="Please confirm" required />,
    );
    const box = screen.getByRole("checkbox");
    expect(box).toBeInvalid();
    expect(box).toBeRequired();
    expect(box).toHaveAccessibleDescription("Required to continue Please confirm");
    expect(screen.getByRole("alert")).toHaveTextContent("Please confirm");
  });

  it("keeps the whole row at least 44 px tall", () => {
    const { container } = render(<Checkbox label="I agree" />);
    expect(container.innerHTML).toContain("min-h-touch-parent");
  });

  it("forwards its ref", () => {
    const ref = createRef<HTMLInputElement>();
    render(<Checkbox label="I agree" ref={ref} />);
    expect(ref.current).toBe(screen.getByRole("checkbox"));
  });
});
