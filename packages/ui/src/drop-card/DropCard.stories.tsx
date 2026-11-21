import { formatCountdown } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";
import { DropCard } from "./DropCard";

const meta = { title: "DesignSystem/DropCard" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** A stand-in product photo, inline so Storybook and the checks need no network. */
const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160"><rect width="320" height="160" fill="#E6E9F1"/><rect x="128" y="20" width="64" height="120" rx="10" fill="#2C2B57"/><rect x="134" y="30" width="52" height="96" rx="4" fill="#7FE9CF"/></svg>',
)}`;

type Props = ComponentProps<typeof DropCard>;

/** Galaxy A17 on Home: entry ETB 10 (1000 santim), 2,140 joined; upcoming unless `live`. */
function Card(props: Partial<Props>) {
  const t = useT("detail");
  const upcoming = (
    <>
      {t("toStart")} <span>{formatCountdown(18_870_000)}</span>
    </>
  );
  return (
    <DropCard
      name="Galaxy A17"
      imageUrl={PHOTO}
      badge={props.live ? formatCountdown(47_000) : upcoming}
      joinedCount={2140}
      entryFeeSantim={1000}
      action="join"
      onAction={() => {}}
      {...props}
    />
  );
}

export const Join: Story = { render: () => <Card /> };

export const JoinFree: Story = { render: () => <Card entryFeeSantim={0} /> };

export const Enter: Story = { render: () => <Card live action="enter" joinedCount={1284} /> };

export const Joined: Story = { render: () => <Card action="joined" /> };

export const Busy: Story = { render: () => <Card busy /> };
