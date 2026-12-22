// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  ClinicHoursChip,
  EmergencyCallBar,
  StatePanel,
} from "@/shared/components";

afterEach(() => {
  cleanup();
});

describe("EmergencyCallBar", () => {
  const phone = "+234 813 964 0640";
  const phoneHref = "tel:+2348139640640";

  it("is labelled as the clinic emergency line and exposes a tel: link", () => {
    render(<EmergencyCallBar phone={phone} phoneHref={phoneHref} />);

    const bar = screen.getByTestId("emergency-call-bar");
    expect(bar).toHaveAttribute("aria-label", "Clinic emergency line");
    expect(bar).toHaveTextContent("Pet emergency? Call the clinic");
    expect(bar).toHaveTextContent(phone);

    const phoneLink = screen.getByRole("link", { name: phone });
    expect(phoneLink).toHaveAttribute("href", phoneHref);
  });

  it("renders a primary Call now action with the same emergency number", () => {
    render(<EmergencyCallBar phone={phone} phoneHref={phoneHref} />);

    const callLinks = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("href") === phoneHref);
    expect(callLinks).toHaveLength(2);
    const callNow = screen.getByRole("link", { name: /call now/i });
    expect(callNow).toHaveAttribute("href", phoneHref);
    expect(callNow).toHaveAttribute("data-variant", "brand-emergency");
  });

  it("places the bar at the bottom on mobile and sticky at the top on desktop", () => {
    render(<EmergencyCallBar phone={phone} phoneHref={phoneHref} />);
    const bar = screen.getByTestId("emergency-call-bar");
    expect(bar.className).toContain("fixed");
    expect(bar.className).toContain("bottom-0");
    expect(bar.className).toContain("md:sticky");
    expect(bar.className).toContain("md:top-0");
  });

  it("merges custom class names without dropping base layout classes", () => {
    render(
      <EmergencyCallBar
        phone={phone}
        phoneHref={phoneHref}
        className="custom-bar"
      />,
    );
    const bar = screen.getByTestId("emergency-call-bar");
    expect(bar).toHaveClass("custom-bar");
    expect(bar.className).toContain("fixed");
  });
});

describe("ClinicHoursChip", () => {
  it("shows open status with a text label and detail without relying on colour", () => {
    render(
      <ClinicHoursChip
        status={{ open: true, label: "Open now", detail: "closes 18:00" }}
      />,
    );
    expect(screen.getByTestId("clinic-hours-chip")).toHaveTextContent(
      "Open now · closes 18:00",
    );
  });

  it("shows closed status with next opening information", () => {
    render(
      <ClinicHoursChip
        status={{ open: false, label: "Closed", detail: "opens 09:00 tomorrow" }}
      />,
    );
    const chip = screen.getByTestId("clinic-hours-chip");
    expect(chip).toHaveTextContent("Closed · opens 09:00 tomorrow");
    expect(chip.className).toContain("text-warning");
  });
});

describe("StatePanel", () => {
  it("keeps a phone fallback visible in empty/error states", () => {
    render(
      <StatePanel
        title="We could not load your pets"
        description="The clinic service is temporarily unavailable."
        phone="+234 813 964 0640"
        phoneHref="tel:+2348139640640"
      />,
    );

    expect(
      screen.getByRole("heading", { name: "We could not load your pets" }),
    ).toBeInTheDocument();
    const link = screen.getByRole("link", {
      name: /call \+234 813 964 0640/i,
    });
    expect(link).toHaveAttribute("href", "tel:+2348139640640");
  });

  it("renders an optional action slot", () => {
    render(
      <StatePanel
        title="Nothing here yet"
        description="Check back soon."
        action={<button type="button">Try again</button>}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });
});
