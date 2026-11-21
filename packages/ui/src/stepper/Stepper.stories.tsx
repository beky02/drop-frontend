import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Stepper } from "./Stepper";

const meta = { title: "DesignSystem/Stepper" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** The claim's three steps (E2/E3), with the step under way. */
function ClaimSteps({ current }: { current: number }) {
  const t = useT("claim");
  return (
    <Stepper
      steps={[{ label: t("s1") }, { label: t("s2") }, { label: t("s3") }]}
      current={current}
    />
  );
}

export const First: Story = { render: () => <ClaimSteps current={0} /> };

export const Middle: Story = { render: () => <ClaimSteps current={1} /> };

export const Done: Story = { render: () => <ClaimSteps current={3} /> };
